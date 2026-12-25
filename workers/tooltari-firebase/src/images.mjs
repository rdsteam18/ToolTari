/** Limits deliberately small until deployment resource and load tests are complete. */
export const MAX_IMAGE_BYTES=1024*1024;
export const MAX_IMAGE_PIXELS=4_000_000;
export const MAX_IMAGE_DIMENSION=4096;
export const MAX_IMAGE_BATCH=3;
export const MAX_IMAGE_JSON_BYTES=4_250_000;
export const MAX_IMAGE_OUTPUT_BYTES=1024*1024;
const formats=new Set(['png','jpeg','webp']);
const b64Limit=Math.ceil(MAX_IMAGE_BYTES/3)*4;

function signature(buffer) {
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png';
  if(buffer.length>=3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255) return 'jpeg';
  if(buffer.length>=12&&buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP') return 'webp';
  return null;
}
export async function convertImage(item) {
  if(!formats.has(item.sourceFormat)||!formats.has(item.targetFormat)||
    typeof item.dataBase64!=='string'||!item.dataBase64.length||item.dataBase64.length>b64Limit||
    item.dataBase64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(item.dataBase64))
    throw new Error('invalid_image');
  const input=Buffer.from(item.dataBase64,'base64');
  if(input.length>MAX_IMAGE_BYTES||signature(input)!==item.sourceFormat||
     input.toString('base64')!==item.dataBase64) throw new Error('invalid_image');
  const sharp=(await import('sharp')).default;
  // Native decoder sees only allowed magic bytes, is pixel bounded, and excludes multipage images.
  const pipeline=sharp(input,{limitInputPixels:MAX_IMAGE_PIXELS,failOn:'warning',sequentialRead:true}).timeout({seconds:10});
  const meta=await pipeline.metadata();
  if(meta.format!==item.sourceFormat||(meta.pages??1)!==1||
    !Number.isSafeInteger(meta.width)||!Number.isSafeInteger(meta.height)||
    meta.width<1||meta.height<1||meta.width>MAX_IMAGE_DIMENSION||meta.height>MAX_IMAGE_DIMENSION||
    meta.width*meta.height>MAX_IMAGE_PIXELS) throw new Error('invalid_dimensions');
  // Apply EXIF orientation, strip metadata by default, and flatten transparent JPEG onto white.
  pipeline.rotate();
  if(item.targetFormat==='jpeg')pipeline.flatten({background:'#ffffff'}).jpeg({quality:85});
  else if(item.targetFormat==='png')pipeline.png({compressionLevel:6});
  else pipeline.webp({quality:85});
  const {data,info}=await pipeline.toBuffer({resolveWithObject:true});
  if(data.length===0||data.length>MAX_IMAGE_OUTPUT_BYTES||signature(data)!==item.targetFormat||
      info.format!==item.targetFormat||info.width*info.height>MAX_IMAGE_PIXELS)
    throw new Error('invalid_output');
  return {format:item.targetFormat,mimeType:'image/'+item.targetFormat,width:info.width,height:info.height,dataBase64:data.toString('base64')};
}
