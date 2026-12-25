import { useParams, Link } from 'react-router-dom';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { FAQ } from '../components/ui/FAQ';
import type { FAQItem } from '../components/ui/FAQ';
import ToolCard from '../components/ui/ToolCard';
import ToolSEO from '../components/tool/ToolSEO';
import categoryHubs from '../data/category_hubs.json';
import { getToolsByCategory } from '../toolRegistry';
import { Shield, BookOpen, Layers, Award } from 'lucide-react';

interface CategoryHubData {
  title: string;
  description: string;
  intro_h2: string;
  introduction: string;
  beginner_guide_title: string;
  beginner_guide_text: string;
  advanced_guide_title: string;
  advanced_guide_text: string;
  faqs: FAQItem[];
}

export default function Category() {
  const { categorySlug } = useParams<{ categorySlug: string }>();

  // Resolve category data
  const slug = categorySlug || '';
  const hubData = (categoryHubs as Record<string, CategoryHubData>)[slug];

  if (!hubData) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <ToolSEO title="Category Not Found" description="This category does not exist." noindex />
        <h1 className="text-3xl font-black text-slate-800 mb-4">Category Not Found</h1>
        <p className="text-slate-500 mb-6">The category you are looking for does not exist or has been restructured.</p>
        <Link to="/" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-smooth">
          Return to Home
        </Link>
      </div>
    );
  }

  // Filter tools belonging to this category from registry
  const categoryTools = getToolsByCategory(slug).filter(t => t.status === 'active');
  const comingSoonTools = getToolsByCategory(slug).filter(t => t.status === 'coming-soon');

  const generatedFaqs: FAQItem[] = [
    { q: "Do I need an account?", a: "Many local tools do not require an account. Account-based usage limits may apply to server tools." },
    { q: "Are files processed on my device?", a: "Most file operations run in the browser. Public media tools contact external services. See each tool for details." },
    { q: "What if a file is too large?", a: "Tools have size and memory limits. Try a smaller file and keep your original copy." }
  ];
  // Schema.org configurations
  const breadcrumbItems = [{ name: hubData.title }];
  
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "name": `${hubData.title} | ToolTari`,
      "description": hubData.description,
      "url": `https://tooltari.in/${slug}`
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "numberOfItems": categoryTools.length,
      "itemListElement": categoryTools.map((t, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "url": `https://tooltari.in${t.slug}`
      }))
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": generatedFaqs.slice(0, 15).map(item => ({
        "@type": "Question",
        "name": item.q,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": item.a
        }
      }))
    }
  ];

  return (
    <>
      <ToolSEO
        title={`${hubData.title} Online Free`}
        description={hubData.description}
        schema={schema}
      />

      <div className="max-w-7xl mx-auto px-4 pb-16">
        
        {/* Navigation Breadcrumbs */}
        <Breadcrumb items={breadcrumbItems} />

        {/* Hero Section */}
        <div className="bg-gradient-to-tr from-slate-900 to-indigo-950 text-white rounded-2xl p-8 md:p-12 mb-8 shadow-md">
          <div className="flex flex-col items-start gap-4 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded-full text-xs font-bold uppercase tracking-wider select-none">
              <Award className="h-3.5 w-3.5" /> Tool directory
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight">{hubData.title} Hub</h1>
            <p className="text-slate-300 text-sm md:text-base leading-relaxed">
              {hubData.description}
            </p>
            <div className="flex items-center gap-2 mt-2 py-1.5 px-3 bg-white/10 rounded-lg text-xs font-semibold backdrop-blur-sm select-none">
              <Shield className="h-4 w-4 text-emerald-400" /> Clear tool instructions
            </div>
          </div>
        </div>

        {/* Category Deeper Introduction */}
        <section className="mb-12">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-8 shadow-sm">
            <h2 className="text-xl md:text-2xl font-bold text-slate-800 mb-4">{hubData.intro_h2}</h2>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {hubData.introduction}
            </p>
          </div>
        </section>

        {/* Active Tools Directory */}
        <section className="mb-16">
          <h2 className="text-2xl font-extrabold text-slate-800 mb-6">Select a Tool to Begin</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-4">
            {categoryTools.map(t => (
              <ToolCard
                key={t.id}
                slug={t.slug}
                name={t.name}
                description={t.description}
                icon={t.icon}
              />
            ))}
            {comingSoonTools.map(t => (
              <div key={t.id} className="border border-dashed border-slate-200 rounded-xl p-6 bg-slate-50/50 flex flex-col gap-3 relative overflow-hidden select-none">
                <span className="absolute top-3 right-3 text-[10px] bg-slate-200 text-slate-600 font-bold px-2 py-0.5 rounded-full">Coming Soon</span>
                <div className="p-3 bg-slate-100 text-slate-400 rounded-xl w-fit">
                  <i className={`fas ${t.icon} text-lg w-5 h-5 flex items-center justify-center`}></i>
                </div>
                <div>
                  <h4 className="font-bold text-slate-500 text-sm">{t.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{t.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* E-E-A-T Guides Cluster */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 text-indigo-600 font-bold">
              <BookOpen className="h-5 w-5" />
              <h3>{hubData.beginner_guide_title}</h3>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              {hubData.beginner_guide_text}
            </p>
          </div>
          
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-2 text-indigo-600 font-bold">
              <Layers className="h-5 w-5" />
              <h3>{hubData.advanced_guide_title}</h3>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              {hubData.advanced_guide_text}
            </p>
          </div>
        </section>

        {/* Category FAQ Accordion Section */}
        <section className="mb-12 border-t border-slate-200 pt-12">
          <FAQ faqs={generatedFaqs} title={`${hubData.title} Frequently Asked Questions`} />
          <div className="mt-4 text-xs text-slate-400 text-right">
            Displaying {generatedFaqs.length} helpful answers.
          </div>
        </section>

      </div>
    </>
  );
}
export { Category };
