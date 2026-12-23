/* /partners: the commission-based marketer programme and its application form.
   Applications go to the marketer portal API; the team reviews each one in the admin. */
import { useEffect, useState } from 'react';
import { Reveal, TypeLines } from '../components/motion';
import Icon from '../components/Icon';
import Faq from '../components/Faq';
import { Badge, Hero, TrustedRow } from '../components/ui';

const STEPS = [
  ['user', 'Apply', 'Tell us about your experience and the people you can introduce. We review every application by hand.'],
  ['target', 'Register leads', 'Once approved, register each business you introduce in your dashboard, or share your own referral link.'],
  ['users', 'We do the selling and the work', 'Our team contacts the client, sends the proposal and delivers the project. You follow every step.'],
  ['coin', 'Get paid as the client pays', 'Commission is added when each client payment is received and verified, and paid out on request.'],
];
const SERVICES = ['Website Development', 'Mobile Application Development', 'Custom Software Development', 'E-commerce Development', 'Digital Marketing', 'SEO Services', 'Social Media Marketing', 'Graphic Design', 'UI/UX Design', 'Cloud Solutions', 'AI Automation', 'IT Consultancy'];
const CHANNELS = ['LinkedIn', 'Facebook', 'Instagram', 'WhatsApp', 'Email', 'Personal network', 'Referrals', 'Events', 'Cold calling', 'Freelance platforms'];
const FAQ = {
  left: [
    { title: 'Who can apply?', body: 'Freelance marketers, sales consultants, agencies and anyone with genuine business contacts who need websites, software or digital marketing. There is no fee to join.' },
    { title: 'When do I earn commission?', body: 'Only when the client you introduced pays us and we have verified the payment. If a project is paid in instalments, you earn your share of each instalment as it arrives.' },
    { title: 'What if someone else already introduced the same client?', body: 'Each lead is checked against our records. The first marketer to register a client keeps it for the protection period; duplicates are reviewed by our team.' },
  ],
  right: [
    { title: 'How am I paid?', body: 'Once your approved commission reaches the minimum payout, request a payout in your dashboard. We pay by bank transfer, Payoneer or Wise and add the payment reference to your history.' },
    { title: 'Do you need my bank password or card details?', body: 'No, never. We only ask for what is needed to send money, such as your Wise or Payoneer email or your account name and IBAN.' },
  ],
};

const field = 'h-[46px] w-full rounded-lg border-[0.67px] border-field bg-white px-4 font-body text-[16px] text-ink outline-none transition-colors focus:border-accent';
const area = 'w-full rounded-lg border-[0.67px] border-field bg-white px-4 py-3 font-body text-[16px] leading-6 text-ink outline-none transition-colors focus:border-accent';
const lbl = 'mb-1 block font-body text-[13px] font-semibold leading-[17px] text-heading';
const req = <span className="text-accent"> *</span>;
const lines = (s) => String(s || '').split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

