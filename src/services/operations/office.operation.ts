import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import pptxgen from 'pptxgenjs';

/**
 * Helper to load PDF.js dynamically from CDN
 */
async function loadPdfJS(): Promise<any> {
  if ((window as any).pdfjsLib) {
    return (window as any).pdfjsLib;
  }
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

/** Extract plain text per page from a PDF file */
async function extractPdfPages(file: File, onProgress?: (p: number, msg: string) => void): Promise<string[]> {
  const pdfjsLib = await loadPdfJS();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress?.(10 + Math.floor((i / pdf.numPages) * 50), `Reading page ${i} of ${pdf.numPages}...`);
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const text = tc.items.map((it: any) => it.str).join(' ').replace(/\s+/g, ' ').trim();
    pages.push(text);
  }
  return pages;
}

/** Parse a .docx file into paragraphs of plain text (via jszip + XML) */
async function extractDocxParagraphs(file: File): Promise<string[]> {
  const zip = await JSZip.loadAsync(file);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) throw new Error('Invalid Word document: document.xml not found.');
  const xml = await docXmlFile.async('text');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const paras: string[] = [];
  const pNodes = doc.getElementsByTagName('w:p');
  for (let i = 0; i < pNodes.length; i++) {
    const tNodes = pNodes[i].getElementsByTagName('w:t');
    let text = '';
    for (let j = 0; j < tNodes.length; j++) {
      text += tNodes[j].textContent || '';
      // respect preserved spaces
      if (tNodes[j].getAttribute('xml:space') === 'preserve') text += '';
    }
    // re-add spaces between runs that were split
    const runs: string[] = [];
    for (let j = 0; j < tNodes.length; j++) runs.push(tNodes[j].textContent || '');
    text = runs.join(' ').replace(/\s+/g, ' ').trim();
    if (text) paras.push(text);
  }
  if (paras.length === 0) throw new Error('No readable text found in this Word document.');
  return paras;
}

export const officeOperation: DocumentOperation = {
  id: 'office',
  name: 'Office Conversion Engine',

  validate(ctx: ProcessContext): void {
    const { toolId, files } = ctx;
    if (files.length === 0) {
      throw new Error('Please select a file to convert.');
    }
    const name = files[0].name.toLowerCase();
    if ((toolId === 'pdf-to-word' || toolId === 'pdf-to-ppt') && !name.endsWith('.pdf')) {
      throw new Error('File must be a valid PDF document.');
    }
    if (toolId === 'word-to-pdf' && !name.endsWith('.docx')) {
      throw new Error('File must be a valid Word (.docx) document.');
    }
  },

  async execute(ctx: ProcessContext): Promise<ProcessResult> {
    const { toolId, files, options, onProgress } = ctx;
    const file = files[0];
    const baseName = file.name.replace(/\.[^.]+$/, '');
    let outputBlob: Blob;
    let outputName: string;

    switch (toolId) {
      case 'pdf-to-word': {
        onProgress?.(10, 'Loading PDF text extractor...');
        const pages = await extractPdfPages(file, onProgress);
        onProgress?.(70, 'Building Word document...');
        const children = pages.flatMap((text, i) => [
          new Paragraph({ text: `Page ${i + 1}`, heading: HeadingLevel.HEADING_2 }),
          ...text.split(/(?<=[.!?])\s+/).filter(Boolean).map((sent) => new Paragraph({ children: [new TextRun(sent)] })),
          new Paragraph({ text: '' })
        ]);
        const doc = new Document({ sections: [{ children }] });
        outputBlob = await Packer.toBlob(doc);
        outputName = options.outputFilename || `${baseName}.docx`;
        break;
      }

      case 'pdf-to-ppt': {
        onProgress?.(10, 'Loading PDF text extractor...');
        const pages = await extractPdfPages(file, onProgress);
        onProgress?.(70, 'Building PowerPoint slides...');
        const pptx = new pptxgen();
        pptx.defineLayout({ name: 'WIDE', width: 13.33, height: 7.5 });
        pptx.layout = 'WIDE';
        pages.forEach((text, i) => {
          const slide = pptx.addSlide();
          slide.addText(`Page ${i + 1}`, { x: 0.5, y: 0.3, w: 12.3, h: 0.6, fontSize: 28, bold: true, color: '1F4E79' });
          const bullets = text.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 12);
          slide.addText(bullets.map((b) => ({ text: b, options: { bullet: true } })), {
            x: 0.5, y: 1.1, w: 12.3, h: 5.9, fontSize: 16, color: '333333', valign: 'top'
          });
        });
        const out = await pptx.write({ outputType: 'blob' });
        outputBlob = out as Blob;
        outputName = options.outputFilename || `${baseName}.pptx`;
        break;
      }

      case 'word-to-pdf': {
        onProgress?.(20, 'Reading Word document...');
        const paras = await extractDocxParagraphs(file);
        onProgress?.(50, 'Rendering PDF pages...');
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontSize = 11;
        const lineHeight = 16;
        const margin = 50;
        let page = pdfDoc.addPage();
        let { width, height } = page.getSize();
        let y = height - margin;

        const drawWrapped = (text: string) => {
          const words = text.split(/\s+/);
          let line = '';
          for (const w of words) {
            const test = line ? line + ' ' + w : w;
            if (font.widthOfTextAtSize(test, fontSize) > width - margin * 2) {
              if (y - lineHeight < margin) {
                page = pdfDoc.addPage();
                ({ width, height } = page.getSize());
                y = height - margin;
              }
              page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.15, 0.15, 0.15) });
              y -= lineHeight;
              line = w;
            } else {
              line = test;
            }
          }
          if (line) {
            if (y - lineHeight < margin) {
              page = pdfDoc.addPage();
              ({ width, height } = page.getSize());
              y = height - margin;
            }
            page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.15, 0.15, 0.15) });
            y -= lineHeight;
          }
          y -= 8; // paragraph spacing
        };

        const total = paras.length;
        paras.forEach((pText, i) => {
          if (i % 10 === 0) onProgress?.(50 + Math.floor((i / total) * 40), `Rendering paragraph ${i + 1} of ${total}...`);
          drawWrapped(pText);
        });

        const bytes = await pdfDoc.save();
        // pdf-lib returns Uint8Array; wrap in a Blob-compatible copy
        outputBlob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'application/pdf' });
        outputName = options.outputFilename || `${baseName}.pdf`;
        break;
      }

      default:
        throw new Error(`Unsupported tool "${toolId}" in office operation.`);
    }

    onProgress?.(100, 'Conversion complete!');
    return { blob: outputBlob, outputName };
  }
};
