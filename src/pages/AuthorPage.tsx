import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import blogData from '../data/blog.json';
import ToolSEO from '../components/tool/ToolSEO';
import { Breadcrumb } from '../components/ui/Breadcrumb';

interface BlogPostMeta {
  id: string;
  title: string;
  description: string;
  slug: string;
  category: string;
  readTime: string;
  author?: string;
}

const AUTHOR_NAME = 'Rajput Devdhar Singh';

export default function AuthorPage() {
  const { authorId } = useParams<{ authorId: string }>();
  const isAuthor = authorId === 'rajput-devdhar-singh' || authorId === 'devdhar-rajput';
  if (!isAuthor) {
    return (
      <main className="max-w-7xl mx-auto px-4 py-16 text-center">
        <ToolSEO title="Page Not Found" description="This page does not exist." noindex />
        <h1 className="text-3xl font-bold text-slate-800 mb-4">Profile Not Found</h1>
        <p className="text-slate-600 mb-6">The author profile you are looking for does not exist.</p>
        <Link to="/" className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-lg">Return to Home</Link>
      </main>
    );
  }

  const articles = (blogData as BlogPostMeta[]).filter(post =>
    post.author === AUTHOR_NAME || post.author === 'Devdhar Rajput'
  );
  const description = 'ToolTari founder and author, sharing practical guides to online productivity tools.';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: AUTHOR_NAME,
    jobTitle: 'Founder and Author',
    worksFor: { '@type': 'Organization', name: 'ToolTari', url: 'https://www.tooltari.in/' },
    url: 'https://www.tooltari.in/authors/rajput-devdhar-singh',
    description,
  };

  return (
    <>
      <ToolSEO title={`${AUTHOR_NAME} - ToolTari Author`} description={description} schema={schema} />
      <div className="max-w-6xl mx-auto px-4 pb-16">
        <Breadcrumb items={[{ name: 'Authors', url: '/blog' }, { name: AUTHOR_NAME }]} />
        <Link to="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 mb-6">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Knowledge Hub
        </Link>
        <section className="bg-white border border-slate-200 rounded-2xl p-6 md:p-9 shadow-sm mb-8">
          <p className="text-xs font-bold uppercase tracking-wide text-indigo-600 mb-2">ToolTari author</p>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">{AUTHOR_NAME}</h1>
          <p className="text-slate-600 max-w-2xl leading-relaxed">{description}</p>
        </section>
        <section aria-labelledby="author-articles">
          <h2 id="author-articles" className="text-xl font-bold text-slate-800 flex items-center gap-2 mb-4">
            <FileText className="h-5 w-5 text-indigo-600" aria-hidden="true" /> Articles
          </h2>
          {articles.length === 0 ? <p className="text-slate-600">No articles are available yet.</p> : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {articles.map(post => (
                <Link key={post.id} to={post.slug} className="bg-white border border-slate-200 hover:border-indigo-400 rounded-xl p-5 flex flex-col gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
                  <span className="text-xs font-semibold text-indigo-700">{post.category}</span>
                  <h3 className="font-bold text-slate-900">{post.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{post.description}</p>
                  <span className="mt-auto text-xs font-semibold text-indigo-700">Read guide · {post.readTime}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
