export class HttpError extends Error {
  constructor(status, code) { super(code); this.status=status; this.code=code; }
}
export function json(status, data, headers={}) {
  return new Response(JSON.stringify(data), {status, headers:{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff', ...headers
  }});
}

/** Bound actual streamed body bytes, not just the untrusted Content-Length. */
export async function readBounded(request, maximum) {
  const length = request.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maximum)) throw new HttpError(413, 'body_too_large');
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) { await reader.cancel().catch(()=>{}); throw new HttpError(413,'body_too_large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const all = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { all.set(chunk,offset); offset += chunk.length; }
  return all;
}
export function parseJson(bytes) {
  try { return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
  catch { throw new HttpError(400,'invalid_json'); }
}
