import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {reserve,finish,account,changeConfig,getConfig,aggregateDaily} from '../src/store.mjs';
import {bindSubscription,webhook} from '../src/billing.mjs';
import {makeApi} from '../src/index.mjs';

export class MemoryFirestore {
  records=new Map(); tail=Promise.resolve();
  snapshot(path){const value=this.records.get(path);return {exists:value!==undefined,data:()=>structuredClone(value)};}
  doc(path){return {path,id:path.split('/').at(-1),get:async()=>this.snapshot(path)};}
  collection(path){return {where:(key,_,value)=>({get:async()=>({docs:[...this.records].filter(([p,v])=>p.startsWith(path+'/')&&v[key]===value).map(([p])=>this.snapshot(p))})})};}
  async runTransaction(fn){
    // Serial transaction fake; asserts reads before writes. Does not emulate Firestore retry/network behavior.
    const previous=this.tail; let release;this.tail=new Promise(r=>release=r);await previous;
    const writes=new Map();
    try {
      const result=await fn({get:async r=>{assert.equal(writes.size,0);return this.snapshot(r.path);},set:(r,v)=>writes.set(r.path,structuredClone(v))});
      for(const [path,value] of writes)this.records.set(path,value);
      return result;
    }finally{release();}
  }
}
const now=Date.parse('2026-12-26T12:00:00Z');
const env={RAZORPAY_WEBHOOK_SECRET:'test-only-secret',RAZORPAY_ACCOUNT_ID:'acc_TEST',RAZORPAY_PLAN_ID:'plan_TEST',RAZORPAY_PLAN_PRICE_PAISE:'900',ADMIN_UIDS:'owner',ALLOWED_ORIGINS:'https://tooltari.example'};
const op=(n,uid='alice',tool='text-converter',time=now)=>({uid,tool,requestId:'request-id-'+String(n).padStart(6,'0'),now:time});
const setup=async (db,patch={})=>changeConfig(db,{...await getConfig(db),paymentsEnabled:true,paywallEnabled:true,...patch});
const usage=async(db,base)=>{const status=await reserve(db,base);if(status.kind==='reserved')await finish(db,{...base,success:true});return status.kind;};
function eventRequest(event){
 const body=JSON.stringify({entity:'event',account_id:env.RAZORPAY_ACCOUNT_ID,...event});
 return new Request('https://api.example/v1/billing/webhook/razorpay',{method:'POST',body,headers:{'x-razorpay-signature':createHmac('sha256',env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex')}});
}
const charge=(price=900)=>({event:'subscription.charged',payload:{subscription:{entity:{entity:'subscription',id:'sub_TEST',plan_id:'plan_TEST',quantity:1,current_start:now/1000,current_end:now/1000+30*86400}},payment:{entity:{entity:'payment',id:'pay_TEST',status:'captured',currency:'INR',amount:price,amount_refunded:0,captured:true}}}});
const refund={event:'refund.processed',payload:{refund:{entity:{entity:'refund',payment_id:'pay_TEST',status:'processed',amount:900}}}};
const bind=async(db)=>{await setup(db);await bindSubscription(db,{uid:'alice',subscriptionId:'sub_TEST',planId:'plan_TEST',pricePaise:900,settingsVersion:1,now},env);};
test('default settings fail safe: sale and paywall disabled; fair-use cap remains',async()=>{const db=new MemoryFirestore();assert.equal((await getConfig(db)).pricePaise,900);const a=await account(db,'alice',now);assert.equal(a.settings.paymentsEnabled,false);assert.equal(a.tools[0].limit,500);});
test('admin version guard and validation',async()=>{const db=new MemoryFirestore();await setup(db,{freeDailyLimit:3,pricePaise:1200});await assert.rejects(changeConfig(db,{...await getConfig(db),version:0}),/settings_changed_reload/);await assert.rejects(setup(db,{pricePaise:9.5}),/invalid_settings/);});
test('10 successful free uses, then limit, independently per tool/user',async()=>{const db=new MemoryFirestore();await setup(db);for(let i=0;i<10;i++)assert.equal(await usage(db,op(i)),'reserved');assert.equal(await usage(db,op(10)),'limit');assert.equal(await usage(db,op(11,'alice','word-counter')),'reserved');assert.equal(await usage(db,op(10,'bob')),'reserved');});
test('atomic simultaneous reservations cannot exceed limit; independent user unaffected',async()=>{const db=new MemoryFirestore();await setup(db,{freeDailyLimit:1});const results=await Promise.all([reserve(db,op(1)),reserve(db,op(2)),reserve(db,op(1,'bob'))]);assert.deepEqual(results.map(x=>x.kind),['reserved','limit','reserved']);});
test('pending across tools capped; failed/expired release; duplicate rejected',async()=>{const db=new MemoryFirestore();await setup(db);await reserve(db,op(1));await reserve(db,op(2,'alice','word-counter'));assert.equal((await reserve(db,op(3))).kind,'busy');await finish(db,{...op(1),success:false});assert.equal((await reserve(db,op(1))).kind,'duplicate');assert.equal((await reserve(db,op(3))).kind,'reserved');assert.equal(await finish(db,{...op(3),now:now+121000,success:true}),false);assert.equal((await reserve(db,op(4,'alice','text-converter',now+121000))).kind,'reserved');});
test('IST midnight resets daily successful usage',async()=>{const db=new MemoryFirestore();await setup(db,{freeDailyLimit:1});const before=Date.parse('2026-12-26T18:29:59Z');await usage(db,op(1,'alice','text-converter',before));assert.equal(await usage(db,op(2,'alice','text-converter',before+1000)),'reserved');});
test('paywall off restores access but safe cap remains',async()=>{const db=new MemoryFirestore();await setup(db,{freeDailyLimit:1});await usage(db,op(1));assert.equal(await usage(db,op(2)),'limit');await setup(db,{paywallEnabled:false});assert.equal(await usage(db,op(3)),'reserved');});
test('old captured payment uses immutable bound price, new price cannot be substituted, refunds revoke',async()=>{const db=new MemoryFirestore();await bind(db);await setup(db,{pricePaise:1500,paymentsEnabled:false});await assert.rejects(webhook(db,eventRequest(charge(1500)),env,now),/charge_mismatch/);await webhook(db,eventRequest(charge()),env,now);await webhook(db,eventRequest(charge()),env,now);assert.equal((await account(db,'alice',now)).activeUntil,now+30*86400000);await webhook(db,eventRequest(refund),env,now);assert.equal((await account(db,'alice',now)).activeUntil,null);});
test('refund arrives first and cannot revive entitlement; stale checkout rejected',async()=>{const db=new MemoryFirestore();await bind(db);await webhook(db,eventRequest(refund),env,now);await webhook(db,eventRequest(charge()),env,now);assert.equal((await account(db,'alice',now)).activeUntil,null);await setup(db,{pricePaise:1500});await assert.rejects(bindSubscription(db,{uid:'alice',subscriptionId:'sub_NEW',planId:'plan_TEST',pricePaise:900,settingsVersion:1,now},env),/checkout_settings_changed/);});
test('invalid webhook signature rejected',async()=>{const db=new MemoryFirestore();await assert.rejects(webhook(db,new Request('https://a/b',{method:'POST',body:'{}',headers:{'x-razorpay-signature':'0'.repeat(64)}}),env,now),/invalid_signature/);});
test('aggregate usage contains no uid or content',async()=>{const db=new MemoryFirestore();await usage(db,op(1));await usage(db,op(2,'bob'));assert.deepEqual(await aggregateDaily(db,now),[{tool:'text-converter',completed:2,failed:0}]);});
test('API requires revoked-token check and admin claim plus configured UID',async()=>{const db=new MemoryFirestore();let revokeCheck=false;const api=makeApi({db,env,clock:()=>now,verifyIdToken:async(token,check)=>{revokeCheck=check;return {uid:token,email_verified:true,admin:true};}});const req=(path,token)=>new Request('https://a'+path,{headers:token?{authorization:'Bearer '+token}:{}});assert.equal((await api(req('/v1/admin/config','alice'))).status,403);assert.equal((await api(req('/v1/admin/config','owner'))).status,200);assert.equal(revokeCheck,true);assert.equal((await api(req('/v1/account'))).status,401);const a=await (await api(req('/v1/account','alice'))).json();assert.equal(a.tools.find(t=>t.tool==='image-converter').enforcement,'server');});
test('batch counts successful items, rejects extra, no text persisted',async()=>{const db=new MemoryFirestore();await setup(db,{freeDailyLimit:2});const api=makeApi({db,env,clock:()=>now,verifyIdToken:async()=>({uid:'alice',email_verified:true})});const req=new Request('https://a/v1/tools/text-converter',{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify({remoteProcessingConsent:true,items:[1,2,3].map(n=>({requestId:op(n).requestId,text:'sensitive synthetic sample',mode:'upper'}))})});const res=await api(req);assert.equal(res.status,207);assert.deepEqual((await res.json()).results.map(x=>x.status),[200,200,429]);assert.equal(JSON.stringify([...db.records]).includes('sensitive synthetic sample'),false);});

test('public config has safe fields, no auth, no-store and origin enforcement',async()=>{
 const db=new MemoryFirestore();
 const api=makeApi({db,env,clock:()=>now,verifyIdToken:async()=>{throw Error('must not call auth');}});
 const res=await api(new Request('https://a/v1/public-config',{headers:{origin:'https://tooltari.example'}}));
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await res.json(),{paymentsEnabled:false,paywallEnabled:false,pricePaise:900,freeDailyLimit:10,currency:'INR',billingInterval:'month',state:'ready'});
 assert.equal((await api(new Request('https://a/v1/public-config',{headers:{origin:'https://untrusted.example'}}))).status,403);
});

test('real PNG to JPEG signature, image quota, dimensions, and privacy',async()=>{
 const sharp=(await import('sharp')).default;
 const image=await sharp({create:{width:7,height:11,channels:4,background:{r:255,g:0,b:0,alpha:0.5}}}).png().toBuffer();
 const db=new MemoryFirestore();await setup(db);
 const api=makeApi({db,env,clock:()=>now,verifyIdToken:async()=>({uid:'alice',email_verified:true})});
 const request=async (items,consent=true)=>api(new Request('https://a/v1/tools/image-converter',{method:'POST',headers:{authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify({remoteProcessingConsent:consent,items})}));
 const item=(n,overrides={})=>({requestId:op(n).requestId,sourceFormat:'png',targetFormat:'jpeg',dataBase64:image.toString('base64'),...overrides});
 assert.equal((await request([item(99)],false)).status,400);
 const mixed=await (await request([item(90,{sourceFormat:'webp'}),item(1),item(91,{dataBase64:'AAAA'})])).json();
 assert.deepEqual(mixed.results.map(x=>x.status),[422,200,422]);
 const output=mixed.results[1].result;
 assert.equal(output.mimeType,'image/jpeg');
 const bytes=Buffer.from(output.dataBase64,'base64');assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
 const metadata=await sharp(bytes).metadata();assert.equal(metadata.width,7);assert.equal(metadata.height,11);assert.equal(metadata.format,'jpeg');
 for(let n=2;n<=10;n++)assert.equal((await request([item(n)])).status,200);
 assert.equal((await request([item(11)])).status,429);
 const a=await account(db,'alice',now);assert.equal(a.tools.find(t=>t.tool==='image-converter').remaining,0);
 const stored=JSON.stringify([...db.records]);assert.equal(stored.includes(image.toString('base64')),false);assert.equal(stored.includes(output.dataBase64),false);
});
test('image engine rejects oversized pixels, bytes, and false format and converts WebP',async()=>{
 const sharp=(await import('sharp')).default;
 const {convertImage,MAX_IMAGE_BYTES}=await import('../src/images.mjs');
 const pixel=await sharp({create:{width:2001,height:2000,channels:3,background:'#000000'}}).png().toBuffer();
 await assert.rejects(convertImage({sourceFormat:'png',targetFormat:'jpeg',dataBase64:pixel.toString('base64')}));
 await assert.rejects(convertImage({sourceFormat:'png',targetFormat:'jpeg',dataBase64:Buffer.alloc(MAX_IMAGE_BYTES+1).toString('base64')}));
 const jpeg=await sharp({create:{width:2,height:3,channels:3,background:'green'}}).jpeg().toBuffer();
 await assert.rejects(convertImage({sourceFormat:'png',targetFormat:'jpeg',dataBase64:jpeg.toString('base64')}));
 const out=await convertImage({sourceFormat:'jpeg',targetFormat:'webp',dataBase64:jpeg.toString('base64')});
 assert.equal((await sharp(Buffer.from(out.dataBase64,'base64')).metadata()).format,'webp');
});
