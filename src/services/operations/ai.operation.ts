import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';

/**
 * Free, keyless AI text API (pollinations.ai). No backend, no API keys —
 * everything runs from the user's browser.
 */
const AI_API = 'https://text.pollinations.ai/';

async function loadPdfJS(): Promise<any> {
  if ((window as any).pdfjsLib) return (window as any).pdfjsLib;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      resolve(pdfjsLib);
    };
    script.onerror = () => reject(new Error('Failed to load PDF.js library.'));
    document.head.appendChild(script);
  });
}

async function extractPdfText(file: File, onProgress?: (p: number, msg: string) => void): Promise<string> {
  const pdfjsLib = await loadPdfJS();
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let full = '';
  const maxPages = Math.min(pdf.numPages, 30); // cap context size
  for (let i = 1; i <= maxPages; i++) {
    onProgress?.(10 + Math.floor((i / maxPages) * 40), `Reading page ${i} of ${pdf.numPages}...`);
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    full += tc.items.map((it: any) => it.str).join(' ') + '\n';
    if (full.length > 60000) break; // cap ~60k chars of context
  }
  return full.replace(/\s+/g, ' ').trim();
}

async function askAI(system: string, user: string, onProgress?: (p: number, msg: string) => void): Promise<string> {
  onProgress?.(60, 'Asking AI (free, no signup)...');
  const res = await fetch(AI_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      model: 'openai'
    })
  });
  if (!res.ok) throw new Error(`AI service returned ${res.status}. Please try again in a moment.`);
  const text = await res.text();
  if (!text.trim()) throw new Error('AI returned an empty response. Please try again.');
  return text.trim();
}

export const aiOperation: DocumentOperation = {
  id: 'ai',
  name: 'AI Engine',

  validate(ctx: ProcessContext): void {
    const { toolId, files, options } = ctx;
    if (toolId === 'ai-writer' && !options.inputVal?.trim()) {
      throw new Error('Please describe what you want the AI to write.');
    }
    if (toolId === 'chat-pdf') {
      if (files.length === 0) throw new Error('Please upload a PDF to chat with.');
      if (!files[0].name.toLowerCase().endsWith('.pdf')) throw new Error('File must be a valid PDF document.');
      if (!options.inputVal?.trim()) throw new Error('Please type your question about the PDF.');
    }
  },

  async execute(ctx: ProcessContext): Promise<ProcessResult> {
    const { toolId, files, options, onProgress } = ctx;
    const question: string = (options.inputVal || '').trim();

    switch (toolId) {
      case 'ai-writer': {
        onProgress?.(20, 'Drafting your copy...');
        const answer = await askAI(
          'You are ToolTari AI Copywriter. Write clear, engaging, well-structured copy. Use headings and short paragraphs where helpful. No preamble.',
          question,
          onProgress
        );
        onProgress?.(100, 'Done!');
        return { data: answer };
      }

      case 'chat-pdf': {
        onProgress?.(10, 'Extracting PDF text...');
        const context = await extractPdfText(files[0], onProgress);
        if (!context) throw new Error('Could not extract readable text from this PDF.');
        const answer = await askAI(
          'You are ToolTari Chat-with-PDF. Answer the user\'s question using ONLY the document text below. If the answer is not in the document, say so honestly. Be concise.',
          `DOCUMENT:\n${context.slice(0, 50000)}\n\nQUESTION: ${question}`,
          onProgress
        );
        onProgress?.(100, 'Done!');
        return { data: answer };
      }

      default:
        throw new Error(`Unsupported tool "${toolId}" in AI operation.`);
    }
  }
};
