import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import Home from '../pages/Home';
const Tools = lazy(() => import('../pages/Tools'));
const Category = lazy(() => import('../pages/Category'));
const ToolDetail = lazy(() => import('../pages/ToolDetail'));
const Blog = lazy(() => import('../pages/Blog'));
const BlogPost = lazy(() => import('../pages/BlogPost'));
const About = lazy(() => import('../pages/About'));
const Contact = lazy(() => import('../pages/Contact'));
const StaticPages = lazy(() => import('../pages/StaticPages'));
const AuthorPage = lazy(() => import('../pages/AuthorPage'));
const Account = lazy(() => import('../pages/Account'));
const History = lazy(() => import('../pages/History'));

function App() {
  return (
    <Router>
      <MainLayout>
        <Suspense fallback={<p role="status" className="p-8 text-center">Loading page…</p>}>
        <Routes>
          {/* Main Hubs */}
          <Route path="/" element={<Home />} />
          <Route path="/tools.html" element={<Tools />} />
          <Route path="/tools" element={<Tools />} />
          <Route path="/account" element={<Account />} />
          <Route path="/admin" element={<Account />} />
          <Route path="/history" element={<History />} />
          <Route path="/history.html" element={<History />} />
          
          {/* Static Info Pages */}
          <Route path="/about" element={<About />} />
          <Route path="/about.html" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/contact.html" element={<Contact />} />
          
          {/* Blog Clustering */}
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/" element={<Blog />} />
          <Route path="/blog/:postId" element={<BlogPost />} />
          
          {/* Authors */}
          <Route path="/authors/:authorId" element={<AuthorPage />} />
          
          {/* Legal / Institutional Static Pages */}
          <Route path="/privacy-policy" element={<StaticPages slug="privacy-policy" />} />
          <Route path="/privacy-policy.html" element={<StaticPages slug="privacy-policy" />} />
          <Route path="/terms" element={<StaticPages slug="terms" />} />
          <Route path="/terms.html" element={<StaticPages slug="terms" />} />
          <Route path="/cookie-policy" element={<StaticPages slug="cookie-policy" />} />
          <Route path="/cookie-policy.html" element={<StaticPages slug="cookie-policy" />} />
          <Route path="/disclaimer" element={<StaticPages slug="disclaimer" />} />
          <Route path="/disclaimer.html" element={<StaticPages slug="disclaimer" />} />
          <Route path="/security" element={<StaticPages slug="security" />} />
          <Route path="/security.html" element={<StaticPages slug="security" />} />
          <Route path="/status" element={<StaticPages slug="status" />} />
          <Route path="/status.html" element={<StaticPages slug="status" />} />
          
          {/* Dynamic Hierarchy: Category Hubs & Tool Detail Pages */}
          <Route path="/:categorySlug" element={<Category />} />
          <Route path="/:categorySlug/:toolSlug" element={<ToolDetail />} />
          
          {/* 404 Catch-All */}
          <Route path="*" element={<StaticPages slug="404" />} />
        </Routes>
        </Suspense>
      </MainLayout>
    </Router>
  );
}

export default App;
