import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import pptxgen from 'pptxgenjs';

import { loadPdfJS } from '../documentEngine/pdfRenderer';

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
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) throw new Error('Invalid Word document: document.xml not found.');
  const xml = await docXmlFile.async('text');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const paras: string[] = [];
  const pNodes = doc.getElementsByTagName('w:p');
  for (let i = 0; i < pNodes.length; i++) {
    const tNodes = pNodes[i].getElementsByTagName('w:t');
    // Style runs can split a single word; concatenate without invented spaces.
    const runs: string[] = [];
    for (let j = 0; j < tNodes.length; j++) runs.push(tNodes[j].textContent || '');
    const text = runs.join('').replace(/\s+/g, ' ').trim();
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
        if (!pages.some(Boolean)) throw new Error('No selectable PDF text found; use OCR PDF first.');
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
        const pdfjsLib = await loadPdfJS();
        const loadingTask = pdfjsLib.getDocument({data: await file.arrayBuffer()});
        const pdf = await loadingTask.promise;
        const pptx = new pptxgen();
        pptx.layout = 'LAYOUT_WIDE';
        try {
          for (let i = 1; i <= pdf.numPages; i++) {
            onProgress?.(10 + Math.floor(i / pdf.numPages * 75), `Rendering page ${i}...`);
            const page = await pdf.getPage(i);
            const original = page.getViewport({scale: 1});
            const scale = Math.min(2, 1600 / Math.max(original.width, original.height));
            const viewport = page.getViewport({scale});
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const canvasContext = canvas.getContext('2d');
            if (!canvasContext) throw new Error('Canvas unavailable.');
            try {
              await page.render({canvas, canvasContext, viewport, background: '#fff'}).promise;
              const slideW = 13.3333, slideH = 7.5;
              const ratio = Math.min(slideW / viewport.width, slideH / viewport.height);
              const w = viewport.width * ratio, h = viewport.height * ratio;
              pptx.addSlide().addImage({data: canvas.toDataURL('image/jpeg', .92),
                x: (slideW-w)/2, y: (slideH-h)/2, w, h});
            } finally {
              canvas.width = canvas.height = 0;
            }
          }
          outputBlob = await pptx.write({outputType: 'blob'}) as Blob;
          outputName = options.outputFilename || `${baseName}.pptx`;
        } finally { await loadingTask.destroy(); }
        break;
      }

      case 'word-to-pdf': {
        onProgress?.(20, 'Reading Word document...');
        const paras = await extractDocxParagraphs(file);
        onProgress?.(50, 'Rendering PDF pages...');
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        try {
          for (const paragraph of paras) font.encodeText(paragraph);
        } catch {
          throw new Error('Basic DOCX conversion supports Latin text only. Use Word or LibreOffice Export as PDF for Hindi, Gujarati or complex layout.');
        }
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
