import guide from '../data/tool-guidance.json';
import { SITE_CONFIG } from '../config/site';
import { useParams, Link } from 'react-router-dom';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { FAQ } from '../components/ui/FAQ';
import type { FAQItem } from '../components/ui/FAQ';
import ToolSEO from '../components/tool/ToolSEO';
import ToolEngine from '../components/tool/ToolEngine';
import { findToolBySlug } from '../toolRegistry';
import categoryHubs from '../data/category_hubs.json';
import { Sparkles } from 'lucide-react';

export default function ToolDetail() {
  const { categorySlug, toolSlug } = useParams<{ categorySlug: string; toolSlug: string }>();

  // Find tool by slug
  const slug = `/${categorySlug}/${toolSlug}`;
  const tool = findToolBySlug(slug);

  if (!tool) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center animate-fade-in">
        <ToolSEO title="Tool Not Found" description="This tool does not exist." noindex />
        <h1 className="text-3xl font-black text-slate-800 mb-4">Tool Not Found</h1>
        <p className="text-slate-500 mb-6">The tool you are looking for does not exist or has been relocated.</p>
        <Link to="/tools" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-smooth">
          Browse Directory
        </Link>
      </div>
    );
  }

  // Get category titles using categorySlug
  const catHub = (categoryHubs as Record<string, any>)[tool.categorySlug];
  const categoryName = catHub ? catHub.title : tool.categorySlug.replace('-tools', ' Tools');

  const breadcrumbs = [
    { name: categoryName, url: `/${tool.categorySlug}` },
    { name: tool.name }
  ];

  const detail = (guide as Record<string, {description:string;steps:string[];limitations:string}>)[tool.id];
  const toolFaqs: FAQItem[] = [
    {q: `What does ${tool.name} do?`, a: detail?.description || tool.description},
    {q: 'How do I use this tool?', a: detail?.steps.join('. ') || 'Follow the on-screen instructions.'},
    {q: 'What are the limitations?', a: detail?.limitations || 'Check the input format and output.'}
  ];
  const seoTitle = tool.seo.title;
  const seoDesc = detail?.description || tool.description;

  // Schema.org definition
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": tool.name,
    "description": tool.description,
    "url": `https://tooltari.in${tool.slug}`,
    "applicationCategory": "ProductivityApplication",
    "operatingSystem": "Windows, macOS, Linux, iOS, Android",
    "browserRequirements": "Requires HTML5, WebAssembly, and JavaScript enabled modern browser",
    "publisher": {
      "@type": "Organization",
      "name": "ToolTari",
      "url": "https://tooltari.in",
      "logo": "https://blogger.googleusercontent.com/img/a/AVvXsEjY2rjUWolqqXCrlJIvA8jXQqcUBMVsqEQq9CziuNUqzhW3Asha4BTbHljQobuky8iF9DmcKIdydU5HaxXso3sUI5HrxtlHUPTvp_VBFAoxwzOp8ka_H0Uqfdj2Ns_OSSqmww7c8mV_EuvIRxCy0udJTufLUj0phIkLXnrys4NCSPA7YBrZJa_LGH8A"
    }
  };

  // FAQPage schema for AEO (answer engines) + rich results
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": toolFaqs.slice(0, 10).map((f) => ({
      "@type": "Question",
      "name": f.q,
      "acceptedAnswer": { "@type": "Answer", "text": f.a }
    }))
  };

  return (
    <>
      <ToolSEO
        title={seoTitle}
        description={seoDesc}
        schema={tool.status === 'active' ? [schema, faqSchema] : undefined}
        noindex={tool.status !== 'active'}
        canonicalUrl={SITE_CONFIG.url + tool.slug}
        keywords={tool.seo?.keywords}
      />

      <div className="max-w-5xl mx-auto px-4 pb-16">
        
        {/* Navigation Breadcrumb */}
        <Breadcrumb items={breadcrumbs} />

        {/* Hero Banner header */}
        <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl p-6 md:p-8 flex flex-col items-start gap-3 shadow-md mb-8">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 rounded-full text-[10px] font-bold uppercase tracking-wider select-none">
            <Sparkles className="h-3 w-3" /> ToolTari utility
          </div>
          <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <i className={`fas ${tool.icon} text-indigo-400 text-2xl md:text-3xl shrink-0`}></i>
            {tool.name}
          </h1>
          <p className="text-slate-400 text-xs md:text-sm leading-relaxed max-w-2xl">
            {tool.description}
          </p>
        </div>

        {/* Dynamic Tool Processing Panel */}
        <section className="mb-12">
          {tool.status === 'active'
            ? <ToolEngine key={tool.id} toolId={tool.id} />
            : <div role="status" className="p-8 border rounded-xl"><h2 className="font-bold">Currently unavailable</h2><p>{detail?.limitations}</p></div>}
        </section>

        {detail && <section className="mb-10 p-5 md:p-8 border rounded-xl bg-bg-surface">
          <h2 className="text-xl font-bold mb-3">How to use {tool.name}</h2>
          <ol className="list-decimal pl-6 space-y-2">{detail.steps.map(step => <li key={step}>{step}</li>)}</ol>
          <p className="mt-4 text-sm text-text-secondary">{detail.limitations}</p>
        </section>}
        {/* Tool FAQs Accordion Section */}
        <section className="border-t border-slate-200 pt-12">
          <FAQ faqs={toolFaqs} title={`Frequently Asked Questions: ${tool.name}`} />
        </section>

      </div>
    </>
  );
}
export { ToolDetail };
