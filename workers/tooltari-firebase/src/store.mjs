import {createHash} from 'node:crypto';
import {istDay, RESERVATION_TTL_MS, MAX_IN_FLIGHT, METERED_TOOLS} from './policy.mjs';
import {HttpError} from './http.mjs';

const hash = (...args) => createHash('sha256').update(JSON.stringify(args)).digest('hex');
export const CONFIG_DEFAULTS = Object.freeze({
  paymentsEnabled:false, paywallEnabled:false, pricePaise:900, freeDailyLimit:10, version:0
});
const SAFE_DAILY_CAP = 500;
const ATTEMPT_RETENTION_MS = 7 * 86_400_000;
const configRef = db => db.doc('tooltariSettings/billing');
const userRef = (db,uid) => db.doc('tooltariAccounts/'+hash(uid));
const attemptRef = (db,uid,tool,id) => db.doc('tooltariAttempts/'+hash(uid,tool,id));
const aggregateRef = (db,uid,day,tool) => db.doc('tooltariStats/'+day+'_'+tool+'_'+hash(uid).slice(0,1));
const data = s => s.exists ? s.data() : undefined;
function config(snapshot) {
  const value = data(snapshot);
  if (!value) return {...CONFIG_DEFAULTS};
  if (typeof value.paymentsEnabled !== 'boolean' || typeof value.paywallEnabled !== 'boolean' ||
      !Number.isSafeInteger(value.pricePaise) || value.pricePaise<100 || value.pricePaise>100000 ||
      !Number.isSafeInteger(value.freeDailyLimit) || value.freeDailyLimit<1 || value.freeDailyLimit>SAFE_DAILY_CAP ||
      !Number.isSafeInteger(value.version) || value.version<0) throw new HttpError(503,'invalid_server_config');
  return value;
}
export async function getConfig(db) {return config(await configRef(db).get());}
export async function changeConfig(db,patch) {
  const keys=['paymentsEnabled','paywallEnabled','pricePaise','freeDailyLimit','version'];
  if (!patch || Object.keys(patch).length!==keys.length || !keys.every(k=>Object.hasOwn(patch,k)) ||
      typeof patch.paymentsEnabled!=='boolean' || typeof patch.paywallEnabled!=='boolean' ||
      !Number.isSafeInteger(patch.version) || !Number.isSafeInteger(patch.pricePaise) ||
      patch.pricePaise<100 || patch.pricePaise>100000 || !Number.isSafeInteger(patch.freeDailyLimit) ||
      patch.freeDailyLimit<1 || patch.freeDailyLimit>SAFE_DAILY_CAP) throw new HttpError(400,'invalid_settings');
  return db.runTransaction(async tx=>{
    const ref=configRef(db), old=config(await tx.get(ref));
    if (old.version!==patch.version) throw new HttpError(409,'settings_changed_reload');
    const next={...patch,version:old.version+1};
    tx.set(ref,next);
    return next;
  });
}
function normalized(value,now) {
  const day=istDay(now);
  const record=value??{};
  // Pending leases survive midnight until their own expiration; completed day counts reset at midnight.
  const pending=Object.fromEntries(Object.entries(record.pending??{}).filter(([,p])=>p.expiresAt>now));
  const periods=Object.fromEntries(Object.entries(record.periods??{}).filter(([,p])=>p.endsAt>now));
  return {day,completed:record.day===day?record.completed??{}:{},pending,periods};
}
export function activeUntil(record,now) {
  return Object.values(record.periods).reduce((end,p)=>p.startsAt<=now && p.endsAt>now ? Math.max(end??0,p.endsAt):end,null);
}
function mayUse(settings,record,now,tool) {
  const completed=record.completed[tool]??0;
  const pending=Object.values(record.pending).filter(p=>p.tool===tool&&p.day===record.day).length;
  const limit=!settings.paywallEnabled||activeUntil(record,now)!==null?SAFE_DAILY_CAP:settings.freeDailyLimit;
  return {completed,pending,limit,remaining:Math.max(0,limit-completed-pending)};
}
export async function account(db,uid,now) {
  return db.runTransaction(async tx=>{
    const settings=config(await tx.get(configRef(db)));
    const record=normalized(data(await tx.get(userRef(db,uid))),now);
    return {settings,activeUntil:activeUntil(record,now),tools:[...METERED_TOOLS].map(tool=>({tool,...mayUse(settings,record,now,tool)}))};
  });
}
export async function reserve(db,{uid,tool,requestId,now}) {
  return db.runTransaction(async tx=>{
    const settings=config(await tx.get(configRef(db)));
    const ref=userRef(db,uid), ar=attemptRef(db,uid,tool,requestId);
    const record=normalized(data(await tx.get(ref)),now);
    if ((await tx.get(ar)).exists) return {kind:'duplicate'};
    if (Object.keys(record.pending).length>=MAX_IN_FLIGHT) return {kind:'busy'};
    if (!mayUse(settings,record,now,tool).remaining) return {kind:'limit'};
    const expiresAt=now+RESERVATION_TTL_MS;
    record.pending[ar.id]={day:record.day,tool,expiresAt};
    tx.set(ref,record);
    tx.set(ar,{state:'reserved',day:record.day,tool,expiresAt,deleteAfter:new Date(now+ATTEMPT_RETENTION_MS)});
    return {kind:'reserved'};
  });
}
export async function finish(db,{uid,tool,requestId,now,success}) {
  return db.runTransaction(async tx=>{
    const ref=userRef(db,uid), ar=attemptRef(db,uid,tool,requestId);
    const attempt=data(await tx.get(ar));
    const record=normalized(data(await tx.get(ref)),now);
    if (!attempt || attempt.state!=='reserved'||!record.pending[ar.id]) return false;
    const sr=aggregateRef(db,uid,attempt.day,tool);
    const stat=data(await tx.get(sr))??{day:attempt.day,tool,completed:0,failed:0};
    delete record.pending[ar.id];
    if (success && attempt.day===record.day) record.completed[tool]=(record.completed[tool]??0)+1;
    stat[success?'completed':'failed']++;
    tx.set(ref,record);
    tx.set(ar,{...attempt,state:success?'completed':'failed'});
    tx.set(sr,stat);
    return true;
  });
}
export async function aggregateDaily(db,now) {
  const day=istDay(now);
  const snapshots=await db.collection('tooltariStats').where('day','==',day).get();
  const totals=new Map();
  for (const doc of snapshots.docs) {
    const row=doc.data();
    const sum=totals.get(row.tool)??{tool:row.tool,completed:0,failed:0};
    sum.completed+=row.completed;sum.failed+=row.failed;
    totals.set(row.tool,sum);
  }
  return [...totals.values()];
}
export const billingRefs={configRef,userRef,hash,data,normalized,config};
