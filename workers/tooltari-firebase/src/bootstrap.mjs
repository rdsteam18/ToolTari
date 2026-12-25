import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {onRequest} from 'firebase-functions/v2/https';
import {makeApi} from './index.mjs';
initializeApp();
const handler=makeApi({db:getFirestore(),verifyIdToken:(...args)=>getAuth().verifyIdToken(...args),env:process.env});
export const api=onRequest({region:'asia-south1',maxInstances:3,timeoutSeconds:60,memory:'256MiB',secrets:['RAZORPAY_WEBHOOK_SECRET']},async(req,res)=>{
  // Preserve the signed raw bytes, not JSON reserialization by Express.
  const headers=new Headers();
  for(const [key,value] of Object.entries(req.headers)) if(value!==undefined) headers.set(key,Array.isArray(value)?value.join(','):value);
  const request=new Request('https://api.invalid'+req.originalUrl,{method:req.method,headers,
    ...(['GET','HEAD'].includes(req.method)?{}:{body:req.rawBody??Buffer.alloc(0)})});
  const response=await handler(request);
  for(const [name,value] of response.headers) res.set(name,value);
  res.status(response.status).send(Buffer.from(await response.arrayBuffer()));
});
