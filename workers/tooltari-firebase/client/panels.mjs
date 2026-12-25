/** Pass the initialized Firebase Auth instance. No Firestore client writes or billing secrets. */
export function createApiClient(auth,apiBase) {
  return async (path,settings)=>{
    if(!auth.currentUser)throw new Error('Please sign in.');
    const token=await auth.currentUser.getIdToken();
    const response=await fetch(apiBase.replace(/\/$/,'')+path,{
      method:settings?'POST':'GET',headers:{Authorization:'Bearer '+token,...(settings?{'Content-Type':'application/json'}:{})},
      ...(settings?{body:JSON.stringify(settings)}:{})
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error??'Request failed.');
    return data;
  };
}
function element(tag,content){const node=document.createElement(tag);if(content!==undefined)node.textContent=content;return node;}
function status(container){const node=element('p');node.setAttribute('role','status');container.append(node);return node;}
function field(form,label,type,value) {
  const wrapper=element('label',label+' '), input=element('input');input.type=type;
  if(type==='checkbox') input.checked=value;else input.value=String(value);
  wrapper.append(input);form.append(wrapper);return input;
}
export async function mountAccountPanel(container,api) {
  container.replaceChildren(element('h2','My Account'));
  const message=status(container);message.textContent='Loading account…';
  try{
    const account=await api('/v1/account');message.textContent='';
    container.append(element('p','Plan: '+account.plan),
      element('p','Monthly price: ₹'+(account.pricePaise/100).toFixed(2)),
      element('p','Subscription expiry: '+(account.activeUntil?new Date(account.activeUntil).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'No active subscription')),
      element('p','Daily reset: '+new Date(account.resetAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})),
      element('p',account.paywallEnabled?'Daily free limit: '+account.freeDailyLimit:'Paywall is off; safe usage limits still apply.'),
      element('p',account.paymentsEnabled?'Checkout requires configured payment integration.':'New payments are currently disabled.'));
    const list=element('ul');
    for(const tool of account.tools)list.append(element('li',tool.tool+': '+(tool.enforcement==='server'?tool.remaining+' remaining of '+tool.limit:'Local processing (not metered)')));
    container.append(list);
  }catch(error){message.textContent=error.message;}
}
export async function mountAdminPanel(container,api) {
  container.replaceChildren(element('h2','ToolTari Admin — Billing & Usage'));
  const message=status(container);message.textContent='Loading settings…';
  try{
    let config=await api('/v1/admin/config');message.textContent='';
    const form=element('form');
    const payments=field(form,'New payments enabled','checkbox',config.paymentsEnabled);
    const paywall=field(form,'Paywall enabled','checkbox',config.paywallEnabled);
    const price=field(form,'Monthly price (₹)','number',config.pricePaise/100);price.min='1';price.max='1000';price.step='0.01';price.required=true;
    const limit=field(form,'Free successful uses per tool/day','number',config.freeDailyLimit);limit.min='1';limit.max='500';limit.step='1';limit.required=true;
    const save=element('button','Save settings');save.type='submit';form.append(save);
    form.addEventListener('submit',async event=>{
      event.preventDefault();save.disabled=true;message.textContent='Saving…';
      try {
        config=await api('/v1/admin/config',{paymentsEnabled:payments.checked,paywallEnabled:paywall.checked,
          pricePaise:Math.round(Number(price.value)*100),freeDailyLimit:Number(limit.value),version:config.version});
        message.textContent='Saved. Existing subscriptions retain their agreed price.';
      }catch(error){message.textContent=error.message==='settings_changed_reload'?'Someone else changed settings. Reload before editing.':error.message;}
      finally{save.disabled=false;}
    });
    container.append(form,element('p','Turning payments off stops new checkout, not existing renewals. Paywall off retains a safe resource cap. Existing paid periods are still honored.'));
    const usage=await api('/v1/admin/usage');
    container.append(element('h3','Aggregate usage: '+usage.day));
    const list=element('ul');
    for(const row of usage.totals)list.append(element('li',row.tool+': '+row.completed+' successful, '+row.failed+' failed'));
    if(!usage.totals.length) list.append(element('li','No completed attempts today.'));
    container.append(list);
  }catch(error){message.textContent=error.message;}
}
