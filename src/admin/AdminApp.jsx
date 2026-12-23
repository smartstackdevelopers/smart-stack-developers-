/* The admin area at /admin: sign-in, the side menu, and every admin screen. */
import { createContext, lazy, Suspense, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { get, post, setSignedOutHandler } from './api';
import { can } from './roles';
import { Avatar, Button, ConfirmProvider, Input, Spinner, ToastProvider } from './ui';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Enquiries = lazy(() => import('./pages/Enquiries'));
const Campaigns = lazy(() => import('./pages/Campaigns'));
const CampaignEdit = lazy(() => import('./pages/CampaignEdit'));
const Contacts = lazy(() => import('./pages/Contacts'));
const Templates = lazy(() => import('./pages/Templates'));
const Jobs = lazy(() => import('./pages/Jobs'));
const JobEdit = lazy(() => import('./pages/JobEdit'));
const Applications = lazy(() => import('./pages/Applications'));
const Posts = lazy(() => import('./pages/Posts'));
const PostEdit = lazy(() => import('./pages/PostEdit'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectEdit = lazy(() => import('./pages/ProjectEdit'));
const Media = lazy(() => import('./pages/Media'));
const Users = lazy(() => import('./pages/Users'));
const Audit = lazy(() => import('./pages/Audit'));
const Settings = lazy(() => import('./pages/Settings'));
const Profile = lazy(() => import('./pages/Profile'));
const Pipeline = lazy(() => import('./pages/Pipeline'));
const Bookings = lazy(() => import('./pages/Bookings'));
const Clients = lazy(() => import('./pages/Clients'));
const ClientDetail = lazy(() => import('./pages/Clients').then((m) => ({ default: m.ClientDetail })));
const Quotes = lazy(() => import('./pages/Billing').then((m) => ({ default: m.QuotesPage })));
const QuoteEdit = lazy(() => import('./pages/Billing').then((m) => ({ default: m.QuoteEditPage })));
const Invoices = lazy(() => import('./pages/Billing').then((m) => ({ default: m.InvoicesPage })));
const InvoiceEdit = lazy(() => import('./pages/Billing').then((m) => ({ default: m.InvoiceEditPage })));
const Reviews = lazy(() => import('./pages/Reviews'));
const Analytics = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Analytics })));
const Seo = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Seo })));
const Interviews = lazy(() => import('./pages/Hiring').then((m) => ({ default: m.Interviews })));
const WhatsApp = lazy(() => import('./pages/WhatsApp'));
const growth = (name) => lazy(() => import('./pages/Growth').then((m) => ({ default: m[name] })));
const LandingPages = growth('LandingPages');
const LandingEdit = growth('LandingEdit');
const EventsList = growth('EventsList');
const EventEdit = growth('EventEdit');
const Estimates = growth('Estimates');
const suite = (name) => lazy(() => import('./pages/GrowthSuite').then((m) => ({ default: m[name] })));
const SocialPlanner = suite('SocialPlanner');
const CampaignLinks = suite('CampaignLinks');
const Reports = suite('Reports');
const mk = (name) => lazy(() => import('./pages/Marketers').then((m) => ({ default: m[name] })));
const mk2 = (name) => lazy(() => import('./pages/MarketersMore').then((m) => ({ default: m[name] })));
const MkOverview = mk('Overview');
const MkList = mk('MarketersList');
const MkLeads = mk('Leads');
const MkServices = mk('Services');
const MkProjects = mk('Projects');
const MkCommissions = mk('Commissions');
const MkPayouts = mk('Payouts');
const MkReports = mk2('Reports');
const MkResources = mk2('Resources');
const MkAutomation = mk2('Automation');
const MkTickets = mk2('Tickets');
const MkFraud = mk2('Fraud');
const MkSettings = mk2('ProgrammeSettings');

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const NAV = [
  ['Overview', [['dashboard', '/admin', 'chart', 'Dashboard']]],
  ['Sales', [['enquiries', '/admin/enquiries', 'msg', 'Enquiries'], ['enquiries', '/admin/pipeline', 'target', 'Pipeline'], ['enquiries', '/admin/bookings', 'clock', 'Bookings'], ['enquiries', '/admin/estimates', 'coin', 'Calculator estimates'],
    ['clients', '/admin/clients', 'award', 'Clients'], ['clients', '/admin/quotes', 'file', 'Quotations'], ['billing', '/admin/invoices', 'coin', 'Invoices']]],
  ['Marketing', [['marketing', '/admin/campaigns', 'mail', 'Email campaigns'], ['marketing', '/admin/contacts', 'users', 'Contacts'], ['marketing', '/admin/templates', 'file', 'Templates'], ['marketing', '/admin/whatsapp', 'msg', 'WhatsApp'], ['marketing', '/admin/social', 'li', 'Social posts'], ['marketing', '/admin/campaign-links', 'target', 'Campaign links'], ['marketing', '/admin/events', 'users', 'Events'],
    ['reviews', '/admin/reviews', 'star', 'Client reviews'], ['analytics', '/admin/analytics', 'chart', 'Website analytics'], ['analytics', '/admin/reports', 'layers', 'Growth reports'], ['seo', '/admin/seo', 'globe', 'SEO checker']]],
  ['Marketers', [['partners', '/admin/marketers', 'chart', 'Marketers dashboard'], ['partners', '/admin/marketers/applications', 'file', 'Applications'], ['partners', '/admin/marketers/all', 'users', 'All marketers'],
    ['partners', '/admin/marketers/leads', 'target', 'Marketer leads'], ['partners', '/admin/marketers/services', 'layers', 'Services & commission'], ['partner_finance', '/admin/marketers/projects', 'star', 'Projects'],
    ['partner_finance', '/admin/marketers/commissions', 'coin', 'Commissions'], ['partner_finance', '/admin/marketers/payouts', 'cart', 'Payouts'], ['partner_finance', '/admin/marketers/reports', 'chart', 'Performance reports'],
    ['partners', '/admin/marketers/resources', 'image', 'Marketing materials'], ['partners', '/admin/marketers/automation', 'clock', 'Follow-up automation'], ['partners', '/admin/marketers/tickets', 'msg', 'Support tickets'],
    ['partner_finance', '/admin/marketers/fraud', 'shield', 'Fraud & audit log'], ['partner_finance', '/admin/marketers/settings', 'lock', 'Programme settings']]],
  ['Hiring', [['jobs', '/admin/jobs', 'users', 'Job posts'], ['applications', '/admin/applications', 'file', 'Applications'], ['applications', '/admin/interviews', 'clock', 'Interviews']]],
  ['Content', [['posts', '/admin/posts', 'layers', 'Blog / Insights'], ['projects', '/admin/projects', 'star', 'Projects'], ['posts', '/admin/landing', 'pin', 'City pages'], ['media', '/admin/media', 'image', 'Media library']]],
  ['Administration', [['users', '/admin/users', 'user', 'Team & roles'], ['audit', '/admin/audit', 'clock', 'Activity log'], ['settings', '/admin/settings', 'shield', 'Settings']]],
];

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ticket, setTicket] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      if (ticket) { const r = await post('/auth/2fa', { ticket, code }); onDone(r.user); return; }
      const r = await post('/auth/login', { email, password });
      setPassword('');
      if (r.twoFactor) setTicket(r.ticket); else onDone(r.user);
    } catch (x) {
      setErr(x.message);
      if (ticket && x.status === 401 && /password/i.test(x.message)) { setTicket(''); setCode(''); }
    } finally { setBusy(false); }
  }
  if (ticket) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#05193b] p-4">
        <form onSubmit={submit} className="w-full max-w-[400px] rounded-2xl bg-white p-8 shadow-2xl" noValidate>
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaf3fd] text-accent"><Icon name="lock" className="h-5 w-5" /></span>
            <div><p className="text-[17px] font-bold text-[#0f1f36]">2-step verification</p><p className="text-[13px] text-[#66758a]">Enter the 6-digit code from your authenticator app</p></div>
          </div>
          <div className="grid gap-4">
            <Input label="Code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123 456" required autoFocus
              hint="Lost your phone? Type one of your recovery codes instead." />
            {err && <p role="alert" className="rounded-lg bg-[#fde9e7] px-3 py-2.5 text-[13px] font-medium text-[#b0352a]">{err}</p>}
            <Button type="submit" variant="primary" loading={busy} className="w-full" disabled={!code.trim()}>Verify and sign in</Button>
            <button type="button" className="text-[13px] font-semibold text-accent" onClick={() => { setTicket(''); setCode(''); setErr(''); }}>Back</button>
          </div>
        </form>
      </div>
    );
  }
  return (
    <div className="flex min-h-svh items-center justify-center bg-[#05193b] p-4">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-2xl bg-white p-8 shadow-2xl" noValidate>
        <div className="mb-6 flex items-center gap-3">
          <img src="/images/brand/logo-mark-160.png" alt="" className="h-10 w-10" width="40" height="40" />
          <div><p className="text-[17px] font-bold text-[#0f1f36]">Smart Stack Admin</p><p className="text-[13px] text-[#66758a]">Sign in to manage the website</p></div>
        </div>
        <div className="grid gap-4">
          <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {err && <p role="alert" className="rounded-lg bg-[#fde9e7] px-3 py-2.5 text-[13px] font-medium text-[#b0352a]">{err}</p>}
          <Button type="submit" variant="primary" loading={busy} className="w-full">Sign in</Button>
        </div>
        <p className="mt-6 text-center text-[12px] text-[#98a4b3]">Private area. Activity is recorded.</p>
      </form>
    </div>
  );
}