function Apply() {
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [problem, setProblem] = useState('');
  const [errors, setErrors] = useState({});
  const [channels, setChannels] = useState([]);
  const [appNo, setAppNo] = useState('');
  const [info, setInfo] = useState({ terms: '', open: true });
  useEffect(() => { fetch('/api/v1/partner/terms').then((r) => r.json()).then(setInfo).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const f = new FormData(e.currentTarget);
    const v = (k) => String(f.get(k) || '').trim();
    const err = {};
    ['name', 'email', 'phone', 'country', 'city', 'experience', 'skills', 'intro', 'password'].forEach((k) => { if (!v(k)) err[k] = 'Required'; });
    if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) err.email = 'Check the email';
    if (!channels.length) err.channels = 'Choose at least one';
    if (v('password') && v('password') !== v('password2')) err.password2 = 'The two passwords are different';
    if (f.get('terms') !== 'on') err.terms = 'Required';
    setErrors(err);
    if (Object.keys(err).length) { setProblem('Please fill in the highlighted fields.'); setStatus('error'); return; }
    setStatus('sending'); setProblem('');
    try {
      const r = await fetch('/api/v1/partner/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-requested-with': 'ss-partner' },
        body: JSON.stringify({
          name: v('name'), email: v('email'), phone: v('phone'), whatsapp: v('whatsapp'), country: v('country'), city: v('city'), address: v('address'),
          experience: v('experience'), skills: lines(v('skills')), social: lines(v('social')), portfolio: v('portfolio'), sales_experience: v('sales_experience'),
          channels, intro: v('intro'), password: v('password'), terms: true, website_url: v('website_url'),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { setAppNo(data.appNo || ''); setStatus('sent'); return; }
      setErrors(data.fields || {});
      setProblem(data.error || 'We could not send your application.');
      setStatus('error');
    } catch {
      setProblem('No connection. Check your internet and try again.');
      setStatus('error');
    }
  };
  const bad = (k) => (errors[k] ? ' border-red-500!' : '');
  const Err = ({ k }) => (errors[k] && errors[k] !== true && errors[k] !== 'Required' ? <span className="mt-1 block font-body text-[13px] text-red-600">{errors[k]}</span> : null);

  if (status === 'sent') {
    return (
      <div className="rounded-xl bg-white p-8 text-center shadow-card md:p-10" role="status">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent text-2xl text-white">✓</div>
        <h3 className="text-[24px] font-semibold text-heading">Application received</h3>
        {appNo && <p className="mt-2 font-body text-[16px] text-heading">Your application number is <strong>{appNo}</strong>.</p>}
        <p className="mx-auto mt-3 max-w-[46ch] font-body text-[16px] leading-6 text-[#4a5668]">We have emailed you a copy. We review applications within a few working days. You can sign in at any time to see where it stands.</p>
        <a href="/partner" className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-accent px-6 py-3 font-body text-[16px] text-white hover:bg-[#0965bc]">Open the partner dashboard <Icon name="arrow" className="h-4 w-4" /></a>
      </div>
    );
  }
  if (!info.open) {
    return <div className="rounded-xl bg-white p-8 shadow-card"><h3 className="text-[22px] font-semibold text-heading">Applications are closed for now</h3><p className="mt-2 font-body text-[16px] text-[#4a5668]">We are not taking new marketers at the moment. Please check back later.</p></div>;
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 rounded-xl bg-white p-6 shadow-card md:p-8" aria-label="Marketer application">
      <h3 className="text-[24px] font-semibold leading-[30px] text-heading">Apply to become a partner</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className={lbl}>Full name{req}</span><input name="name" autoComplete="name" className={field + bad('name')} maxLength={100} /><Err k="name" /></label>
        <label><span className={lbl}>Email{req}</span><input name="email" type="email" autoComplete="email" className={field + bad('email')} /><Err k="email" /></label>
        <label><span className={lbl}>Mobile number{req}</span><input name="phone" type="tel" autoComplete="tel" placeholder="+44 7700 900000" className={field + bad('phone')} maxLength={30} /><Err k="phone" /></label>
        <label><span className={lbl}>WhatsApp number</span><input name="whatsapp" type="tel" className={field} maxLength={30} /></label>
        <label><span className={lbl}>Country{req}</span><input name="country" autoComplete="country-name" className={field + bad('country')} maxLength={60} /></label>
        <label><span className={lbl}>City{req}</span><input name="city" autoComplete="address-level2" className={field + bad('city')} maxLength={60} /></label>
      </div>
      <label><span className={lbl}>Address</span><input name="address" autoComplete="street-address" className={field} maxLength={300} /></label>
      <label><span className={lbl}>Marketing experience{req}</span><textarea name="experience" rows={3} className={area + bad('experience')} maxLength={3000} placeholder="How long, which industries, what kind of clients" /><Err k="experience" /></label>
      <label><span className={lbl}>Skills{req}</span><input name="skills" className={field + bad('skills')} placeholder="Comma separated, e.g. Sales, LinkedIn outreach, Networking" /><Err k="skills" /></label>
      <label><span className={lbl}>Sales experience</span><textarea name="sales_experience" rows={2} className={area} maxLength={3000} placeholder="Deals you have closed or helped close" /></label>
      <fieldset>
        <legend className={lbl}>Preferred marketing channels{req}</legend>
        <div className={`flex flex-wrap gap-2 rounded-lg ${errors.channels ? 'ring-1 ring-red-500' : ''}`}>
          {CHANNELS.map((c) => {
            const on = channels.includes(c);
            return <button type="button" key={c} aria-pressed={on} onClick={() => setChannels((l) => (on ? l.filter((x) => x !== c) : [...l, c]))} className={`rounded-full border px-3 py-1.5 font-body text-[14px] transition-colors ${on ? 'border-accent bg-accent text-white' : 'border-field bg-white text-heading hover:border-accent'}`}>{c}</button>;
          })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className={lbl}>Social media profiles</span><textarea name="social" rows={2} className={area + bad('social')} placeholder="One link per line, starting with https://" /><Err k="social" /></label>
        <label><span className={lbl}>Portfolio or website</span><input name="portfolio" type="url" className={field + bad('portfolio')} placeholder="https://" /><Err k="portfolio" /></label>
      </div>
      <label><span className={lbl}>Short introduction{req}</span><textarea name="intro" rows={3} className={area + bad('intro')} maxLength={2000} placeholder="Who you know and why they would need our services" /><Err k="intro" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className={lbl}>Password{req}</span><input name="password" type="password" autoComplete="new-password" className={field + bad('password')} /><Err k="password" /></label>
        <label><span className={lbl}>Password again{req}</span><input name="password2" type="password" autoComplete="new-password" className={field + bad('password2')} /><Err k="password2" /></label>
      </div>
      <p className="-mt-2 font-body text-[13px] text-muted">At least 12 characters. You will use it to sign in to your dashboard.</p>
      {/* left empty by people; bots fill it */}
      <label className="hidden" aria-hidden="true">Website<input name="website_url" tabIndex={-1} autoComplete="off" /></label>
      {info.terms && <details className="rounded-lg border-[0.67px] border-line bg-soft-2 px-4 py-3 font-body text-[14px] leading-6 text-[#3d4f63]"><summary className="cursor-pointer font-semibold text-heading">Programme terms</summary><p className="mt-2 whitespace-pre-line">{info.terms}</p></details>}
      <label className={`flex items-start gap-3 font-body text-[15px] text-heading ${errors.terms ? 'text-red-600' : ''}`}>
        <input name="terms" type="checkbox" className="mt-1 h-4 w-4 accent-[#0a76db]" />I have read and accept the programme terms{req}
      </label>
      <div>
        <button type="submit" disabled={status === 'sending'} className="inline-flex items-center gap-2.5 rounded-[10px] bg-accent px-[30px] py-3 font-body text-[18px] text-white transition-[background-color] duration-200 hover:bg-[#0965bc] disabled:cursor-wait disabled:opacity-80">
          {status === 'sending' && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
          Send application
        </button>
        {problem && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-body text-[14px] leading-5 text-red-700">{problem}</p>}
      </div>
      <p className="font-body text-[14px] text-muted">Already applied? <a href="/partner" className="font-semibold text-accent">Sign in to your dashboard</a>.</p>
    </form>
  );
}

export default function Partners() {
  return (
    <>
      <Hero pb="pb-16">
        <div className="enter enter-1"><Badge>Partner Programme</Badge></div>
        <h1 className="mt-3 mb-6 text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-2px]"><TypeLines lines={['Introduce Clients.', 'Earn Commission.']} colors={['', 'text-hl']} /></h1>
        <p className="enter enter-2 mb-10 max-w-[60ch] text-[20px] leading-8 text-white/90">Know businesses that need a website, an app, software or marketing? Introduce them to us. We sell and deliver the work, and you earn commission on every payment they make.</p>
        <TrustedRow label="Free to join" items={['No targets', 'Your own dashboard', 'Paid on verified payments']} />
      </Hero>

      <section className="py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec text-black">How It Works</h2></Reveal>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([ic, t, d], i) => (
              <Reveal as="li" delay={i} key={t} className="rounded-xl border-[0.67px] border-line bg-white p-6 shadow-card">
                <span className="grid h-11 w-11 place-items-center rounded-lg bg-tint text-accent"><Icon name={ic} className="h-5 w-5" /></span>
                <p className="mt-5 font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">Step {i + 1}</p>
                <h3 className="mt-1 text-[20px] font-semibold leading-[26px] text-heading">{t}</h3>
                <p className="mt-2 text-[16px] leading-6 text-[#4a5668]">{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-soft-2 py-[90px]">
        <div className="wrap grid items-start gap-[60px] lg:grid-cols-[minmax(0,1fr)_minmax(0,640px)]">
          <Reveal>
            <h2 className="h-sec text-black">What You Can Introduce</h2>
            <p className="mt-2.5 mb-8 text-[18px] leading-7 text-black">Every service we deliver counts. Your commission rate for each service is shown in your dashboard once you are approved.</p>
            <ul className="flex flex-wrap gap-2">
              {SERVICES.map((s) => <li key={s} className="rounded border-[0.67px] border-[#d8d8d8] bg-white px-4 py-2 font-sans text-[15px] font-semibold text-heading">{s}</li>)}
            </ul>
            <ul className="mt-10 grid gap-4">
              {[['shield', 'Your leads are protected', 'The first marketer to register a client keeps it, and every lead is checked for duplicates.'],
                ['eye', 'Full visibility', 'See each lead\'s status, meetings, proposals, projects, commission and payouts as they happen.'],
                ['lock', 'Your details stay safe', 'We never ask for bank passwords or card numbers. Only what is needed to send you money.']].map(([ic, t, d]) => (
                <li key={t} className="flex gap-4">
                  <Icon name={ic} className="mt-1 h-5 w-5 shrink-0 text-accent" />
                  <div><p className="text-[18px] font-semibold text-heading">{t}</p><p className="mt-1 text-[16px] leading-6 text-[#4a5668]">{d}</p></div>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={1} id="apply"><Apply /></Reveal>
        </div>
      </section>

      <Faq {...FAQ} />
    </>
  );
}
