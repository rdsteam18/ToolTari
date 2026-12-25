import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';

import { createDraftOutline, findPdfExcerpts } from './localAssist';

import { loadPdfJS } from '../documentEngine/pdfRenderer';

async function extractPdfText(file: File, onProgress?: (p: number, msg: string) => void) {
  const pdfjsLib = await loadPdfJS();
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;
  const pages: Array<{ page: number; text: string }> = [];
  let remaining = 60000;
  const maxPages = Math.min(pdf.numPages, 30);
  try {
    for (let i = 1; i <= maxPages && remaining > 0; i++) {
      onProgress?.(10 + Math.floor((i / maxPages) * 40), `Reading page ${i} of ${pdf.numPages}...`);
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const text = tc.items.map(item => 'str' in item ? item.str : '').join(' ').trim().slice(0, remaining);
      pages.push({page: i, text});
      remaining -= text.length;
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}

export const aiOperation: DocumentOperation = {
  id: 'ai',
  name: 'Local document and writing assistance',

  validate(ctx: ProcessContext): void {
    const { toolId, files, options } = ctx;
    if (toolId === 'ai-writer' && !options.inputVal?.trim()) {
      throw new Error('Please enter a writing brief.');
    }
    if (toolId === 'chat-pdf') {
      if (files.length === 0) throw new Error('Please upload a PDF to search.');
      if (!files[0].name.toLowerCase().endsWith('.pdf')) throw new Error('File must be a valid PDF document.');
      if (!options.inputVal?.trim()) throw new Error('Please type your question about the PDF.');
    }
  },

  async execute(ctx: ProcessContext): Promise<ProcessResult> {
    const { toolId, files, options, onProgress } = ctx;
    const question: string = (options.inputVal || '').trim();

    switch (toolId) {
      case 'ai-writer':
        onProgress?.(100, 'Writing outline ready.');
        return { data: createDraftOutline(question) };

      case 'chat-pdf': {
        const pages = await extractPdfText(files[0], onProgress);
        if (!pages.some(page => page.text)) throw new Error('No selectable text found. Try OCR PDF first.');
        onProgress?.(100, 'PDF search complete.');
        return { data: findPdfExcerpts(pages, question) };
      }

      default:
        throw new Error(`Unsupported tool "${toolId}" in AI operation.`);
    }
  }
};
