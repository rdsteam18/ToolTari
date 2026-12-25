import {MAX_ITEM_CHARS,MAX_BATCH_SIZE,validRequestId} from './policy.mjs';
import {convertImage,MAX_IMAGE_BATCH} from './images.mjs';
import {HttpError} from './http.mjs';
const modes = new Set(['upper','lower','title']);

/** Remote text processors demonstrate the whole trusted quota pipeline, not browser enforcement. */
export function validateBatch(tool, body) {
  if (!body || body.remoteProcessingConsent !== true) throw new HttpError(400,'remote_consent_required');
  const items = body.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > (tool==='image-converter'?MAX_IMAGE_BATCH:MAX_BATCH_SIZE)) throw new HttpError(400,'invalid_batch_size');
  const seen = new Set();
  for (const item of items) {
    if (!item || !validRequestId(item.requestId) || seen.has(item.requestId)) throw new HttpError(400,'invalid_item');
    if (tool!=='image-converter'&&(typeof item.text!=='string'||item.text.length>MAX_ITEM_CHARS)) throw new HttpError(400,'invalid_item');
    if (tool === 'text-converter' && !modes.has(item.mode)) throw new HttpError(400,'invalid_mode');
    seen.add(item.requestId);
  }
  return items;
}
export async function processItem(tool,item) {
  switch (tool) {
    case 'image-converter': return convertImage(item);
    case 'text-converter':
      if(item.mode === 'upper') return {text:item.text.toUpperCase()};
      if(item.mode === 'lower') return {text:item.text.toLowerCase()};
      return {text: item.text.toLowerCase().replace(/\p{L}+/gu,s=>s[0].toUpperCase()+s.slice(1))};
    case 'word-counter':
      return {words:item.text.trim().split(/\s+/u).filter(Boolean).length,characters:[...item.text].length};
    default: throw new Error('Processor not enabled');
  }
}
