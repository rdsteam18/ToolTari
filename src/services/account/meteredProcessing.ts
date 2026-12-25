import type {ProcessContext,ProcessResult,ToolProcessor} from '../../lib/processingEngine';
import {runToolProcessor} from '../../lib/processingEngine';
import {brandedDownloadName} from '../../lib/downloadName';
import JSZip from 'jszip';

export const remotelyMeteredTools = new Set(['image-converter','text-converter','word-counter']);
export const remoteConfigured = Boolean(import.meta.env.VITE_TOOLTARI_API_URL);
type RemotePolicy = {paywallEnabled:boolean;paymentsEnabled:boolean;pricePaise:number;freeDailyLimit:number};
type RemoteResult = {status:number;error?:string;result?:{text?:string;dataBase64?:string;mimeType?:string;format?:string;words?:number;characters?:number}};
const maxFileBytes = 1024*1024;

async function base64(file:File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary='';
  for(let i=0;i<bytes.length;i+=32768) binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(binary);
}
function format(file:File) {
  const extensions: Record<string,string>={'image/png':'png','image/jpeg':'jpeg','image/webp':'webp'};
  return extensions[file.type];
}
function decodeImage(data:string,mime:string) {
  if(!/^image\/(png|jpeg|webp)$/.test(mime)||data.length>1400000)throw new Error('Invalid server image output.');
  const raw=atob(data);
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  if(!bytes.length||bytes.length>maxFileBytes) throw new Error('Invalid server image size.');
  if(mime==='image/jpeg'&&!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255))throw new Error('Invalid JPEG response.');
  if(mime==='image/png'&&!(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71))throw new Error('Invalid PNG response.');
  if(mime==='image/webp'&&String.fromCharCode(...bytes.slice(8,12))!=='WEBP')throw new Error('Invalid WebP response.');
  return new Blob([bytes],{type:mime});
}

/** Local tools stay local until the configured, authoritative policy enables metering. */
export async function runWithPolicy(processor:ToolProcessor,ctx:ProcessContext,
  local:()=>Promise<ProcessResult> = ()=>runToolProcessor(processor,ctx)):Promise<ProcessResult> {
  if(!remoteConfigured||!remotelyMeteredTools.has(ctx.toolId))return local();
  try {
    const {apiBase,auth}=await import('./firebaseClient');
    if(!apiBase)throw new Error('Account service is not configured.');
    const policyResponse=await fetch(apiBase+'/v1/public-config',{signal:AbortSignal.timeout(8000)});
    if(!policyResponse.ok)throw new Error('Tool usage policy is unavailable. Please try again.');
    const policy=await policyResponse.json() as RemotePolicy;
    if(typeof policy.paywallEnabled!=='boolean')throw new Error('Tool usage policy is unavailable.');
    if(!policy.paywallEnabled)return local();
    if(!auth)throw new Error('Login service is unavailable.');
    await auth.authStateReady();
    if(!auth.currentUser?.emailVerified)throw new Error('Sign in with Google from My Account before using this metered tool.');
    if(ctx.options.remoteProcessingConsent!==true)throw new Error('Select the remote-processing consent checkbox before continuing.');
    await processor.validate(ctx);
    const token=await auth.currentUser.getIdToken();
    const imageTool=ctx.toolId==='image-converter';
    if(imageTool && (ctx.files.length>3||ctx.files.some(f=>f.size>maxFileBytes||!format(f))))
      throw new Error('Metered image conversion accepts up to 3 PNG, JPEG or WebP files, at most 1 MB each.');
    const targetFormat=String(ctx.options.convertFormat||'PNG').toLowerCase().replace(/^jpg$/,'jpeg');
    const requestItems=imageTool?await Promise.all(ctx.files.map(async file=>({
      requestId:crypto.randomUUID(),sourceFormat:format(file),targetFormat,dataBase64:await base64(file)
    }))):[{requestId:crypto.randomUUID(),text:String(ctx.options.inputVal||''),mode:ctx.options.transform||'upper'}];
    const response=await fetch(apiBase+'/v1/tools/'+ctx.toolId,{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({remoteProcessingConsent:true,items:requestItems}),signal:AbortSignal.timeout(120000)
    });
    const payload=await response.json() as {results?:RemoteResult[];error?:string};
    if(!Array.isArray(payload.results))throw new Error(payload.error||'The server could not process the request.');
    const failureText=(r:RemoteResult)=>r.error==='daily_limit'
      ? 'Daily free usage limit reached. Check My Account for subscription availability.' : 'This item could not be processed.';
    if(!imageTool) {
      const r=payload.results[0];if(r?.status!==200||!r.result)throw new Error(failureText(r||{} as RemoteResult));
      return {data:ctx.toolId==='text-converter'?r.result.text:r.result};
    }
    const converted: {name:string;blob:Blob}[]=[];
    const failures:string[]=[];
    for(const [index,r] of payload.results.entries()){
      if(r.status!==200||!r.result?.dataBase64||!r.result.mimeType){failures.push(ctx.files[index].name+': '+failureText(r));continue;}
      const blob=decodeImage(r.result.dataBase64,r.result.mimeType);
      converted.push({blob,name:brandedDownloadName(ctx.files[index].name,'converted.'+r.result.format,r.result.mimeType)});
    }
    if(!converted.length)throw new Error(failures[0]||'No output was returned.');
    if(ctx.files.length===1)return {blob:converted[0].blob,outputName:converted[0].name};
    const zip=new JSZip();const names=new Set<string>();
    for(const {name,blob} of converted){let out=name,n=2;while(names.has(out.toLowerCase()))out=name.replace(/\.[^.]+$/,m=>'_'+n+++m);
      names.add(out.toLowerCase());zip.file(out,await blob.arrayBuffer());}
    if(failures.length)zip.file('batch-errors.txt',failures.join('\n'));
    return {blob:await zip.generateAsync({type:'blob'}),outputName:'batch_ToolTari.zip',data:{succeeded:converted.length,failures}};
  } catch(error){return {error:error instanceof Error?error.message:'Service unavailable.'};}
}
