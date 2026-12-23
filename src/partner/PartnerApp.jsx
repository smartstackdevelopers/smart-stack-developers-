/* The marketers' own dashboard at /partner: sign-in, password reset, the application status for
   applicants, and the full dashboard for approved marketers. Staff use /admin; this area talks to
   /api/v1/partner with its own session, and each marketer only ever sees their own records. */
import { createContext, lazy, Suspense, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { get, post, put, setSignedOutHandler } from '../admin/api';
import { Avatar, Badge, Button, Card, ConfirmProvider, Input, Spinner, TextArea, ToastProvider, useToast } from '../admin/ui';

const pages = (name) => lazy(() => import('./pages').then((m) => ({ default: m[name] })));
const Dashboard = pages('Dashboard');
const Leads = pages('Leads');
const LeadDetail = pages('LeadDetail');
const Clients = pages('Clients');
const Projects = pages('Projects');
const Commissions = pages('Commissions');
const Payouts = pages('Payouts');
const Resources = pages('Resources');
const Support = pages('Support');
const Notifications = pages('Notifications');
const Profile = pages('Profile');

const Ctx = createContext(null);
export const usePartner = () => useContext(Ctx);

const NAV = [
  ['/partner', 'chart', 'Dashboard'], ['/partner/leads', 'target', 'My leads'], ['/partner/clients', 'award', 'My clients'], ['/partner/projects', 'layers', 'Projects'],
  ['/partner/commissions', 'coin', 'Commission'], ['/partner/payouts', 'cart', 'Payouts'], ['/partner/resources', 'file', 'Marketing materials'],
  ['/partner/support', 'msg', 'Support'], ['/partner/notifications', 'clock', 'Notifications'], ['/partner/profile', 'user', 'My profile'],
];

function Frame({ title, sub, children }) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-[#05193b] p-4">
      <div className="w-full max-w-[440px] rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <img src="/images/brand/logo-mark-160.png" alt="" className="h-10 w-10" width="40" height="40" />
          <div><p className="text-[17px] font-bold text-[#0f1f36]">{title}</p><p className="text-[13px] text-[#66758a]">{sub}</p></div>
        </div>
        {children}
      </div>
    </div>
  );
}
const Alert = ({ children, tone = 'red' }) => <p role="alert" className={`rounded-lg px-3 py-2.5 text-[13px] font-medium ${tone === 'red' ? 'bg-[#fde9e7] text-[#b0352a]' : 'bg-[#e5f6ec] text-[#1b7a43]'}`}>{children}</p>;

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { const r = await post('/login', { email, password }); setPassword(''); onDone(); return r; } catch (x) { setErr(x.message); } finally { setBusy(false); }
    return null;
  }
  return (
    <Frame title="Smart Stack Partners" sub="Sign in to your marketer dashboard">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err && <Alert>{err}</Alert>}
        <Button type="submit" variant="primary" loading={busy} className="w-full">Sign in</Button>
        <div className="flex justify-between text-[13px]"><Link to="/partner/forgot" className="font-semibold text-accent">Forgot password?</Link><a href="/partners#apply" className="font-semibold text-accent">Apply to join</a></div>
      </form>
    </Frame>
  );
}

function Forgot() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await post('/forgot', { email }); setDone(true); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return (
    <Frame title="Reset your password" sub="We will email you a link">
      {done ? <div className="grid gap-4"><Alert tone="green">If that email has a partner account, a link is on its way. It works for one hour.</Alert><Link to="/partner" className="text-[13px] font-semibold text-accent">Back to sign in</Link></div> : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          {err && <Alert>{err}</Alert>}
          <Button type="submit" variant="primary" loading={busy} disabled={!email.trim()}>Send the link</Button>
          <Link to="/partner" className="text-[13px] font-semibold text-accent">Back to sign in</Link>
        </form>
      )}
    </Frame>
  );
}

function Reset() {
  const [sp] = useSearchParams();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pw !== pw2) { setErr('The two passwords are different'); return; }
    setBusy(true); setErr('');
    try { await post('/reset', { token: sp.get('token') || '', password: pw }); setDone(true); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Frame title="Choose a new password" sub="At least 12 characters">
      {done ? <div className="grid gap-4"><Alert tone="green">Your password is changed. Sign in with the new one.</Alert><Link to="/partner" className="text-[13px] font-semibold text-accent">Sign in</Link></div> : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Input label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required autoFocus />
          <Input label="New password again" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          {err && <Alert>{err}</Alert>}
          <Button type="submit" variant="primary" loading={busy} disabled={!pw}>Save password</Button>
        </form>
      )}
    </Frame>
  );
}

