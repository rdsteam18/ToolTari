import SmartUpload from '../components/tool/SmartUpload';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Bolt, Search, ArrowRight } from 'lucide-react';
import { getAllTools, getToolsByCategory } from '../toolRegistry';
import ToolCard from '../components/ui/ToolCard';
import ToolSEO from '../components/tool/ToolSEO';

const CATEGORIES = [
  { slug: 'pdf-tools', name: 'PDF Tools', icon: 'fa-file-pdf' },
  { slug: 'image-tools', name: 'Image Tools', icon: 'fa-image' },
  { slug: 'video-tools', name: 'Video Tools', icon: 'fa-video' },
  { slug: 'audio-tools', name: 'Audio Tools', icon: 'fa-music' },
  { slug: 'ai-tools', name: 'AI Tools', icon: 'fa-robot' },
  { slug: 'developer-tools', name: 'Developer Tools', icon: 'fa-code' },
  { slug: 'text-tools', name: 'Text Tools', icon: 'fa-underline' },
  { slug: 'qr-tools', name: 'QR Tools', icon: 'fa-qrcode' },
  { slug: 'archive-tools', name: 'Archive Tools', icon: 'fa-file-archive' },
];

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setSearchResults([]);
      return;
    }
    const q = searchQuery.toLowerCase();
    const filtered = getAllTools().filter(
      t => t.status === 'active' && (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.seo?.keywords || []).some((k: string) => k.toLowerCase().includes(q))
      )
    );
    setSearchResults(filtered);
  }, [searchQuery]);

  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "ToolTari",
      "url": "https://tooltari.in",
      "potentialAction": {
        "@type": "SearchAction",
        "target": "https://tooltari.in/tools?search={search_term_string}",
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": "ToolTari",
      "url": "https://tooltari.in",
      "logo": "https://tooltari.in/favicon.svg",
      "description": "ToolTari is a free online productivity platform offering PDF tools, AI tools, image tools, video tools, audio tools, developer utilities and text tools. Many file tools run in your browser. Usage limits may apply.",
      "sameAs": [
        "https://www.instagram.com/tooltari.in/"
      ]
    }
  ];

  return (
    <>
      <ToolSEO
        title="Free PDF, Image, Video & AI Tools Online | ToolTari"
        description="Every tool you need to work with PDFs, images, videos and more — in one place. Merge PDF, compress images, convert files, edit audio & use AI tools. Free tools available with clear usage limits."
        schema={schema}
      />

      {/* iLovePDF-style centered hero */}
      <section className="pt-12 pb-8 md:pt-20 md:pb-12 px-4 text-center max-w-4xl mx-auto">
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-text-primary leading-tight">
          Every tool you need to work with PDFs, images & more — in one place
        </h1>
        <p className="mt-4 text-sm md:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
          Merge PDFs, compress images, trim videos, convert files and use AI tools.
          Get started with <span className="font-bold text-text-primary">free tools</span>.
          Most file tools process data on your device.
        </p>

        {/* Prominent search */}
        <div className="mt-8 max-w-2xl mx-auto relative">
          <div className="relative">
            <input
              type="text"
              aria-label="Search tools"
              placeholder="Search tools… (e.g. merge pdf, image to pdf, qr generator)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 md:py-4 bg-bg-surface border-2 border-border-base focus:border-primary rounded-2xl shadow-sm text-base text-text-primary transition-smooth focus:ring-4 focus:ring-primary/10 outline-none placeholder:text-text-muted"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-text-muted" />
          </div>
          {searchResults.length > 0 && (
            <div className="absolute top-full mt-2 left-0 right-0 bg-bg-surface border border-border-base rounded-2xl shadow-large max-h-80 overflow-y-auto p-3 flex flex-col gap-1 z-40 text-left">
              <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-2">Results ({searchResults.length})</span>
              {searchResults.slice(0, 8).map(t => (
                <Link key={t.id} to={t.slug} className="flex items-center gap-3 p-2.5 hover:bg-bg-base rounded-xl transition-smooth">
                  <div className="h-8 w-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center text-sm shrink-0">
                    <i className={`fas ${t.icon}`}></i>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold text-text-primary truncate">{t.name}</span>
                    <span className="text-xs text-text-muted truncate">{t.description}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-text-muted ml-auto shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-text-secondary">
          <span className="flex items-center gap-1.5"><Shield className="h-4 w-4 text-success" /> Local file processing</span>
          <span className="flex items-center gap-1.5"><Bolt className="h-4 w-4 text-success" /> Easy to use</span>
          <span className="flex items-center gap-1.5"><Shield className="h-4 w-4 text-success" /> Free options</span>
        </div>
      </section>

      <SmartUpload />
      {/* All tools grouped by category — iLovePDF style */}
      <main className="max-w-7xl mx-auto px-4 pb-16 flex flex-col gap-12">
        {CATEGORIES.map(cat => {
          const tools = getToolsByCategory(cat.slug).filter(t => t.status === 'active');
          if (tools.length === 0) return null;
          return (
            <section key={cat.slug} aria-label={cat.name}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg md:text-xl font-extrabold text-text-primary flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm">
                    <i className={`fas ${cat.icon}`}></i>
                  </span>
                  {cat.name}
                </h2>
                <Link to={`/${cat.slug}`} className="text-xs md:text-sm font-semibold text-primary hover:underline flex items-center gap-1">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {/* Mobile: 3-4 per row. Desktop: 6 per row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                {tools.map(tool => (
                  <ToolCard
                    key={tool.id}
                    slug={tool.slug}
                    name={tool.name}
                    description={tool.description}
                    icon={tool.icon}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </main>

      {/* Trust strip */}
      <section className="border-t border-border-base/60 bg-bg-base/50 py-12">
        <div className="max-w-5xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div className="flex flex-col items-center gap-2">
            <Shield className="h-8 w-8 text-primary" />
            <h3 className="font-bold text-text-primary">Private by design</h3>
            <p className="text-xs text-text-secondary leading-relaxed">File tools process documents locally; public media tools contact their providers.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Bolt className="h-8 w-8 text-primary" />
            <h3 className="font-bold text-text-primary">Free to use</h3>
            <p className="text-xs text-text-secondary leading-relaxed">Open a tool to check available functionality and usage limits.</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Search className="h-8 w-8 text-primary" />
            <h3 className="font-bold text-text-primary">Works everywhere</h3>
            <p className="text-xs text-text-secondary leading-relaxed">Runs on any device — phone, tablet or desktop — right in your browser.</p>
          </div>
        </div>
      </section>
    </>
  );
}
