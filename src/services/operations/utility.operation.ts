import JSZip from 'jszip';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import type { DocumentOperation } from './operation.interface';
import type { ProcessContext, ProcessResult } from '../../lib/processingEngine';
import { pdfEngine } from '../pdfEngine';
import { imageEngine } from '../imageEngine';
import { utilityEngine } from '../utilityEngine';

export const utilityOperation: DocumentOperation = {
  id: 'utility',
  name: 'Utility & Image Modifiers Engine',

  validate(ctx: ProcessContext): void {
    const { toolId, files, options } = ctx;

    const fileRequiredTools = [
      'resize-image', 'crop-image', 'image-filter', 'blur-image', 
      'image-metadata', 'add-page-numbers', 'file-renamer', 'qr-scanner'
    ];

    if (fileRequiredTools.includes(toolId) && files.length === 0) {
      throw new Error('Please select a file to process.');
    }

    if (toolId === 'add-page-numbers' && !files[0].name.toLowerCase().endsWith('.pdf')) {
      throw new Error('File must be a valid PDF document.');
    }

    if (toolId === 'qr-generator' && !options.qrText && !options.inputVal) {
      throw new Error('Please enter text or a URL to generate a QR code.');
    }
  },

  async execute(ctx: ProcessContext): Promise<ProcessResult> {
    const { toolId, files, options, onProgress } = ctx;
    let outputBlob: Blob | undefined = undefined;
    let outputName = '';
    let data: any = null;

    switch (toolId) {
      case 'resize-image': {
        const width = parseInt(options.resizeWidth) || 800;
        const height = parseInt(options.resizeHeight) || 600;
        onProgress?.(40, 'Re-sampling canvas layout...');
        outputBlob = await imageEngine.resizeImage(files[0], width, height);
        outputName = options.outputFilename || 'resized_image.png';
        break;
      }

      case 'crop-image': {
        const x = options.cropX || 0;
        const y = options.cropY || 0;
        const w = options.cropWidth || 300;
        const h = options.cropHeight || 300;
        onProgress?.(40, 'Cropping bounding box...');
        outputBlob = await imageEngine.cropImage(files[0], x, y, w, h);
        outputName = options.outputFilename || 'cropped_image.png';
        break;
      }

      case 'image-filter': {
        const filter = options.filterName || 'grayscale';
        onProgress?.(40, `Applying color filter "${filter}"...`);
        outputBlob = await imageEngine.applyFilter(files[0], filter as any);
        outputName = options.outputFilename || 'filtered_image.png';
        break;
      }

      case 'blur-image':
        onProgress?.(40, 'Applying Gaussian blur...');
        outputBlob = await imageEngine.applyFilter(files[0], 'blur');
        outputName = options.outputFilename || 'blurred_image.png';
        break;

      case 'image-metadata':
        onProgress?.(50, 'Extracting image metadata...');
        data = await imageEngine.getMetadata(files[0]);
        break;

      case 'add-page-numbers':
        onProgress?.(55, 'Injecting page numbers...');
        outputBlob = await pdfEngine.addPageNumbers(files[0], options.position || 'bottom');
        outputName = options.outputFilename || 'numbered_document.pdf';
        break;

      case 'random-number': {
        const min = options.min !== undefined ? options.min : 1;
        const max = options.max !== undefined ? options.max : 100;
        const count = options.count !== undefined ? options.count : 1;
        const unique = options.unique !== undefined ? options.unique : false;

        onProgress?.(50, 'Computing random numbers...');
        const numbers: number[] = [];
        if (![min, max, count].every(Number.isSafeInteger) || min > max || count < 1 || count > 100 ||
            !Number.isSafeInteger(max - min + 1)) {
          throw new Error('Enter an ordered integer range and count from 1 to 100.');
        }
        const range = max - min + 1;
        if (unique && count > range) {
          throw new Error('Range is too small to generate requested count of unique numbers.');
        }

        while (numbers.length < count) {
          const num = Math.floor(Math.random() * range) + min;
          if (!unique || !numbers.includes(num)) {
            numbers.push(num);
          }
        }
        data = numbers;
        break;
      }

      case 'file-renamer': {
        const prefix = options.prefix || '';
        const suffix = options.suffix || '';
        const find = options.replaceFind || '';
        const replaceWith = options.replaceWith || '';
        const indexing = options.indexing !== undefined ? options.indexing : false;
        
        onProgress?.(50, 'Calculating new file names...');
        const names = utilityEngine.renameFiles(files, { prefix, suffix, replaceFind: find, replaceWith, indexing });
        const zip = new JSZip();
        const used = new Set<string>();
        for (const [index, file] of files.entries()) {
          let proposed = names[index].replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').trim();
          if (!proposed) proposed = `file_${index + 1}`;
          let name = proposed, count = 2;
          const ext = proposed.match(/(\.[^.]+)$/)?.[1] || '';
          const stem = ext ? proposed.slice(0, -ext.length) : proposed;
          while (used.has(name.toLowerCase())) name = `${stem}_${count++}${ext}`;
          used.add(name.toLowerCase());
          zip.file(name, await file.arrayBuffer());
        }
        outputBlob = await zip.generateAsync({type: 'blob'});
        outputName = 'renamed_files.zip';
        break;
      }

      case 'word-counter': {
        const inputVal = options.inputVal || '';
        onProgress?.(50, 'Counting text structures...');
        const trimmed = inputVal.trim();
        const words = trimmed === '' ? 0 : trimmed.split(/\s+/).length;
        const characters = inputVal.length;
        const sentences = trimmed === '' ? 0 : trimmed.split(/[.!?]+/).filter(Boolean).length;
        const paragraphs = trimmed === '' ? 0 : trimmed.split(/\n+/).filter(Boolean).length;
        const readingTime = Math.ceil(words / 200);
        data = { words, characters, sentences, paragraphs, readingTime };
        break;
      }

      case 'qr-generator': {
        const text = options.qrText || options.inputVal || 'ToolTari';
        onProgress?.(50, 'Encoding QR Code matrix...');
        const qrDataUrl = await QRCode.toDataURL(text, { width: 400, margin: 2 });
        // Convert data URL to Blob for download
        const res = await fetch(qrDataUrl);
        outputBlob = await res.blob();
        outputName = options.outputFilename || 'qrcode.png';
        data = qrDataUrl;
        break;
      }

      case 'qr-scanner': {
        onProgress?.(50, 'Scanning upload image for QR Code...');
        const img = await createImageBitmap(files[0]);
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const cctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!cctx) throw new Error('Canvas context unavailable');
        cctx.drawImage(img, 0, 0);
        const imageData = cctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (!code) throw new Error('No QR code found in this image. Try a clearer picture.');
        data = code.data;
        img.close();
        canvas.width = canvas.height = 0;
        break;
      }

      default:
        throw new Error(`Unsupported tool "${toolId}" in utility operation.`);
    }

    return {
      blob: outputBlob,
      outputName,
      data
    };
  }
};
