import JSZip from 'jszip';
import type { ProcessContext, ProcessResult, ToolProcessor } from './processingEngine';
import { runToolProcessor } from './processingEngine';
import { brandedDownloadName } from './downloadName';

export const batchTools = ['image-converter','compress-image','resize-image','rotate-image','watermark-image'];

/** Bounded sequential local batches protect mobile memory and retain per-file failures. */
export async function runBatch(processor: ToolProcessor, ctx: ProcessContext): Promise<ProcessResult> {
  if (ctx.files.length > 10 || ctx.files.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 * 1024) {
    return {error: 'Choose at most 10 files, up to 50 MB in total.'};
  }
  const zip = new JSZip();
  const failures: string[] = [];
  const used = new Set<string>();
  let succeeded = 0;
  for (const [index, file] of ctx.files.entries()) {
    const result = await runToolProcessor(processor, {
      ...ctx, files: [file], options: {...ctx.options},
      onProgress: (percent, message) => ctx.onProgress?.(
        Math.floor((index + Math.min(1, percent/100)) / ctx.files.length * 100),
        `File ${index+1} of ${ctx.files.length}: ${message}`)
    });
    if (result.error || !result.blob) {
      failures.push(`${file.name}: ${result.error || 'No output'}`);
      continue;
    }
    const proposed = result.outputName || brandedDownloadName(file.name, 'result.bin', result.blob.type);
    let name = proposed, count = 2;
    const ext = proposed.match(/(\.[^.]+)$/)?.[1] || '';
    const stem = ext ? proposed.slice(0, -ext.length) : proposed;
    while (used.has(name.toLowerCase())) name = `${stem}_${count++}${ext}`;
    used.add(name.toLowerCase());
    zip.file(name, await result.blob.arrayBuffer());
    succeeded++;
  }
  if (!succeeded) return {error: failures.join('; ') || 'No files succeeded.'};
  if (failures.length) zip.file('batch-errors.txt', failures.join('\n'));
  return {blob: await zip.generateAsync({type:'blob', compression:'DEFLATE'}),
    outputName:'batch_ToolTari.zip', data:{succeeded, failures}};
}