const STATUS_TEXT = {
  pending: ['amber', 'Under review', 'Thank you for applying. Our team is reviewing your application and will email you with the decision.'],
  info_requested: ['violet', 'More information needed', 'Please add the information below to your application and send it again.'],
};
const listText = (a) => (Array.isArray(a) ? a.join('\n') : '');
const toList = (s) => String(s || '').split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
// an applicant sees where the application stands, and completes it when asked
function Application({ marketer, onSaved, signOut }) {
  const toast = useToast();
  const [f, setF] = useState(() => ({
    name: marketer.name, phone: marketer.phone, whatsapp: marketer.whatsapp, country: marketer.country, city: marketer.city, address: marketer.address,
    experience: marketer.experience, skills: listText(marketer.skills), social: listText(marketer.social), portfolio: marketer.portfolio,
    sales_experience: marketer.salesExperience, channels: listText(marketer.channels), intro: marketer.intro,
  }));
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const [tone, label, text] = STATUS_TEXT[marketer.status];
  const save = async () => {
    setBusy(true); setErr({});
    try {
      const r = await put('/application', { ...f, skills: toList(f.skills), social: toList(f.social), channels: toList(f.channels) });
      toast('Application sent again'); onSaved(r.marketer);
    } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-svh bg-[#f4f6fa] px-4 py-10 font-sans text-[#1d2b3f]">
      <div className="mx-auto grid max-w-[760px] gap-5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-3"><img src="/images/brand/logo-mark-160.png" alt="" className="h-9 w-9" width="36" height="36" /><span className="text-[16px] font-bold text-[#0f1f36]">Smart Stack Partners</span></span>
          <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
        </div>
        <Card>
          <p className="text-[13px] text-[#66758a]">Application {marketer.appNo}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3"><h1 className="text-[22px] font-bold text-[#0f1f36]">Hello {marketer.name.split(' ')[0]}</h1><Badge tone={tone}>{label}</Badge></div>
          <p className="mt-2 text-[14px] leading-6 text-[#3b4a5e]">{text}</p>
          {marketer.reviewNote && marketer.status === 'info_requested' && <p className="mt-3 rounded-lg bg-[#efeafd] px-4 py-3 text-[14px] leading-6 whitespace-pre-line text-[#3e2c8f]"><strong>From our team:</strong> {marketer.reviewNote}</p>}
        </Card>
        <Card title="Your application">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={f.name} onChange={set('name')} error={err.name} />
            <Input label="Mobile number" value={f.phone} onChange={set('phone')} error={err.phone} />
            <Input label="WhatsApp number" value={f.whatsapp} onChange={set('whatsapp')} />
            <Input label="Country" value={f.country} onChange={set('country')} error={err.country} />
            <Input label="City" value={f.city} onChange={set('city')} error={err.city} />
            <Input label="Address" value={f.address} onChange={set('address')} />
          </div>
          <div className="mt-4 grid gap-4">
            <TextArea label="Marketing experience" rows={3} value={f.experience} onChange={set('experience')} error={err.experience} />
            <TextArea label="Skills" hint="One per line or comma separated" rows={2} value={f.skills} onChange={set('skills')} error={err.skills} />
            <TextArea label="Preferred channels" hint="One per line or comma separated" rows={2} value={f.channels} onChange={set('channels')} error={err.channels} />
            <TextArea label="Social media profiles" hint="One link per line" rows={2} value={f.social} onChange={set('social')} error={err.social} />
            <Input label="Portfolio or website" value={f.portfolio} onChange={set('portfolio')} error={err.portfolio} />
            <TextArea label="Sales experience" rows={2} value={f.sales_experience} onChange={set('sales_experience')} />
            <TextArea label="Short introduction" rows={3} value={f.intro} onChange={set('intro')} error={err.intro} />
          </div>
          <div className="mt-5 flex justify-end"><Button variant="primary" loading={busy} onClick={save}>{marketer.status === 'info_requested' ? 'Send the updated application' : 'Save changes'}</Button></div>
        </Card>
      </div>
    </div>
  );
}

function Shell({ children }) {
  const { marketer, unread, signOut } = usePartner();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const side = (
    <nav aria-label="Partner" className="flex h-full flex-col">
      <Link to="/partner" className="flex items-center gap-3 px-5 py-5">
        <img src="/images/brand/logo-mark-160.png" alt="" className="h-8 w-8" width="32" height="32" />
        <span className="leading-tight"><span className="block text-[15px] font-bold text-white">Smart Stack</span><span className="block text-[11px] tracking-[1.5px] text-[#8fb3df] uppercase">Partners</span></span>
      </Link>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map(([to, ic, label]) => (
          <NavLink key={to} to={to} end={to === '/partner'} className={({ isActive }) => `mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors ${isActive ? 'bg-accent text-white' : 'text-[#c9d6e8] hover:bg-white/8 hover:text-white'}`}>
            <Icon name={ic} className="h-[18px] w-[18px]" />{label}
            {to === '/partner/notifications' && unread > 0 && <span className="ml-auto rounded-full bg-[#7fb6f1] px-1.5 text-[11px] font-bold text-[#05193b]">{unread}</span>}
          </NavLink>
        ))}
      </div>
      <a href="/" className="mx-3 mb-4 flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-[13px] font-medium text-[#c9d6e8] hover:bg-white/8 hover:text-white"><Icon name="ext" className="h-4 w-4" />Website</a>
    </nav>
  );
  return (
    <div className="min-h-svh bg-[#f4f6fa] font-sans text-[#1d2b3f]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-[#05193b] lg:block">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[264px] bg-[#05193b] shadow-2xl">{side}</aside>
        </div>
      )}
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#e3e8ef] bg-white/90 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" className="h-5 w-5" /></Button>
          <span className="hidden text-[13px] text-[#66758a] lg:block">Smart Stack Developers · Partner dashboard</span>
          <div className="flex items-center gap-2">
            <Link to="/partner/profile" className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[#f1f4f8]">
              <Avatar name={marketer.name} />
              <span className="hidden leading-tight sm:block"><span className="block text-[13px] font-semibold">{marketer.name}</span><span className="block text-[11px] text-[#66758a]">Marketer ID {marketer.code}</span></span>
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

export default function PartnerApp() {
  const [state, setState] = useState(undefined); // undefined = checking, null = signed out
  const nav = useNavigate();
  const loc = useLocation();
  const load = () => get('/me').then((r) => setState(r)).catch(() => setState(null));
  useEffect(() => {
    document.title = 'Partner dashboard | Smart Stack Developers';
    let m = document.querySelector('meta[name="robots"]');
    if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m); }
    m.content = 'noindex, nofollow';
    setSignedOutHandler(() => setState(null));
    load();
  }, []);
  // the unread count follows page changes
  useEffect(() => { if (state?.marketer?.status === 'approved') get('/me').then((r) => setState(r)).catch(() => {}); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const signOut = async () => { await post('/logout').catch(() => {}); setState(null); nav('/partner'); };

  if (state === undefined) return <div className="flex min-h-svh items-center justify-center bg-[#05193b] text-white"><Spinner className="h-8 w-8" /></div>;
  if (!state) {
    return (
      <ToastProvider>
        <Routes>
          <Route path="forgot" element={<Forgot />} />
          <Route path="reset" element={<Reset />} />
          <Route path="*" element={<Login onDone={load} />} />
        </Routes>
      </ToastProvider>
    );
  }
  const { marketer } = state;
  if (marketer.status !== 'approved') {
    return <ToastProvider><Application marketer={marketer} signOut={signOut} onSaved={(m) => setState((s) => ({ ...s, marketer: m }))} /></ToastProvider>;
  }
  return (
    <Ctx.Provider value={{ marketer, unread: state.unread, signOut, setMarketer: (m) => setState((s) => ({ ...s, marketer: m })), refresh: load }}>
      <ToastProvider>
        <ConfirmProvider>
          <Shell>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="leads" element={<Leads />} />
              <Route path="leads/:id" element={<LeadDetail />} />
              <Route path="clients" element={<Clients />} />
              <Route path="projects" element={<Projects />} />
              <Route path="commissions" element={<Commissions />} />
              <Route path="payouts" element={<Payouts />} />
              <Route path="resources" element={<Resources />} />
              <Route path="support" element={<Support />} />
              <Route path="support/:id" element={<Support />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="*" element={<Navigate to="/partner" replace />} />
            </Routes>
          </Shell>
        </ConfirmProvider>
      </ToastProvider>
    </Ctx.Provider>
  );
}
