import { useEffect, useState, type FormEvent } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Link, useLocation } from 'react-router-dom';
import ToolSEO from '../components/tool/ToolSEO';

interface AccountData {
  plan: string; pricePaise: number; activeUntil?: number; resetAt: number;
  paymentsEnabled: boolean; paywallEnabled: boolean; freeDailyLimit: number;
  tools: Array<{tool: string; enforcement: string; remaining?: number; limit?: number}>;
}
interface Settings {
  paymentsEnabled: boolean; paywallEnabled: boolean; pricePaise: number;
  freeDailyLimit: number; version: number;
}
interface Usage {day:string;totals:Array<{tool:string;completed:number;failed:number}>}

import { apiBase, configured, auth } from '../services/account/firebaseClient';
const panel = 'bg-bg-surface border border-border-base rounded-2xl p-5 md:p-8 space-y-4';
const button = 'bg-primary text-white font-semibold px-4 py-3 rounded-lg focus-visible:ring-4';

async function request<T>(path:string,user:User,body?:object):Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(apiBase+path, {
    method: body ? 'POST' : 'GET',
    headers: {Authorization: 'Bearer '+token, ...(body ? {'Content-Type':'application/json'} : {})},
    ...(body ? {body:JSON.stringify(body)} : {})
  });
  const data = await response.json();
  if(!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export default function Account() {
  const admin = useLocation().pathname === '/admin';
  const [user,setUser] = useState<User|null>(null);
  const [account,setAccount] = useState<AccountData|null>(null);
  const [settings,setSettings] = useState<Settings|null>(null);
  const [usage,setUsage] = useState<Usage|null>(null);
  const [message,setMessage] = useState('');
  const [loading,setLoading] = useState(Boolean(auth));
  useEffect(()=>{
    if (!auth) return;
    return onAuthStateChanged(auth,value=>{setUser(value);setLoading(false);});
  },[]);
  useEffect(()=>{
    let current=true;
    setAccount(null);setSettings(null);setUsage(null);
    if (!user) return;
    setMessage('Loading account…');
    (async()=>{
      try{
        if(admin){
          const result=await request<Settings>('/v1/admin/config',user);
          const stats=await request<Usage>('/v1/admin/usage',user);
          if(current){setSettings(result);setUsage(stats);}
        } else {
          const result=await request<AccountData>('/v1/account',user);
          if(current)setAccount(result);
        }
        if(current)setMessage('');
      } catch (error) { if(current)setMessage(error instanceof Error?error.message:'Request failed'); }
    })();
    return ()=>{current=false};
  },[user,admin]);
  async function save(event:FormEvent){
    event.preventDefault();
    if(!user||!settings)return;
    setLoading(true);
    try {
      const result=await request<Settings>('/v1/admin/config',user,settings);
      setSettings(result);setMessage('Saved. Existing subscription terms remain unchanged.');
    } catch(error){setMessage(error instanceof Error?error.message:'Unable to save.');}
    finally {setLoading(false);}
  }
  return <div className="max-w-4xl mx-auto px-4 py-10 space-y-5">
    <ToolSEO title={admin?'ToolTari Admin':'My Account'} description="Private account settings" noindex/>
    <h1 className="text-3xl font-bold">{admin?'Admin Dashboard':'My Account'}</h1>
    <section className={panel}>
      {!configured ? <><h2 className="font-bold">Account service not configured</h2><p>The public tools remain available. Login, payments and paid limits will be enabled only after secure Firebase and payment setup.</p></> :
       !user ? <><p>Sign in with Google to view your account.</p><button className={button} disabled={loading} onClick={()=>auth&&signInWithPopup(auth,new GoogleAuthProvider()).catch(()=>setMessage('Could not sign in. Try again.'))}>Sign in with Google</button></> :
       <><p>{user.email || 'Signed in'}</p><button className={button} onClick={()=>auth&&signOut(auth)}>Sign out</button>
       {!admin && <Link className="inline-block ml-4 text-primary underline" to="/admin">Admin sign-in</Link>}</>}
      <p role="status" aria-live="polite">{message}</p>
    </section>
    {account && !admin && <section className={panel}>
      <h2 className="text-xl font-bold">Plan and usage</h2>
      <p>Plan: {account.plan}</p><p>Monthly price: ₹{(account.pricePaise/100).toFixed(2)}</p>
      <p>Subscription expires: {account.activeUntil?new Date(account.activeUntil).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'No active subscription'}</p>
      <p>Reset: {new Date(account.resetAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</p>
      <p>{account.paywallEnabled?'Daily free limit: '+account.freeDailyLimit:'Paywall is off.'}</p>
      <p>{account.paymentsEnabled?'Checkout is not available until payment provider setup is verified.':'New payments are disabled.'}</p>
      <ul className="space-y-2">{account.tools.map(tool=><li key={tool.tool}>{tool.tool}: {tool.enforcement==='server'?tool.remaining+' remaining of '+tool.limit:'Local processing (not metered)'}</li>)}</ul>
    </section>}
    {admin && settings && <section className={panel}>
      <h2 className="text-xl font-bold">Payment and usage settings</h2>
      <form className="space-y-4" onSubmit={save}>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.paymentsEnabled} onChange={e=>setSettings({...settings,paymentsEnabled:e.target.checked})}/> New payments enabled</label>
        <label className="flex items-center gap-3"><input type="checkbox" checked={settings.paywallEnabled} onChange={e=>setSettings({...settings,paywallEnabled:e.target.checked})}/> Paywall enabled</label>
        <label className="block">Monthly price (₹)<input className="block border rounded-lg p-3 w-full" type="number" min="1" max="1000" step="0.01" required value={settings.pricePaise/100} onChange={e=>setSettings({...settings,pricePaise:Math.round(Number(e.target.value)*100)})}/></label>
        <label className="block">Daily free successful uses per tool<input className="block border rounded-lg p-3 w-full" type="number" min="1" max="500" step="1" required value={settings.freeDailyLimit} onChange={e=>setSettings({...settings,freeDailyLimit:Number(e.target.value)})}/></label>
        <p className="text-sm text-text-secondary">Turning payments off stops new checkouts. Existing subscriptions retain their contracted price and period.</p>
        <button type="submit" disabled={loading} className={button}>Save settings</button>
      </form>
    </section>}
    {admin && usage && <section className={panel}>
      <h2 className="text-xl font-bold">Aggregate tool usage ({usage.day})</h2>
      {usage.totals.length? <ul className="space-y-2">{usage.totals.map(row=><li key={row.tool}>{row.tool}: {row.completed} successful, {row.failed} failed</li>)}</ul>:<p>No completed attempts today.</p>}
    </section>}
  </div>;
}
