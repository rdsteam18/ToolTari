const mimeExtensions: Record<string, string> = {
  'application/pdf': 'pdf', 'application/zip': 'zip', 'image/png': 'png',
  'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/wav': 'wav',
  'audio/flac': 'flac', 'audio/aac': 'aac', 'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx'
};

/** Preserve the original stem, sanitize filenames, brand the download and retain its actual format. */
export function brandedDownloadName(inputName: string | undefined, suggested: string | undefined, mime = ''): string {
  const fallback = suggested || 'result';
  const source = inputName || fallback;
  const stem = source.replace(/\.[^.]+$/, '').replace(/_ToolTari$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+|\.+$/g, '').trim().slice(0, 160) || 'result';
  const extension = mimeExtensions[mime.toLowerCase()] || fallback.match(/\.([a-z\d]{1,12})$/i)?.[1]?.toLowerCase();
  return `${stem}_ToolTari${extension ? '.' + extension : ''}`;
}
