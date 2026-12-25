import { Link } from 'react-router-dom';
import ToolSEO from '../components/tool/ToolSEO';
import { ShieldAlert, Terminal, EyeOff, AlertOctagon, HelpCircle, Activity } from 'lucide-react';

interface StaticPagesProps {
  slug: 'privacy-policy' | 'terms' | 'cookie-policy' | 'disclaimer' | 'security' | 'status' | '404';
}

export default function StaticPages({ slug }: StaticPagesProps) {
  const contents = {
    'privacy-policy': {
      title: "Privacy Policy",
      seoTitle: "Privacy Policy",
      desc: "Learn how ToolTari processes files, browser history, and external service requests.",
      icon: <EyeOff className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>ToolTari's document, image and text tools process files in your browser. Some tools download processing libraries. Public media link tools contact external providers using the entered link or identifier.</p><h3>Browser history</h3><p>Tool activity, including selected filenames and file sizes, may be stored in this browser and cleared from History. Avoid shared devices for confidential content.</p><h3>Hosting and advertising</h3><p>Hosting and Google AdSense can receive ordinary page and network information and may use cookies. Do not enter private information in public media links. Contact support for privacy questions.</p>
      `
    },
    'terms': {
      title: "Terms of Service",
      seoTitle: "Terms of Service & Usage Licensing Agreement",
      desc: "Terms of Service guidelines for ToolTari. Review our 100% free usage parameters and local client resource limits.",
      icon: <Terminal className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>Welcome to ToolTari. Please review our basic service parameters outlining usage rights and resource policies:</p>
        
        <h3>1. Open Access & Free Licensing</h3>
        <p>All utility engines, blog articles, category guides, and calculators hosted on ToolTari are 100% free for individual, educational, commercial, and enterprise workflows. There are no hidden subscription tiers, payment walls, registration requirements, or usage caps.</p>
        
        <h3>2. Client-Side Resource Limits</h3>
        <p>Because ToolTari executes compilation and conversion algorithms on the user's host threads, the performance, speed, and success of heavy processes (such as compiling 100MB PDF files or resizing batches of images) are directly constrained by the client computer's hardware specifications and browser heap memory limits. ToolTari is not liable for browser tab crashes or memory errors resulting from host hardware limits.</p>
        
        <h3>3. Acceptable Use Policy</h3>
        <p>Users may not attempt to reverse engineer, abuse, or script denial-of-service commands against our core UI interfaces. ToolTari reserves the right to employ rate-limiting on site requests to preserve server status for other users.</p>
      `
    },
    'cookie-policy': {
      title: "Cookie Policy",
      seoTitle: "Cookie Policy & Local Storage Options",
      desc: "Detailed breakdown of cookies and local storage tokens configured on ToolTari.",
      icon: <HelpCircle className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>ToolTari limits cookie configurations to essential session parameters to optimize layout and styling settings:</p>
        
        <h3>1. Essential Local Storage Tokens</h3>
        <p>To provide a smooth user experience, we use browser LocalStorage to persist preferences, such as selected layout options, light/dark styling settings, and code editor themes. These parameters remain strictly local to your browser and are never transmitted to our servers.</p>
        
        <h3>2. Analytical & Advertising Cookies</h3>
        <p>To sustain platform operations, we serve minimal advertising scripts (Google AdSense) and may receive ordinary hosting metrics. These services may set cookies to deliver tailored advertisements or evaluate general platform performance. You can block or remove these cookies using your browser's privacy configurations without any loss of tool functionality.</p>
      `
    },
    'disclaimer': {
      title: "Disclaimer Statement",
      seoTitle: "General Disclaimer & Liability Exclusions",
      desc: "Read our general disclaimer guidelines. ToolTari processing is provided as-is with no warranty.",
      icon: <AlertOctagon className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>Please read this general disclaimer outlining operations, warranties, and liability boundaries:</p>
        
        <h3>1. As-Is Operational Policy</h3>
        <p>The PDF, image, developer, and text utilities hosted on ToolTari are provided "as-is" and "as-available" without any express or implied warranty of perfect conversion, formatting preservation, or system uptime. While we build our engines using robust libraries, document parsing is highly complex, and layout anomalies may occasionally occur.</p>
        
        <h3>2. Liability Exclusions</h3>
        <p>ToolTari assumes no liability or responsibility for any direct or indirect data loss, file corruption, visual format shifts, or project delays arising from your use of this website. Users are highly encouraged to maintain backups of all original documents before executing local browser conversions.</p>
      `
    },
    'security': {
      title: "Security Framework & Verification Guide",
      seoTitle: "Technical Security Architecture & Client-Side Sandboxing",
      desc: "Read our detailed browser-native security framework. Review processing boundaries and practical security guidance.",
      icon: <ShieldAlert className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>Local document processing reduces unnecessary file transfers but does not guarantee complete security or legal compliance. Keep original files and verify converted results.</p><h3>Verify local processing</h3><p>Use your browser's Network panel with a non-sensitive sample to distinguish library downloads from file transfers. Public media links require network requests. Report unexpected activity to support.</p>
      `
    },
    'status': {
      title: "System Status Directory",
      seoTitle: "System Status & Tool Availability Indicators",
      desc: "Understand tool availability and browser requirements.",
      icon: <Activity className="h-10 w-10 text-indigo-500" />,
      html: `
        <p>ToolTari uses browser engines and external services for certain features. This page is a guide, not a live uptime monitor. Browser compatibility, device memory and service availability can affect results.</p><p>See the tool directory for available features and notices for limited tools.</p>
      `
    },
    '404': {
      title: "Page Not Found",
      seoTitle: "404 Page Not Found",
      desc: "The URL path you entered does not exist on ToolTari. Search our tools directory to find your page.",
      icon: <ShieldAlert className="h-10 w-10 text-red-500 animate-bounce" />,
      html: `
        <p>We apologize, but the URL path you entered does not exist or has been restructured in our react refactor.</p>
        <p>Please browse our category directory or search for tools on our homepage catalog.</p>
      `
    }
  };

  const page = contents[slug];

  return (
    <>
      <ToolSEO title={page.seoTitle} description={page.desc} noindex={slug === '404'} />

      <div className="max-w-4xl mx-auto px-4 py-12 flex flex-col gap-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-10 shadow-sm flex flex-col gap-6">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
            <div className="p-3 bg-indigo-50/50 rounded-2xl">{page.icon}</div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">{page.title}</h1>
          </div>

          <div
            className="prose prose-indigo max-w-none text-sm text-slate-600 leading-relaxed space-y-4"
            dangerouslySetInnerHTML={{ __html: page.html }}
          />

          {slug === '404' && (
            <div className="flex items-center gap-4 mt-6">
              <Link to="/" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm transition-smooth shadow-md">
                Return to Home
              </Link>
              <Link to="/tools" className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 font-bold rounded-lg text-sm transition-smooth border border-slate-200 shadow-sm">
                Browse Tools Catalog
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
export { StaticPages };
