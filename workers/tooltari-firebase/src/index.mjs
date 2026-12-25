import {account,reserve,finish,aggregateDaily,getConfig,changeConfig} from './store.mjs';
import {webhook} from './billing.mjs';
import {validateBatch,processItem} from './processors.mjs';
import {HttpError,json,parseJson,readBounded} from './http.mjs';
import {TOOL_IDS,METERED_TOOLS,MAX_INPUT_BYTES,istDay,nextIstMidnight} from './policy.mjs';

import {MAX_IMAGE_JSON_BYTES} from './images.mjs';

export function makeApi({db,verifyIdToken,env={},clock=Date.now,processor=processItem}) {
  return async function handle(request) {
    let cors={};
    try {
      const path=new URL(request.url).pathname, now=clock(), method=request.method;
      if(path==='/health'&&method==='GET') return json(200,{service:'tooltari-firebase'});
      if(path==='/v1/billing/webhook/razorpay'&&method==='POST') return json(200,await webhook(db,request,env,now));
      const origin=request.headers.get('origin');
      if(origin) {
        if(!(env.ALLOWED_ORIGINS??'').split(',').map(s=>s.trim()).includes(origin)) throw new HttpError(403,'origin_not_allowed');
        cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'};
      }
      if(method==='OPTIONS') return new Response(null,{status:204,headers:cors});
      if(path==='/v1/public-config'&&method==='GET') {
        const {paymentsEnabled,paywallEnabled,pricePaise,freeDailyLimit}=await getConfig(db);
        return json(200,{paymentsEnabled,paywallEnabled,pricePaise,freeDailyLimit,currency:'INR',billingInterval:'month',state:'ready'},cors);
      }
      const token=request.headers.get('authorization')?.match(/^Bearer ([\w.-]{1,16384})$/i)?.[1];
      if(!token) throw new HttpError(401,'sign_in_required');
      let identity;
      try {identity=await verifyIdToken(token,true);} catch {throw new HttpError(401,'invalid_sign_in');}
      if(!identity.uid||identity.email_verified!==true||identity.firebase?.sign_in_provider==='anonymous') throw new HttpError(401,'verified_sign_in_required');
      const admin=identity.admin===true&&(env.ADMIN_UIDS??'').split(',').map(s=>s.trim()).includes(identity.uid);
      if(path==='/v1/account'&&method==='GET') {
        const result=await account(db,identity.uid,now), byTool=new Map(result.tools.map(t=>[t.tool,t]));
        return json(200,{plan:result.activeUntil?'paid':'free',activeUntil:result.activeUntil,
          ...result.settings,currency:'INR',billingInterval:'month',day:istDay(now),resetAt:nextIstMidnight(now),
          tools:TOOL_IDS.map(tool=>byTool.has(tool)?{...byTool.get(tool),enforcement:'server'}:
            {tool,enforcement:'local-unmetered',limit:null,remaining:null})},cors);
      }
      if(path.startsWith('/v1/admin/')) {
        if(!admin) throw new HttpError(403,'admin_required');
        if(path==='/v1/admin/config'&&method==='GET') return json(200,await getConfig(db),cors);
        if(path==='/v1/admin/config'&&method==='POST') return json(200,await changeConfig(db,parseJson(await readBounded(request,4000))),cors);
        if(path==='/v1/admin/usage'&&method==='GET') return json(200,{day:istDay(now),totals:await aggregateDaily(db,now)},cors);
      }
      const tool=path.match(/^\/v1\/tools\/([a-z0-9-]+)$/)?.[1];
      if(!tool||method!=='POST') throw new HttpError(404,'not_found');
      if(!METERED_TOOLS.has(tool)) throw new HttpError(501,'server_processor_not_enabled');
      if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new HttpError(415,'json_required');
      const items=validateBatch(tool,parseJson(await readBounded(request,tool==='image-converter'?MAX_IMAGE_JSON_BYTES:MAX_INPUT_BYTES)));
      const results=[];
      for(const item of items) {
        const base={uid:identity.uid,tool,requestId:item.requestId};
        const admission=await reserve(db,{...base,now:clock()});
        if(admission.kind!=='reserved') {
          results.push({requestId:item.requestId,status:admission.kind==='duplicate'?409:429,error:admission.kind==='limit'?'daily_limit':admission.kind});
          continue;
        }
        try {
          const result=await processor(tool,item);
          if(!await finish(db,{...base,now:clock(),success:true})) throw new Error('lease_expired');
          results.push({requestId:item.requestId,status:200,result});
        } catch {
          await finish(db,{...base,now:clock(),success:false});
          results.push({requestId:item.requestId,status:422,error:'processing_failed'});
        }
      }
      return json(results.length===1?results[0].status:207,{results},cors);
    } catch(e) {return e instanceof HttpError?json(e.status,{error:e.code},cors):json(503,{error:'temporarily_unavailable'},cors);}
  };
}
