export const FREE_DAILY_LIMIT = 10;
export const PRICE_PAISE = 900;
export const MAX_BATCH_SIZE = 5;
export const MAX_INPUT_BYTES = 40_000;
export const MAX_ITEM_CHARS = 8_000;
export const RESERVATION_TTL_MS = 2 * 60_000;
export const MAX_IN_FLIGHT = 2;
// Explicit provisional fair-use setting, not an unlimited subscription claim.
export const DEFAULT_PAID_DAILY_LIMIT = 500;

// These IDs are derived from the repository's tool registry. Status is not an assertion that every tool works.
export const TOOL_IDS = Object.freeze([
  'chat-pdf','ai-writer','ocr-pdf','ocr-image','compress-audio','trim-audio','volume-audio',
  'convert-audio','metadata-audio','base64-converter','image-to-base64','password-generator',
  'password-strength','random-number','color-converter','file-renamer','text-converter','word-counter',
  'qr-generator','qr-scanner','zip-compressor','word-to-pdf','youtube-thumbnail','instagram-downloader',
  'compress-video','trim-video','mute-video','extract-audio','video-to-gif','image-to-pdf',
  'compress-image','resize-image','crop-image','image-converter','rotate-image','image-filter',
  'blur-image','image-metadata','watermark-image','merge-pdf','split-pdf','compress-pdf',
  'protect-pdf','unlock-pdf','rotate-pdf','watermark-pdf','add-page-numbers','delete-pages',
  'extract-pages','pdf-to-word','pdf-to-ppt','pdf-to-image'
]);

export const METERED_TOOLS = new Set(['text-converter', 'word-counter', 'image-converter']);
const toolIdsSet = new Set(TOOL_IDS);
export function isToolId(id) { return toolIdsSet.has(id); }

// India Standard Time is fixed UTC+05:30 (no DST).
const IST_OFFSET = 330 * 60_000;
const DAY_MS = 86_400_000;
export function istDay(now) {
  return new Date(now + IST_OFFSET).toISOString().slice(0, 10);
}
export function nextIstMidnight(now) {
  return (Math.floor((now + IST_OFFSET) / DAY_MS) + 1) * DAY_MS - IST_OFFSET;
}
export function paidLimit(env) {
  const n = Number(env.PAID_DAILY_LIMIT ?? DEFAULT_PAID_DAILY_LIMIT);
  return Number.isSafeInteger(n) && n > FREE_DAILY_LIMIT && n <= 10_000 ? n : DEFAULT_PAID_DAILY_LIMIT;
}
export function validRequestId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{16,80}$/.test(id);
}
