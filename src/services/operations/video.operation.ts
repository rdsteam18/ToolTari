import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';
import { videoEngine } from '../videoEngine';

/**
 * Extract Instagram shortcode from various URL formats
 */
function extractInstagramShortcode(url: string): string {
  const m = url.match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('Invalid Instagram URL. Paste a post, reel or video link.');
  return m[1];
}

/**
 * Best-effort public media resolution for Instagram posts.
 * Instagram aggressively rate-limits scraping, so this tries the lightweight
 * embed endpoint through a CORS proxy and falls back to a clear error.
 */
async function resolveInstagramMedia(
  shortcode: string,
  onProgress?: (p: number, msg: string) => void
): Promise<{ videoUrl?: string; imageUrl?: string }> {
  onProgress?.(50, 'Fetching public media info...');
  const pageUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
  try {
    const proxied = `https://api.allorigins.win/raw?url=${encodeURIComponent(pageUrl)}`;
    const res = await fetch(proxied);
    if (!res.ok) throw new Error('fetch failed');
    const html = await res.text();
    const ogVideo = html.match(/<meta[^>]+property="og:video"[^>]+content="([^"]+)"/);
    const ogImage = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/);
    if (ogVideo) return { videoUrl: ogVideo[1].replace(/&amp;/g, '&'), imageUrl: ogImage?.[1].replace(/&amp;/g, '&') };
    if (ogImage) return { imageUrl: ogImage[1].replace(/&amp;/g, '&') };
  } catch {
    // fall through to error below
  }
  throw new Error('Instagram blocked this download (rate limit / login required). Try a public post link, or use the video URL directly in your browser to save it.');
}

/**
 * Extract high quality YouTube cover image from link
 */
function extractYoutubeThumbnail(url: string): { videoId: string; imageUrl: string } {
  let videoId = '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);

  if (match && match[2].length === 11) {
    videoId = match[2];
  } else {
    throw new Error('Invalid YouTube URL. Please enter a valid watch or share link.');
  }

  return {
    videoId,
    imageUrl: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
  };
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

      case 'instagram-downloader': {
        const url = options.inputVal || '';
        onProgress?.(30, 'Resolving Instagram media...');
        const shortcode = extractInstagramShortcode(url);
        // Try public oEmbed + page meta via CORS-friendly endpoints
        const media = await resolveInstagramMedia(shortcode, onProgress);
        if (media.videoUrl) {
          const response = await fetch(media.videoUrl);
          outputBlob = await response.blob();
          outputName = options.outputFilename || `instagram_${shortcode}.mp4`;
        } else if (media.imageUrl) {
          const response = await fetch(media.imageUrl);
          outputBlob = await response.blob();
          outputName = options.outputFilename || `instagram_${shortcode}.jpg`;
        }
        data = { shortcode, thumbnail: media.imageUrl };
        break;
      }

      case 'youtube-thumbnail': {
        const url = options.inputVal || '';
        onProgress?.(50, 'Extracting thumbnail ID parameters...');
        const thumbnailInfo = extractYoutubeThumbnail(url);
        data = thumbnailInfo;
        
        // Return thumbnail image as blob if available for direct download
        if (thumbnailInfo.imageUrl) {
          const response = await fetch(thumbnailInfo.imageUrl);
          outputBlob = await response.blob();
          outputName = 'youtube_thumbnail.jpg';
        }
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
