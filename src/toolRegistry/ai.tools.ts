import type { ToolRegistryEntry } from '../types/tool';

export const aiTools: ToolRegistryEntry[] = [
  {
    id: 'chat-pdf',
    name: 'Search PDF Text',
    category: 'ai',
    categorySlug: 'ai-tools',
    slug: '/ai-tools/chat-pdf',
    description: 'Find matching passages in the first 30 pages of a text-based PDF locally. No remote AI.',
    icon: 'fa-robot',
    popularity: 5,
    status: 'active',
    seo: {
      title: 'Search PDF Text Online Free - ToolTari',
      description: 'Search text-based PDF files and view matching page excerpts without sending document text to an AI service.',
      keywords: ['search pdf text', 'find words in pdf', 'pdf text search']
    },
    schema: {
      type: 'WebApplication',
      applicationCategory: 'AiApplication',
      operatingSystem: 'Windows, macOS, Linux, iOS, Android',
      browserRequirements: 'Requires modern web browser with Internet access'
    },
    relatedTools: ['merge-pdf', 'pdf-to-word', 'compress-pdf']
  },
  {
    id: 'ai-writer',
    name: 'Writing Outline Builder',
    category: 'ai',
    categorySlug: 'ai-tools',
    slug: '/ai-tools/ai-writer',
    description: 'Create a simple structured outline from a topic or writing brief without remote AI.',
    icon: 'fa-pen-fancy',
    popularity: 4,
    status: 'active',
    seo: {
      title: 'Writing Outline Builder Online - ToolTari',
      description: 'Organize a writing brief into opening, key points, and closing with a local outline builder.',
      keywords: ['writing outline', 'outline builder', 'organize writing brief']
    },
    schema: {
      type: 'WebApplication',
      applicationCategory: 'AiApplication',
      operatingSystem: 'Windows, macOS, Linux, iOS, Android',
      browserRequirements: 'Requires modern web browser with Internet access'
    },
    relatedTools: ['text-converter', 'word-counter', 'chat-pdf']
  },
  {
    id: 'ocr-pdf',
    name: 'OCR PDF',
    category: 'ai',
    categorySlug: 'ai-tools',
    slug: '/ai-tools/ocr-pdf',
    description: 'Extract text from scanned PDF documents locally using browser OCR engines.',
    icon: 'fa-file-invoice',
    popularity: 5,
    status: 'active',
    seo: {
      title: 'Free PDF OCR Online - ToolTari',
      description: 'Run OCR on scanned PDF documents to extract editable text. 100% private in-browser conversions.',
      keywords: ['pdf ocr', 'ocr pdf online', 'extract text from pdf', 'scanned pdf to text']
    },
    schema: {
      type: 'WebApplication',
      applicationCategory: 'AiApplication',
      operatingSystem: 'Windows, macOS, Linux, iOS, Android',
      browserRequirements: 'Requires modern web browser with Internet access'
    },
    relatedTools: ['chat-pdf', 'compress-pdf', 'merge-pdf']
  },
  {
    id: 'ocr-image',
    name: 'Image to Text',
    category: 'ai',
    categorySlug: 'ai-tools',
    slug: '/ai-tools/ocr-image',
    description: 'Convert scanned images (JPG, PNG, WebP) to editable text files.',
    icon: 'fa-font',
    popularity: 5,
    status: 'active',
    seo: {
      title: 'Free Image to Text Converter Online - ToolTari',
      description: 'Convert PNG, JPG, or WebP images to editable text locally. Private client-side OCR tool.',
      keywords: ['image to text', 'convert image to text', 'jpg to text', 'online ocr free']
    },
    schema: {
      type: 'WebApplication',
      applicationCategory: 'AiApplication',
      operatingSystem: 'Windows, macOS, Linux, iOS, Android',
      browserRequirements: 'Requires modern web browser with Internet access'
    },
    relatedTools: ['ai-writer', 'compress-image', 'image-converter']
  }
];
