import {createHmac,timingSafeEqual} from 'node:crypto';
import {HttpError,readBounded,parseJson} from './http.mjs';
import {billingRefs} from './store.mjs';
const {configRef,userRef,hash,data,normalized,config}=billingRefs;
const DAY=86_400_000;
const id=(v,p)=>typeof v==='string'&&v.startsWith(p)&&/^[A-Za-z0-9_-]{5,100}$/.test(v);

/** Only trusted server-side checkout integration may bind. Old contracts retain their own price; new ones use current version. */
export async function bindSubscription(db,{uid,subscriptionId,planId,pricePaise,settingsVersion,now},env) {
  if (!uid||!id(subscriptionId,'sub_')||!id(planId,'plan_')||planId!==env.RAZORPAY_PLAN_ID||
      pricePaise!==Number(env.RAZORPAY_PLAN_PRICE_PAISE)) throw new HttpError(400,'invalid_binding');
  return db.runTransaction(async tx=>{
    const settings=config(await tx.get(configRef(db)));
    const ref=db.doc('tooltariSubscriptions/'+hash(subscriptionId));
    const old=data(await tx.get(ref));
    if (old) {
      if (old.uid===uid&&old.planId===planId&&old.pricePaise===pricePaise) return;
      throw new HttpError(409,'binding_conflict');
    }
    if (!settings.paymentsEnabled||!settings.paywallEnabled||settings.version!==settingsVersion||settings.pricePaise!==pricePaise)
      throw new HttpError(409,'checkout_settings_changed');
    tx.set(ref,{uid,planId,pricePaise,settingsVersion,createdAt:now});
  });
}
export async function webhook(db,request,env,now) {
  if (!env.RAZORPAY_WEBHOOK_SECRET||!id(env.RAZORPAY_ACCOUNT_ID,'acc_')) throw new HttpError(503,'billing_not_configured');
  const sig=request.headers.get('x-razorpay-signature');
  if (!sig||! /^[a-f0-9]{64}$/i.test(sig)) throw new HttpError(401,'invalid_signature');
  const bytes=await readBounded(request,128000);
  const expected=createHmac('sha256',env.RAZORPAY_WEBHOOK_SECRET).update(bytes).digest();
  if (!timingSafeEqual(expected,Buffer.from(sig,'hex'))) throw new HttpError(401,'invalid_signature');
  const event=parseJson(bytes);
  if (event?.entity!=='event'||event.account_id!==env.RAZORPAY_ACCOUNT_ID) throw new HttpError(403,'wrong_account');
  if (event.event==='refund.processed') {
    const refund=event.payload?.refund?.entity;
    if (refund?.entity!=='refund'||!id(refund.payment_id,'pay_')||refund.status!=='processed'||
       !Number.isSafeInteger(refund.amount)||refund.amount<=0) throw new HttpError(400,'invalid_refund');
    await db.runTransaction(async tx=>{
      const p=hash(refund.payment_id), ref=db.doc('tooltariPayments/'+p);
      const old=data(await tx.get(ref));
      const uref=old?.uid?userRef(db,old.uid):null;
      const record=uref?normalized(data(await tx.get(uref)),now):null;
      tx.set(ref,{...old,refunded:true});
      if(record){delete record.periods[p];tx.set(uref,record);}
    });
    return {status:'accepted'};
  }
  if (event.event!=='subscription.charged') return {status:'ignored'};
  const sub=event.payload?.subscription?.entity, pay=event.payload?.payment?.entity;
  const startsAt=sub?.current_start*1000, endsAt=sub?.current_end*1000;
  if(sub?.entity!=='subscription'||!id(sub.id,'sub_')||!id(sub.plan_id,'plan_')||sub.quantity!==1||
     pay?.entity!=='payment'||!id(pay.id,'pay_')||pay.status!=='captured'||pay.currency!=='INR'||
     pay.amount_refunded!==0||pay.captured!==true||!Number.isSafeInteger(startsAt)||!Number.isSafeInteger(endsAt)||
     startsAt<=0||startsAt>now+DAY||endsAt-startsAt<27*DAY||endsAt-startsAt>32*DAY) throw new HttpError(409,'charge_mismatch');
  await db.runTransaction(async tx=>{
    const binding=data(await tx.get(db.doc('tooltariSubscriptions/'+hash(sub.id))));
    if(!binding||binding.planId!==sub.plan_id||binding.pricePaise!==pay.amount) throw new HttpError(409,'charge_mismatch');
    const p=hash(pay.id), pref=db.doc('tooltariPayments/'+p);
    const saved=data(await tx.get(pref));
    const ref=userRef(db,binding.uid), record=normalized(data(await tx.get(ref)),now);
    if (saved?.uid) {
      if(saved.uid!==binding.uid||saved.subscriptionId!==sub.id||saved.startsAt!==startsAt||saved.endsAt!==endsAt)
        throw new HttpError(409,'payment_conflict');
      return;
    }
    // Accept paid renewals under contract even when new payments are disabled. Refund tombstones prevent out-of-order grants.
    tx.set(pref,{...saved,uid:binding.uid,subscriptionId:sub.id,startsAt,endsAt,pricePaise:binding.pricePaise});
    if (!saved?.refunded&&endsAt>now) {
      // Reject anomalously large overlapping periods instead of allowing Firestore documents to grow without bound.
      if(Object.keys(record.periods).length>=12) throw new HttpError(409,'reconciliation_required');
      record.periods[p]={startsAt,endsAt};
      tx.set(ref,record);
    }
  });
  return {status:'accepted'};
}
