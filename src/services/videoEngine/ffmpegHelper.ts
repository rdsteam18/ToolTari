import type { FFmpeg } from '@ffmpeg/ffmpeg';

type Progress = (percent: number, message: string) => void;
let instance: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;
let busy = false;

/** Load single-threaded worker only while a media operation is requested. */
async function loadFFmpeg(onProgress?: Progress): Promise<FFmpeg> {
  if (instance) return instance;
  if (!loading) {
    loading = (async () => {
      onProgress?.(10, 'Loading the local media engine...');
      const [{ FFmpeg }, { default: coreURL }, { default: wasmURL }] = await Promise.all([
        import('@ffmpeg/ffmpeg'),
        import('@ffmpeg/core?url'),
        import('@ffmpeg/core/wasm?url')
      ]);
      const ffmpeg = new FFmpeg();
      try {
        await ffmpeg.load({coreURL, wasmURL});
        instance = ffmpeg;
        return ffmpeg;
      } catch (error) {
        ffmpeg.terminate();
        throw error;
      }
    })().finally(() => { loading = null; });
  }
  return loading;
}

export const ffmpegHelper = {
  loadFFmpeg,
  /** Run a single command in the local virtual filesystem and release its files. */
  async runCommand(inputFile: File, outputName: string, args: string[], onProgress?: Progress): Promise<Blob> {
    if (busy) throw new Error('A media operation is already running.');
    busy = true;
    let ffmpeg: FFmpeg | undefined;
    const listener = ({progress}: {progress: number}) =>
      onProgress?.(30 + Math.floor(Math.max(0, Math.min(1, progress)) * 60), 'Processing media...');
    try {
      ffmpeg = await loadFFmpeg(onProgress);
      ffmpeg.on('progress', listener);
      await ffmpeg.writeFile('input.mp4', new Uint8Array(await inputFile.arrayBuffer()));
      const exit = await ffmpeg.exec(args, 180000);
      if (exit !== 0) throw new Error('Media conversion did not finish. Check the format and try a smaller file.');
      const result = await ffmpeg.readFile(outputName);
      if (!(result instanceof Uint8Array) || result.length === 0) throw new Error('The output file was empty.');
      const data = new Uint8Array(result.length);
      data.set(result);
      onProgress?.(90, 'Preparing download...');
      return new Blob([data], {type: this.getMimeType(outputName)});
    } finally {
      if (ffmpeg) {
        ffmpeg.off('progress', listener);
        await Promise.allSettled([ffmpeg.deleteFile('input.mp4'), ffmpeg.deleteFile(outputName)]);
      }
      busy = false;
    }
  },

  getMimeType(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase();
    const types: Record<string, string> = {
      webm: 'video/webm', mov: 'video/quicktime', gif: 'image/gif',
      mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', m4a: 'audio/mp4',
      flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/opus', aiff: 'audio/aiff'
    };
    return types[ext || ''] || 'video/mp4';
  }
};
