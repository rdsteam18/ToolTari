import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';
import { videoEngine } from '../videoEngine';

/** Accept only standard YouTube public video links, not unrelated hosts. */
export function extractYoutubeId(input: string): string {
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error('Enter a valid YouTube video URL.'); }
  let id: string | null = null;
  const host = url.hostname.toLowerCase();
  if (url.protocol === 'https:') {
    if (host === 'youtu.be') id = url.pathname.split('/')[1] || null;
    else if (['youtube.com','www.youtube.com','m.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)\/?$/)?.[1] ?? null;
    }
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('Enter a valid YouTube watch, share or Shorts URL.');
  return id;
}

export const videoOperation: DocumentOperation = {
  id: 'video',
  name: 'Video Processing Engine',

  validate(ctx: ProcessContext): void {
    const { toolId, files, options } = ctx;

    if (toolId !== 'youtube-thumbnail' && toolId !== 'instagram-downloader' && files.length === 0) {
      throw new Error('Please select a video file to process.');
    }

    if (toolId === 'trim-video') {
      const start = parseFloat(options.trimStart);
      const end = parseFloat(options.trimEnd);
      if (isNaN(start) || isNaN(end) || start < 0 || end <= start) {
        throw new Error('Please enter valid Start and End times. End time must be greater than Start time.');
      }
    }

    if (toolId === 'youtube-thumbnail' && !options.inputVal) {
      throw new Error('Please enter a YouTube video URL.');
    }

    if (toolId === 'instagram-downloader' && !options.inputVal) {
      throw new Error('Please enter an Instagram post or reel URL.');
    }
  },

  async execute(ctx: ProcessContext): Promise<ProcessResult> {
    const { toolId, files, options, onProgress } = ctx;
    let outputBlob: Blob | undefined = undefined;
    let outputName = 'processed_video.mp4';
    let data: any = null;

    switch (toolId) {
      case 'compress-video': {
        const level = options.compressLevel || 'medium';
        onProgress?.(20, 'Analyzing file frames...');
        outputBlob = await videoEngine.compressVideo(files[0], level as any, onProgress);
        outputName = options.outputFilename || 'compressed_video.mp4';
        break;
      }

      case 'trim-video': {
        const start = parseFloat(options.trimStart) || 0;
        const end = parseFloat(options.trimEnd) || 10;
        onProgress?.(20, 'Seeking trim markers...');
        outputBlob = await videoEngine.trimVideo(files[0], start, end, onProgress);
        outputName = options.outputFilename || 'trimmed_video.mp4';
        break;
      }

      case 'mute-video':
        onProgress?.(20, 'Stripping audio tracks...');
        outputBlob = await videoEngine.muteVideo(files[0], onProgress);
        outputName = options.outputFilename || 'muted_video.mp4';
        break;

      case 'extract-audio':
        onProgress?.(20, 'Extracting audio track channels...');
        outputBlob = await videoEngine.extractAudio(files[0], onProgress);
        outputName = options.outputFilename || 'extracted_audio.mp3';
        break;

      case 'video-to-gif':
        onProgress?.(20, 'Converting video frames to animated GIF...');
        outputBlob = await videoEngine.convertFormat(files[0], 'gif', onProgress);
        outputName = options.outputFilename || 'video_animation.gif';
        break;

      case 'instagram-downloader':
        throw new Error('Instagram downloads are currently unavailable. Use the original platform for media you own or have permission to download.');

      case 'youtube-thumbnail': {
        const videoId = extractYoutubeId(options.inputVal || '');
        onProgress?.(50, 'Looking up available thumbnail...');
        const signal = AbortSignal.timeout(10000);
        for (const size of ['maxresdefault','hqdefault','mqdefault']) {
          const imageUrl = `https://i.ytimg.com/vi/${videoId}/${size}.jpg`;
          try {
            const response = await fetch(imageUrl, {signal});
            if (!response.ok) continue;
            const candidate = await response.blob();
            if (!candidate.size || !candidate.type.startsWith('image/')) continue;
            outputBlob = candidate;
            data = {videoId, imageUrl};
            break;
          } catch { if (signal.aborted) break; }
        }
        if (!outputBlob) throw new Error('No downloadable thumbnail available. Check the URL and try again.');
        outputName = `youtube_${videoId}.jpg`;
        break;
      }

      default:
        throw new Error(`Unsupported tool "${toolId}" in video operation.`);
    }

    return {
      blob: outputBlob,
      outputName,
      data
    };
  }
};
