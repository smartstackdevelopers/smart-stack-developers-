import { lazy, Suspense, useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import SiteExtras from './components/SiteExtras';
import Consent from './components/Consent';
import { captureVisit } from './data/visit';

// inner pages load on demand, so the home page downloads only its own code
const About = lazy(() => import('./pages/About'));
const HowWeWork = lazy(() => import('./pages/HowWeWork'));
const WhatWeDo = lazy(() => import('./pages/WhatWeDo'));
const SuccessStories = lazy(() => import('./pages/SuccessStories'));
const Insights = lazy(() => import('./pages/Insights'));
const Careers = lazy(() => import('./pages/Careers'));
const Contact = lazy(() => import('./pages/Contact'));
const ServicePage = lazy(() => import('./pages/ServicePage'));
const StoryPage = lazy(() => import('./pages/StoryPage'));
const ArticlePage = lazy(() => import('./pages/ArticlePage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const JobPage = lazy(() => import('./pages/JobPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const BookPage = lazy(() => import('./pages/BookPage'));
const CostCalculator = lazy(() => import('./pages/CostCalculator'));
const Events = lazy(() => import('./pages/Events'));
const EventPage = lazy(() => import('./pages/Events').then((m) => ({ default: m.EventPage })));
const LocationPage = lazy(() => import('./pages/LocationPage'));
const Partners = lazy(() => import('./pages/Partners'));
const AdminApp = lazy(() => import('./admin/AdminApp'));
const PartnerApp = lazy(() => import('./partner/PartnerApp'));

// warm the other pages once the browser is idle, so later clicks feel instant
const warm = () => {
  import('./pages/About'); import('./pages/HowWeWork'); import('./pages/WhatWeDo'); import('./pages/SuccessStories');
  import('./pages/Insights'); import('./pages/Careers'); import('./pages/Contact'); import('./pages/ServicePage');
  import('./pages/StoryPage'); import('./pages/ArticlePage'); import('./pages/BookPage'); import('./pages/CostCalculator');
};
// where the visit came from, read once before the address bar changes (kept in memory only)
if (typeof window !== 'undefined') captureVisit();

/* On page change: update the head for search engines and sharing, then scroll
   to the top, or to #anchor when present */
let firstHit = true;
function ScrollManager() {
  const { pathname, hash, search } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    // the pre-rendered HTML already carries the right head for the first page
    // (in `npm run dev` there is no pre-rendered head, so fill it in on the first page too)
    // (loaded on demand: the page texts it reads stay out of the first download)
    if (!first.current || !document.querySelector('meta[name="description"]')) import('./seo').then((m) => m.applySeo(m.seoFor(pathname)));
    first.current = false;
    // count the visit: no cookies, nothing stored in the browser, skipped with Do Not Track / GPC
    if (import.meta.env.PROD && navigator.doNotTrack !== '1' && !navigator.globalPrivacyControl) {
      // the referrer belongs to the first page of the visit only
      const ref = firstHit && document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '';
      firstHit = false;
      fetch('/api/v1/public/hit', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: pathname, ref }) }).catch(() => {});
    }
  }, [pathname]);
  useEffect(() => {
    if (hash) {
      // jump to the anchor, then again once images have shifted the layout
      const jump = () => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'instant', block: 'start' });
      const t1 = setTimeout(jump, 60);
      const t2 = setTimeout(jump, 600);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    window.scrollTo(0, 0);
  }, [pathname, hash, search]);
  return null;
}

function Site() {
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 2000));
    idle(warm);
  }, []);

  return (
    <>
      <ScrollManager />
      <Header />
      <main>
        {/* navy placeholder matches the page heroes, so there is no white flash while a page loads */}
        <Suspense fallback={<div className="min-h-svh bg-navy" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/how-we-work" element={<HowWeWork />} />
          <Route path="/what-we-do" element={<WhatWeDo />} />
          <Route path="/services/:id" element={<ServicePage />} />
          <Route path="/success-stories" element={<SuccessStories />} />
          <Route path="/success-stories/:slug" element={<StoryPage />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/insights/:slug" element={<ArticlePage />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/careers/:slug" element={<JobPage />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/book" element={<BookPage />} />
          <Route path="/cost-calculator" element={<CostCalculator />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:slug" element={<EventPage />} />
          <Route path="/locations/:slug" element={<LocationPage />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/cookies" element={<LegalPage kind="cookies" />} />
          <Route path="/security" element={<LegalPage kind="security" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </main>
      <Footer />
      <SiteExtras />
      <Consent />
    </>
  );
}

/* The admin area has its own layout and code, downloaded only when /admin is opened */
export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={<div className="min-h-svh bg-navy" />}><AdminApp /></Suspense>} />
      {/* the marketers' own dashboard (commission-based partners), separate from staff admin */}
      <Route path="/partner/*" element={<Suspense fallback={<div className="min-h-svh bg-navy" />}><PartnerApp /></Suspense>} />
      <Route path="*" element={<Site />} />
    </Routes>
  );
}
