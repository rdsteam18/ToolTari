import { getAllTools } from '../toolRegistry';

type Kind = 'pdf' | 'image' | 'video' | 'audio' | 'docx' | 'other';
const ids: Record<Kind,string[]> = {
  pdf:['merge-pdf','compress-pdf','split-pdf','rotate-pdf','pdf-to-image','pdf-to-word','pdf-to-ppt',
    'ocr-pdf','chat-pdf','watermark-pdf','add-page-numbers','extract-pages','delete-pages','protect-pdf'],
  image:['image-converter','compress-image','resize-image','crop-image','rotate-image','image-to-pdf',
    'watermark-image','blur-image','image-filter','image-metadata','image-to-base64','ocr-image','qr-scanner'],
  video:['compress-video','trim-video','mute-video','extract-audio','video-to-gif'],
  audio:['compress-audio','trim-audio','convert-audio','volume-audio','metadata-audio'],
  docx:['word-to-pdf'],
  other:[]
};

/** Restrict file suggestions to verified, compatible original file types. */
export function classifyFile(file: Pick<File,'name'|'type'>):Kind {
  const name=file.name.toLowerCase(), type=file.type.toLowerCase();
  if(type==='application/pdf'||name.endsWith('.pdf'))return 'pdf';
  if(type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'||name.endsWith('.docx'))return 'docx';
  if(/\.(png|jpe?g|webp|bmp|gif)$/.test(name)&&(!type||type.startsWith('image/')))return 'image';
  if(/\.(mp4|mov|mkv|avi|webm|flv|m4v|ogv)$/.test(name)&&(!type||type.startsWith('video/')))return 'video';
  if(/\.(mp3|wav|aac|m4a|ogg|opus|flac|aiff)$/.test(name)&&(!type||type.startsWith('audio/')))return 'audio';
  return 'other';
}
export function suggestedTools(file:File) {
  const kind = classifyFile(file);
  const compatible = [...ids[kind], 'file-renamer', 'zip-compressor'];
  const active = getAllTools().filter(tool=>tool.status === 'active');
  return compatible.flatMap(id=>active.find(tool=>tool.id===id)||[]);
}

let pending: {file:File;toolId:string;expires:number} | null = null;
let timer: ReturnType<typeof setTimeout>|undefined;
export function prepareFile(file:File,toolId:string) {
  clearPendingFile();
  pending={file,toolId,expires:Date.now()+120000};
  timer=setTimeout(clearPendingFile,120000);
}

/** Single-use memory-only handoff. Nothing is written to storage or the URL. */
export function consumePendingFile(toolId:string):File|null {
  if(!pending || pending.toolId!==toolId || Date.now()>pending.expires){clearPendingFile();return null;}
  const file=pending.file;
  clearPendingFile();
  return file;
}

export function clearPendingFile() {
  pending=null;
  if(timer)clearTimeout(timer);
  timer=undefined;
}
