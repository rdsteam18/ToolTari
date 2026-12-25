import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {PDFDocument} from 'pdf-lib';
registerHooks({
 resolve(specifier,ctx,next) {
   if(ctx.parentURL?.endsWith('.ts') && specifier.startsWith('.')) {
     const resolved = new URL(specifier,ctx.parentURL);
     for(const url of [new URL(resolved.href+'.ts'),new URL(resolved.href+'/index.ts')])
       if(existsSync(fileURLToPath(url))) return {url:url.href,shortCircuit:true};
   }
   return next(specifier,ctx);
 },
 load(url,ctx,next) {
   if(url.endsWith('.ts')) return {format:'module',source:stripTypeScriptTypes(readFileSync(new URL(url),'utf8')),shortCircuit:true};
   return next(url,ctx);
 }
});
const root = new URL('../src/',import.meta.url);
const op = async (name) => import(new URL('services/operations/'+name+'.operation.ts',root));
const [{mergeOperation},{splitOperation},{compressOperation},{rotateOperation},{watermarkOperation},{convertOperation},{utilityOperation},{protectOperation}] =
 await Promise.all(['merge','split','compress','rotate','watermark','convert','utility','protect'].map(op));
const {validatorEngine}=await import(new URL('services/documentEngine/validator.ts',root));
const {brandedDownloadName}=await import(new URL('lib/downloadName.ts',root));
const {findPdfExcerpts,createDraftOutline}=await import(new URL('services/operations/localAssist.ts',root));
const {extractYoutubeId}=await import(new URL('services/operations/video.operation.ts',root));
const p=await PDFDocument.create();
for(let i=0;i<3;i++)p.addPage();
const pdf=new File([await p.save()],'Demo.pdf',{type:'application/pdf'});
const png=new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')],'pixel.png',{type:'image/png'});
const run=async(o,toolId,files=[],options={})=>{const ctx={toolId,files,options}; await o.validate(ctx);return o.execute(ctx);};
const doc=async r=>PDFDocument.load(await r.blob.arrayBuffer());
const zip=async r=>JSZip.loadAsync(await r.blob.arrayBuffer());
test('merge PDF preserves six pages',async()=>assert.equal((await doc(await run(mergeOperation,'merge-pdf',[pdf,pdf]))).getPageCount(),6));
test('split PDF packages all requested ranges',async()=>{
 const z=await zip(await run(splitOperation,'split-pdf',[pdf],{splitRanges:'1-2,3'}));
 assert.deepEqual(Object.keys(z.files),['split_1.pdf','split_2.pdf']);
 assert.equal((await PDFDocument.load(await z.file('split_1.pdf').async('uint8array'))).getPageCount(),2);
 assert.equal((await PDFDocument.load(await z.file('split_2.pdf').async('uint8array'))).getPageCount(),1);
});
test('split rejects out-of-range pages',()=>assert.rejects(run(splitOperation,'split-pdf',[pdf],{splitRanges:'1-9'}),/valid page ranges/));
test('compress PDF readable',async()=>assert.equal((await doc(await run(compressOperation,'compress-pdf',[pdf]))).getPageCount(),3));
test('rotate PDF 90 degrees',async()=>assert.equal((await doc(await run(rotateOperation,'rotate-pdf',[pdf],{rotateAngle:90}))).getPage(0).getRotation().angle,90));
test('watermark PDF readable',async()=>assert.equal((await doc(await run(watermarkOperation,'watermark-pdf',[pdf],{watermarkText:'Synthetic'}))).getPageCount(),3));
test('page numbers preserve page count',async()=>assert.equal((await doc(await run(utilityOperation,'add-page-numbers',[pdf]))).getPageCount(),3));
test('delete PDF pages',async()=>assert.equal((await doc(await run(splitOperation,'delete-pages',[pdf],{pagesToDelete:[1]}))).getPageCount(),2));
test('extract PDF pages',async()=>assert.equal((await doc(await run(splitOperation,'extract-pages',[pdf],{pagesToExtract:[1]}))).getPageCount(),1));
test('two images to two PDF pages',async()=>assert.equal((await doc(await run(mergeOperation,'image-to-pdf',[png,png]))).getPageCount(),2));
test('ZIP preserves duplicate files and compresses repetitive bytes',async()=>{
 const files=[new File(['a'.repeat(100000)],'same.txt',{type:'text/plain'}),new File(['b'.repeat(100000)],'same.txt',{type:'text/plain'})];
 const r=await run(compressOperation,'zip-compressor',files);
 assert.ok(r.blob.size<100000);
 const z=await zip(r);assert.equal((await z.file('same.txt').async('text'))[0],'a');
 assert.equal((await z.file('same_2.txt').async('text'))[0],'b');
});
test('Base64 Unicode roundtrip',async()=>{
 const sample='नमस्ते Ahmedabad';
 const encoded=await run(convertOperation,'base64-converter',[],{inputVal:sample,mode:'encode'});
 assert.equal((await run(convertOperation,'base64-converter',[],{inputVal:encoded.data,mode:'decode'})).data,sample);
});
test('text uppercase and title case',async()=>{
 assert.equal((await run(convertOperation,'text-converter',[],{inputVal:'hello Dot',transform:'upper'})).data,'HELLO DOT');
 assert.equal((await run(convertOperation,'text-converter',[],{inputVal:'hELLO dot',transform:'title'})).data,'Hello Dot');
});
test('word counter totals',async()=>assert.deepEqual((await run(utilityOperation,'word-counter',[],{inputVal:'One two. Three?\nHere!'})).data,{words:4,characters:21,sentences:3,paragraphs:2,readingTime:1}));
test('random number zero and uniqueness',async()=>assert.deepEqual([...(await run(utilityOperation,'random-number',[],{min:0,max:5,count:6,unique:true})).data].sort((a,b)=>a-b),[0,1,2,3,4,5]));
test('reversed random range rejects',()=>assert.rejects(run(utilityOperation,'random-number',[],{min:5,max:4,count:1}),/ordered/));
test('valid HEX to RGB',async()=>assert.deepEqual((await run(convertOperation,'color-converter',[],{hex:'#1fa'})).data.rgb,{r:17,g:255,b:170}));
test('bad HEX rejected',()=>assert.rejects(run(convertOperation,'color-converter',[],{hex:'#1g2233'}),/valid HEX/));
test('rename files ZIP preserves bytes',async()=>{
 const z=await zip(await run(utilityOperation,'file-renamer',[png,png],{prefix:'demo-'}));
 assert.deepEqual(Object.keys(z.files),['demo-pixel.png','demo-pixel_2.png']);
 assert.deepEqual(Buffer.from(await z.file('demo-pixel_2.png').async('uint8array')),Buffer.from(await png.arrayBuffer()));
});
test('QR generator real PNG',async()=>{
 const r=await run(utilityOperation,'qr-generator',[],{qrText:'Synthetic check'});
 assert.equal(r.blob.type,'image/png');
 assert.deepEqual([...new Uint8Array(await r.blob.slice(0,8).arrayBuffer())],[137,80,78,71,13,10,26,10]);
});
test('password generator length and character classes',async()=>{
 const r=await run(protectOperation,'password-generator',[],{length:32,upper:true,lower:true,nums:true,symbols:true});
 assert.equal(r.data.password.length,32);assert.match(r.data.password,/[A-Z]/);assert.match(r.data.password,/[0-9]/);
});
test('password generator rejects no groups',()=>assert.rejects(run(protectOperation,'password-generator',[],{length:16,upper:false,lower:false,nums:false,symbols:false}),/character set/));
test('local PDF matching Hindi',()=>assert.match(findPdfExcerpts([{page:1,text:'शुल्क २०० रुपये है'}],'शुल्क क्या है'),/Page 1:.*२००/));
test('local writing outline, no external model needed',()=>assert.match(createDraftOutline('A synthetic newsletter'),/Brief: A synthetic newsletter/));
test('actual download filename and MIME extension',()=>assert.equal(brandedDownloadName('Demo.png','output.jpg','image/jpeg'),'Demo_ToolTari.jpg'));
test('brand not duplicated',()=>assert.equal(brandedDownloadName('demo_ToolTari.pdf','out.pdf','application/pdf'),'demo_ToolTari.pdf'));
test('YouTube Shorts URL parser strict hostname',()=>{
 assert.equal(extractYoutubeId('https://www.youtube.com/shorts/abcdefghijk'),'abcdefghijk');
 assert.throws(()=>extractYoutubeId('https://example.org/watch?v=abcdefghijk'));
});
for (const toolId of ['ai-writer','qr-generator','youtube-thumbnail','instagram-downloader'])
 test(toolId+' permits no input file',()=>validatorEngine.validate({toolId,files:[],options:{}}));
test('PDF validation detects non-PDF bytes',()=>assert.rejects(validatorEngine.validate({toolId:'merge-pdf',files:[new File(['abc'],'fake.pdf',{type:'application/pdf'})],options:{}},['.pdf']),/Invalid PDF header/));

test('protect PDF password is genuinely required',async()=>{
 const {PDFDocument:EncryptedPDF}=await import('@cantoo/pdf-lib');
 const result=await run(protectOperation,'protect-pdf',[pdf],{password:'sample-pass-123'});
 const bytes=await result.blob.arrayBuffer();await assert.rejects(EncryptedPDF.load(bytes));
 const unlocked=await EncryptedPDF.load(bytes,{password:'sample-pass-123'});assert.equal(unlocked.getPageCount(),3);
});
