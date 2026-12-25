import {mkdir,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
const target='public/ocr';
await mkdir(target,{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',join(target,'worker.min.js'));
for(const base of ['tesseract-core-lstm','tesseract-core-simd-lstm']){
 for(const ext of ['wasm','wasm.js'])await copyFile(`node_modules/tesseract.js-core/${base}.${ext}`,join(target,`${base}.${ext}`));
}
for(const lang of ['eng','hin','guj']){
 await copyFile(`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`,join(target,`${lang}.traineddata.gz`));
}
