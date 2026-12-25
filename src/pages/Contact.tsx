import ToolSEO from '../components/tool/ToolSEO';
import { Mail, MessageSquare } from 'lucide-react';

export default function Contact() {
  return (
    <>
      <ToolSEO
        title="Contact Our Team"
        description="Get in touch with the ToolTari team for support questions, feature requests, partnership feedback, or security audits."
      />

      <div className="max-w-4xl mx-auto px-4 py-8 flex flex-col md:flex-row gap-10">
        
        {/* Contact Info Sidebar */}
        <div className="flex-1 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Contact Us</h1>
            <p className="text-sm text-slate-500">We'd love to hear from you. Get in touch with our team.</p>
          </div>

          <div className="flex flex-col gap-4 mt-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg"><Mail className="h-5 w-5" /></div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Email Address</span>
                <a href="mailto:support@tooltari.in" className="text-sm font-semibold text-slate-700 hover:text-indigo-600 transition-smooth">
                  support@tooltari.in
                </a>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg"><MessageSquare className="h-5 w-5" /></div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Social Channels</span>
                <span className="text-sm text-slate-500">Instagram: @tooltari.in</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Form Container */}
        <div className="flex-[1.5] bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm">
          <h2 className="font-bold text-slate-800 text-lg mb-3">Email ToolTari</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Send your question using your email app. No message is sent by this website.
            Please avoid attaching confidential documents.
          </p>
          <a href="mailto:support@tooltari.in"
             className="inline-flex items-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-lg font-bold">
            <Mail className="h-4 w-4" /> Open email app
          </a>
        </div>

      </div>
    </>
  );
}
export { Contact };
