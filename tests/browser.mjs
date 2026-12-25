import {chromium} from 'playwright';
import {PDFDocument, StandardFonts} from 'pdf-lib';
import JSZip from 'jszip';
import {Document,Packer,Paragraph} from 'docx';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const base = process.env.TEST_URL || 'http://127.0.0.1:4178';
const temp = await mkdtemp(join(tmpdir(),'tooltari-qa-'));
const browser = await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const page = await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
await page.route('**/*',route=>route.request().url().startsWith(base)||route.request().url().startsWith('blob:')||route.request().url().startsWith('data:')?route.continue():route.abort());
const failures=[],results=[];
async function check(label,fn){try{await fn();results.push(label);console.log('PASS',label)}catch(e){failures.push(label);console.log('FAIL',label,String(e.message).slice(0,380))}}
const pdf=await PDFDocument.create();
const font=await pdf.embedFont(StandardFonts.Helvetica);
for(let i=0;i<3;i++)pdf.addPage([320,220]).drawText('Synthetic ToolTari test page '+(i+1),{x:20,y:150,size:16,font});
const pdfBytes=Buffer.from(await pdf.save());
const docxBytes=await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('Synthetic English DOCX text')]}]}));
const data = (name,type,buffer)=>({name,type,bytes:[...buffer]});
const pdfFile=data('report.pdf','application/pdf',pdfBytes);
const docxFile=data('document.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document',docxBytes);
try {
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{level:1}).waitFor({timeout:20000});
 const imgBuffer=Buffer.from(await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=180;c.height=120;const x=c.getContext('2d');
   x.fillStyle='#fff';x.fillRect(0,0,180,120);x.fillStyle='#075985';x.fillRect(0,0,90,120);
   const b=await new Promise(r=>c.toBlob(r,'image/png'));return Array.from(new Uint8Array(await b.arrayBuffer()));
 }));
 const png=data('picture.png','image/png',imgBuffer);
 const syntheticText=Buffer.from(await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=640;c.height=160;const x=c.getContext('2d');
   x.fillStyle='white';x.fillRect(0,0,640,160);x.font='bold 40px sans-serif';x.fillStyle='black';x.fillText('TOOLTARI TEST 123',24,90);
   const b=await new Promise(r=>c.toBlob(r,'image/png'));return Array.from(new Uint8Array(await b.arrayBuffer()));
 }));
 const ocrImg=data('text.png','image/png',syntheticText);
 const testRun=async(toolId,files=[],options={})=>page.evaluate(async({toolId,files,options})=>{
   const {runToolProcessor}=await import('/src/lib/processingEngine.ts');
   const {universalDocumentEngine}=await import('/src/services/documentEngine/universalDocumentEngine.ts');
   const result=await runToolProcessor(universalDocumentEngine,{toolId,
     files:files.map(f=>new File([new Uint8Array(f.bytes)],f.name,{type:f.type})),options});
   return {error:result.error,data:result.data,name:result.outputName,mime:result.blob?.type,
     bytes:result.blob?Array.from(new Uint8Array(await result.blob.arrayBuffer())):null};
 },{toolId,files,options});
 const assertBlob=(r)=>{assert.ok(!r.error,r.error);assert.ok(r.bytes?.length);assert.match(r.name,/_ToolTari\./i);};
 const assertData=(r)=>{assert.ok(!r.error,r.error);assert.notEqual(r.data,undefined);};
 for(const [id,files,options] of [
  ['merge-pdf',[pdfFile,pdfFile],{}],['split-pdf',[pdfFile],{splitRanges:'1-2,3'}],['compress-pdf',[pdfFile],{}],
  ['rotate-pdf',[pdfFile],{rotateAngle:90}],['watermark-pdf',[pdfFile],{watermarkText:'Synthetic'}],
  ['protect-pdf',[pdfFile],{password:'sample-pass-123'}],['add-page-numbers',[pdfFile],{}],['delete-pages',[pdfFile],{pagesToDelete:[1]}],['extract-pages',[pdfFile],{pagesToExtract:[0]}],
  ['image-to-pdf',[png,png],{}],['pdf-to-image',[pdfFile],{convertFormat:'JPEG'}],
  ['pdf-to-word',[pdfFile],{}],['pdf-to-ppt',[pdfFile],{}],['word-to-pdf',[docxFile],{}],
  ['compress-image',[png],{compressQuality:.6}],['resize-image',[png],{resizeWidth:90,resizeHeight:60}],
  ['crop-image',[png],{cropX:0,cropY:0,cropWidth:60,cropHeight:60}],['image-converter',[png],{convertFormat:'JPEG'}],
  ['rotate-image',[png],{rotateAngle:90}],['image-filter',[png],{filterName:'grayscale'}],
  ['blur-image',[png],{}],['watermark-image',[png],{watermarkText:'QA'}],['zip-compressor',[png,pdfFile],{}],
  ['file-renamer',[png,png],{prefix:'copy-'}],['qr-generator',[],{inputVal:'Synthetic QR'}]
 ]) {
  await check('engine '+id,async()=>{
   const r=await testRun(id,files,options);assertBlob(r);
   if(id==='protect-pdf'){ const Lib=await import('@cantoo/pdf-lib'); await assert.rejects(Lib.PDFDocument.load(Buffer.from(r.bytes))); const opened=await Lib.PDFDocument.load(Buffer.from(r.bytes),{password:'sample-pass-123'}); assert.equal(opened.getPageCount(),3); }
   if(id==='pdf-to-image'){const z=await JSZip.loadAsync(Buffer.from(r.bytes));assert.equal(Object.keys(z.files).length,3);assert.ok(Object.keys(z.files).every(n=>n.endsWith('.jpg')))}
   if(id==='pdf-to-ppt'){const z=await JSZip.loadAsync(Buffer.from(r.bytes));assert.match(await z.file('ppt/slides/slide3.xml').async('text'),/<p:pic>/)}
   if(id==='pdf-to-word'){const z=await JSZip.loadAsync(Buffer.from(r.bytes));assert.match(await z.file('word/document.xml').async('text'),/Synthetic ToolTari test page/)}
   if(id==='image-converter')assert.deepEqual(r.bytes.slice(0,3),[255,216,255]);
  });
 }
 for (const [id,files,options] of [
  ['base64-converter',[],{inputVal:'नमस्ते',mode:'encode'}],['image-to-base64',[png],{}],['password-generator',[],{length:16}],
  ['password-strength',[],{password:'sample password'}],['random-number',[],{min:0,max:5,count:6,unique:true}],
  ['color-converter',[],{hex:'#1fa'}],['text-converter',[],{inputVal:'hello',transform:'upper'}],
  ['word-counter',[],{inputVal:'one two'}],['image-metadata',[png],{}],['ai-writer',[],{inputVal:'Synthetic brief'}],
  ['chat-pdf',[pdfFile],{inputVal:'Synthetic'}]
 ]) await check('engine '+id,async()=>assertData(await testRun(id,files,options)));
 await check('YouTube thumbnail fallback with synthetic test image',async()=>{
  const jpg=Buffer.from(await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=32;c.height=20;
    const x=c.getContext('2d');x.fillStyle='blue';x.fillRect(0,0,32,20);const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));
    return Array.from(new Uint8Array(await b.arrayBuffer()))}));
  await page.route('https://i.ytimg.com/**',async route=>{
    if(route.request().url().endsWith('maxresdefault.jpg'))return route.fulfill({status:404,body:'not found'});
    return route.fulfill({status:200,contentType:'image/jpeg',body:jpg});
  });
  try { const r=await testRun('youtube-thumbnail',[],{inputVal:'https://www.youtube.com/shorts/abcdefghijk'});assertBlob(r); assert.equal(r.mime,'image/jpeg'); }
  finally {await page.unroute('https://i.ytimg.com/**');}
 });
 await check('QR scan real roundtrip',async()=>{
  const q=await testRun('qr-generator',[],{inputVal:'tooltari synthetic'});
  const r=await testRun('qr-scanner',[{name:'qr.png',type:'image/png',bytes:q.bytes}]);assertData(r);assert.equal(r.data,'tooltari synthetic');
 });
 // Actual media generated from a blue color card and silence; no protected music or footage.
 execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=blue:s=160x120:r=12:d=2','-f','lavfi','-i','anullsrc=r=22050:cl=mono','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',join(temp,'fixture.mp4')]);
 execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','anullsrc=r=22050:cl=mono','-t','2',join(temp,'fixture.wav')]);
 const video=data('fixture.mp4','video/mp4',await readFile(join(temp,'fixture.mp4')));
 const audio=data('fixture.wav','audio/wav',await readFile(join(temp,'fixture.wav')));
 for (const [id,files,options] of [
  ['compress-video',[video],{compressLevel:'medium'}],['trim-video',[video],{trimStart:'0',trimEnd:'1'}],
  ['mute-video',[video],{}],['extract-audio',[video],{}],['video-to-gif',[video],{}],
  ['compress-audio',[audio],{compressLevel:'medium'}],['trim-audio',[audio],{trimStart:'0',trimEnd:'1'}],
  ['volume-audio',[audio],{volumeFactor:'1.5'}],['convert-audio',[audio],{convertFormat:'mp3'}],
  ['metadata-audio',[audio],{metaTitle:'Synthetic title'}]
 ]) await check('engine '+id,async()=>assertBlob(await testRun(id,files,options)));
 if(process.env.TEST_OCR==='1'){
  await check('engine OCR image',async()=>{const r=await testRun('ocr-image',[ocrImg],{language:'eng'});assertData(r);assert.match(r.data,/TOOLTARI.*123/i)});
  await check('engine OCR PDF',async()=>{const r=await testRun('ocr-pdf',[pdfFile],{language:'eng'});assertData(r);assert.match(r.data,/ToolTari/i)});
 }
 await check('UI mobile image conversion download',async()=>{
  await page.goto(base+'/image-tools/image-converter',{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Image Converter',exact:true}).waitFor();
  await page.locator('input[type=file]').setInputFiles({name:'picture.png',mimeType:'image/png',buffer:imgBuffer});
  await page.selectOption('#output-image-format','JPEG');
  await page.getByRole('button',{name:'Run Processing Engine'}).click();
  const link=page.getByRole('link',{name:'Download Processed Output'});
  await link.waitFor({timeout:30000});assert.match(await link.getAttribute('download'),/picture_ToolTari.jpg/);
  const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
  assert.equal(download.suggestedFilename(),'picture_ToolTari.jpg');
 });
 await check('homepage smart upload carries file to tool without reupload',async()=>{
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Start with your file'}).waitFor();
  await page.locator('input[type=file]').setInputFiles({name:'smart-image.png',mimeType:'image/png',buffer:imgBuffer});
  await page.getByRole('button',{name:/Image Converter/}).click();
  await page.getByRole('heading',{name:'Image Converter',exact:true}).waitFor();
  await page.getByText('smart-image.png',{exact:true}).waitFor();
  await page.selectOption('#output-image-format','JPEG');await page.getByRole('button',{name:'Run Processing Engine'}).click();
  const out=page.getByRole('link',{name:'Download Processed Output'});await out.waitFor({timeout:30000});
  assert.match(await out.getAttribute('download'),/smart-image_ToolTari.jpg/);
 });
 await check('unconfigured account does not expose admin settings',async()=>{await page.goto(base+'/admin');await page.getByRole('heading',{name:'Account service not configured'}).waitFor();assert.equal(await page.getByRole('button',{name:'Save settings'}).count(),0)});
 await check('mobile and desktop home grid has no horizontal overflow',async()=>{
  for(const width of [320,390,768,1366]){await page.setViewportSize({width,height:850});
   await page.goto(base,{waitUntil:'domcontentloaded'});await page.getByRole('heading',{level:1}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),String(width));}
 });
 await check('contact does not falsely submit',async()=>{await page.goto(base+'/contact');await page.getByRole('link',{name:'Open email app'}).waitFor();assert.match(await page.getByRole('link',{name:'Open email app'}).getAttribute('href'),/^mailto:/)});
} finally {
 await browser.close();await rm(temp,{recursive:true,force:true});
}
console.log(JSON.stringify({passed:results.length,failed:failures.length,failures},null,2));if(failures.length)process.exitCode=1;