function Shell({ children }) {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const groups = NAV.map(([g, items]) => [g, items.filter(([k]) => can(user, k))]).filter(([, items]) => items.length);

  const side = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <Link to="/admin" className="flex items-center gap-3 px-5 py-5">
        <img src="/images/brand/logo-mark-160.png" alt="" className="h-8 w-8" width="32" height="32" />
        <span className="leading-tight"><span className="block text-[15px] font-bold text-white">Smart Stack</span><span className="block text-[11px] tracking-[1.5px] text-[#8fb3df] uppercase">Admin</span></span>
      </Link>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map(([g, items]) => (
          <div key={g} className="mt-4">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[1px] text-[#6f8cb3] uppercase">{g}</p>
            {items.map(([k, to, ic, label]) => (
              <NavLink key={to} to={to} end={to === '/admin' || to === '/admin/marketers'}className={({ isActive }) => `mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors ${isActive ? 'bg-accent text-white' : 'text-[#c9d6e8] hover:bg-white/8 hover:text-white'}`}>
                <Icon name={ic} className="h-[18px] w-[18px]" />{label}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
      <a href="/" target="_blank" rel="noopener" className="mx-3 mb-4 flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-[13px] font-medium text-[#c9d6e8] hover:bg-white/8 hover:text-white">
        <Icon name="ext" className="h-4 w-4" />View website
      </a>
    </nav>
  );

  return (
    <div className="min-h-svh bg-[#f4f6fa] font-sans text-[#1d2b3f]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-[#05193b] lg:block print:hidden">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] bg-[#05193b] shadow-2xl">{side}</aside>
        </div>
      )}
      <div className="lg:pl-[248px] print:pl-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#e3e8ef] bg-white/90 px-4 backdrop-blur sm:px-6 print:hidden">
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" className="h-5 w-5" /></Button>
          <span className="hidden text-[13px] text-[#66758a] lg:block">Smart Stack Developers · Admin</span>
          <div className="flex items-center gap-2">
            <Link to="/admin/profile" className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[#f1f4f8]">
              <Avatar name={user.name} />
              <span className="hidden leading-tight sm:block"><span className="block text-[13px] font-semibold">{user.name}</span><span className="block text-[11px] text-[#66758a]">{user.roleLabel}</span></span>
            </Link>
            <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
          </div>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:py-8">
          <Suspense fallback={<div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}

function Guard({ section, children }) {
  const { user } = useAuth();
  return can(user, section) ? children : <Navigate to="/admin" replace />;
}

export default function AdminApp() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const nav = useNavigate();

  useEffect(() => {
    document.title = 'Admin | Smart Stack Developers';
    let m = document.querySelector('meta[name="robots"]');
    if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m); }
    m.content = 'noindex, nofollow';
    setSignedOutHandler(() => setUser(null));
    // not signed in (or the API is unreachable, which the sign-in form then reports)
    get('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null));
  }, []);

  const signOut = async () => { await post('/auth/logout').catch(() => {}); setUser(null); nav('/admin'); };

  if (user === undefined) return <div className="flex min-h-svh items-center justify-center bg-[#05193b] text-white"><Spinner className="h-8 w-8" /></div>;
  if (!user) return <Login onDone={setUser} />;

  return (
    <AuthCtx.Provider value={{ user, setUser, signOut }}>
      <ToastProvider>
        <ConfirmProvider>
          <Shell>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="enquiries" element={<Guard section="enquiries"><Enquiries /></Guard>} />
              <Route path="pipeline" element={<Guard section="enquiries"><Pipeline /></Guard>} />
              <Route path="bookings" element={<Guard section="enquiries"><Bookings /></Guard>} />
              <Route path="estimates" element={<Guard section="enquiries"><Estimates /></Guard>} />
              <Route path="whatsapp" element={<Guard section="marketing"><WhatsApp /></Guard>} />
              <Route path="social" element={<Guard section="marketing"><SocialPlanner /></Guard>} />
            <Route path="campaign-links" element={<Guard section="marketing"><CampaignLinks /></Guard>} />
            <Route path="reports" element={<Guard section="analytics"><Reports /></Guard>} />
            <Route path="events" element={<Guard section="marketing"><EventsList /></Guard>} />
              <Route path="events/:id" element={<Guard section="marketing"><EventEdit /></Guard>} />
              <Route path="landing" element={<Guard section="posts"><LandingPages /></Guard>} />
              <Route path="landing/:id" element={<Guard section="posts"><LandingEdit /></Guard>} />
              <Route path="clients" element={<Guard section="clients"><Clients /></Guard>} />
              <Route path="clients/:id" element={<Guard section="clients"><ClientDetail /></Guard>} />
              <Route path="quotes" element={<Guard section="clients"><Quotes /></Guard>} />
              <Route path="quotes/:id" element={<Guard section="clients"><QuoteEdit /></Guard>} />
              <Route path="invoices" element={<Guard section="billing"><Invoices /></Guard>} />
              <Route path="invoices/:id" element={<Guard section="billing"><InvoiceEdit /></Guard>} />
              <Route path="reviews" element={<Guard section="reviews"><Reviews /></Guard>} />
              <Route path="analytics" element={<Guard section="analytics"><Analytics /></Guard>} />
              <Route path="seo" element={<Guard section="seo"><Seo /></Guard>} />
              <Route path="interviews" element={<Guard section="applications"><Interviews /></Guard>} />
              <Route path="campaigns" element={<Guard section="marketing"><Campaigns /></Guard>} />
              <Route path="campaigns/:id" element={<Guard section="marketing"><CampaignEdit /></Guard>} />
              <Route path="contacts" element={<Guard section="marketing"><Contacts /></Guard>} />
              <Route path="templates" element={<Guard section="marketing"><Templates /></Guard>} />
              <Route path="jobs" element={<Guard section="jobs"><Jobs /></Guard>} />
              <Route path="jobs/:id" element={<Guard section="jobs"><JobEdit /></Guard>} />
              <Route path="applications" element={<Guard section="applications"><Applications /></Guard>} />
              <Route path="posts" element={<Guard section="posts"><Posts /></Guard>} />
              <Route path="posts/:id" element={<Guard section="posts"><PostEdit /></Guard>} />
              <Route path="projects" element={<Guard section="projects"><Projects /></Guard>} />
              <Route path="projects/:id" element={<Guard section="projects"><ProjectEdit /></Guard>} />
              <Route path="media" element={<Guard section="media"><Media /></Guard>} />
              <Route path="users" element={<Guard section="users"><Users /></Guard>} />
              <Route path="audit" element={<Guard section="audit"><Audit /></Guard>} />
              <Route path="settings" element={<Guard section="settings"><Settings /></Guard>} />
              <Route path="marketers" element={<Guard section="partners"><MkOverview /></Guard>} />
              <Route path="marketers/applications" element={<Guard section="partners"><MkList mode="applications" /></Guard>} />
              <Route path="marketers/all" element={<Guard section="partners"><MkList mode="all" /></Guard>} />
              <Route path="marketers/leads" element={<Guard section="partners"><MkLeads /></Guard>} />
              <Route path="marketers/services" element={<Guard section="partners"><MkServices /></Guard>} />
              <Route path="marketers/projects" element={<Guard section="partner_finance"><MkProjects /></Guard>} />
              <Route path="marketers/commissions" element={<Guard section="partner_finance"><MkCommissions /></Guard>} />
              <Route path="marketers/payouts" element={<Guard section="partner_finance"><MkPayouts /></Guard>} />
              <Route path="marketers/reports" element={<Guard section="partner_finance"><MkReports /></Guard>} />
              <Route path="marketers/resources" element={<Guard section="partners"><MkResources /></Guard>} />
              <Route path="marketers/automation" element={<Guard section="partners"><MkAutomation /></Guard>} />
              <Route path="marketers/tickets" element={<Guard section="partners"><MkTickets /></Guard>} />
              <Route path="marketers/fraud" element={<Guard section="partner_finance"><MkFraud /></Guard>} />
              <Route path="marketers/settings" element={<Guard section="partner_finance"><MkSettings /></Guard>} />
              <Route path="profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Shell>
        </ConfirmProvider>
      </ToastProvider>
    </AuthCtx.Provider>
  );
}
