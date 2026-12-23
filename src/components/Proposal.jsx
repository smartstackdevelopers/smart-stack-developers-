import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Reveal } from './motion';
import { CO } from '../data/content';
import { visit } from '../data/visit';

const STEPS = [
  ['Strategy Call', 'Thirty minutes with a senior engineer. Clear scope, honest advice, and a plan you can act on, whether we build it or not.'],
  ['Senior Review', 'A senior engineer replies within one business day, not an automated inbox.'],
  ['Your Plan', 'A plan, an estimate, or an honest answer if we are not the right fit. Most engagements start within five business days.'],
];
const INDUSTRIES = ['Professional Services', 'Healthcare', 'Property', 'Hospitality', 'Retail & E-Commerce', 'Logistics', 'Technology'];

// Measured on the reference form: 46px fields, 8px radius, #8a94a3 border, Nunito 16px
const field = 'h-[46px] w-full rounded-lg border-[0.67px] border-field bg-white px-4 font-body text-[16px] text-ink outline-none transition-colors focus:border-accent';
const lbl = 'mb-1 block font-body text-[13px] font-semibold leading-[17px] text-heading';
const req = <span className="text-accent"> *</span>;

export default function Proposal() {
  const { pathname } = useLocation();
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [problem, setProblem] = useState('');
  const [msg, setMsg] = useState('');
  const [errors, setErrors] = useState({});
  const openedAt = useRef(0);
  useEffect(() => { openedAt.current = Date.now(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    const f = new FormData(e.currentTarget);
    const v = (k) => String(f.get(k) || '').trim();
    const err = {};
    ['name', 'email', 'phone', 'service'].forEach((k) => { if (!v(k)) err[k] = true; });
    if (msg.trim().length < 5) err.msg = true;
    if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) err.email = true;
    if (v('phone') && !/^[0-9 ()+-]{6,30}$/.test(v('phone'))) err.phone = true;
    setErrors(err);
    if (Object.keys(err).length) { setProblem('Please fill in the highlighted fields.'); setStatus('error'); return; }

    setStatus('sending');
    setProblem('');
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: v('name'), email: v('email'), cc: v('cc'), phone: v('phone'), service: v('service'), budget: v('budget'),
          message: msg.trim(), nda: f.get('nda') === 'on', whatsapp: f.get('whatsapp') === 'on', website: v('website'), page: pathname, t: Date.now() - openedAt.current, visit: visit(),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) { setStatus('sent'); return; }
      if (data.fields) setErrors(data.fields);
      setProblem(data.error || 'We could not send your message.');
      setStatus('error');
    } catch {
      setProblem('No connection. Check your internet and try again.');
      setStatus('error');
    }
  };
  const bad = (k) => (errors[k] ? ' border-red-500!' : '');

  return (
    <section id="proposal" className="bg-proposal py-[60px]">
      <div className="wrap grid grid-cols-[minmax(0,1fr)] items-start gap-10 md:gap-[60px] lg:grid-cols-[minmax(0,612px)_minmax(0,560px)] lg:justify-between">
        <Reveal>
          <h2 className="h-sec tracking-[-0.96px] text-black">Let's Make You<br />the Obvious Choice</h2>
          <dl className="mt-10 mb-10">
            {STEPS.map(([h, p]) => (
              <div key={h} className="mb-2.5">
                <dt className="text-[22px] font-bold leading-[26.4px] tracking-[-0.44px] text-accent">{h}</dt>
                <dd className="mt-[13px] text-[18px] font-medium leading-[26.1px] tracking-[-0.36px] text-black">{p}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-5 font-sans text-[18px] font-medium tracking-[-0.36px] text-black">Industries we build for</p>
          <ul className="flex flex-wrap gap-3">
            {INDUSTRIES.map((x) => <li key={x} className="rounded border-[0.67px] border-[#d8d8d8] bg-white px-5 py-2.5 font-sans text-[15px] font-semibold text-heading">{x}</li>)}
          </ul>
        </Reveal>

        <Reveal delay={1} className="min-w-0 bg-white px-5 py-6 shadow-form sm:px-8 sm:py-7">
          {status === 'sent' ? (
            <div className="py-12 text-center" role="status">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent text-2xl text-white">✓</div>
              <h3 className="text-[24px] font-semibold text-heading">Thanks, we've got it.</h3>
              <p className="mx-auto mt-2 max-w-[38ch] text-muted">A senior engineer will reply within one business day. For anything urgent, call <a href={`tel:${CO.tel}`} className="text-accent underline-offset-2 hover:underline">{CO.phone}</a>.</p>
            </div>
          ) : (
            <form noValidate onSubmit={submit} aria-busy={status === 'sending'}>
              {/* honeypot: hidden from people, bots tend to fill it */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="pp-website">Website</label><input id="pp-website" name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <h3 className="mb-[18px] text-[24px] font-semibold leading-[28.8px] text-heading">Tell us what you want to <span className="text-accent">build</span></h3>
              <div className="grid gap-x-4 sm:grid-cols-2">
                <div className="mb-4"><label htmlFor="pp-name" className={lbl}>Full name{req}</label><input id="pp-name" name="name" autoComplete="name" maxLength={100} placeholder="Jane Doe" aria-invalid={!!errors.name} className={field + bad('name')} /></div>
                <div className="mb-4"><label htmlFor="pp-email" className={lbl}>Work email{req}</label><input id="pp-email" name="email" type="email" autoComplete="email" maxLength={200} placeholder="name@company.com" aria-invalid={!!errors.email} className={field + bad('email')} /><span className="mt-1 block font-body text-[12px] leading-4 text-[#6a6a6a]">A work email helps us reply faster</span></div>
              </div>
              <div className="mb-4"><label htmlFor="pp-phone" className={lbl}>Phone number{req}</label>
                <div className={`flex h-[46px] items-center rounded-lg border-[0.67px] border-field pl-3.5 ${errors.phone ? 'border-red-500!' : ''}`}>
                  <select name="cc" aria-label="Country code" className="select-field h-full w-[86px] shrink-0 bg-transparent pr-6 font-body text-[15px] outline-none"><option>UK +44</option><option>US +1</option><option>PK +92</option><option>AE +971</option><option>SA +966</option></select>
                  <input id="pp-phone" name="phone" type="tel" autoComplete="tel-national" maxLength={30} aria-invalid={!!errors.phone} placeholder="Your number" className="h-full min-w-0 flex-1 border-l-[0.67px] border-field bg-transparent px-4 font-body text-[16px] outline-none" />
                </div>
              </div>
              <div className="mb-4"><label htmlFor="pp-service" className={lbl}>Select a service{req}</label>
                <select id="pp-service" name="service" defaultValue="" aria-invalid={!!errors.service} className={'select-field ' + field + bad('service')}><option value="">Select a service</option><option>Website</option><option>AI agent</option><option>Mobile app</option><option>Software</option><option>SEO</option><option>Marketing</option><option>QA &amp; Testing</option><option>Brand &amp; Print</option><option>Other</option></select>
              </div>
              <div className="mb-4"><label htmlFor="pp-budget" className={lbl}>Budget (optional)</label>
                <select id="pp-budget" name="budget" defaultValue="" className={'select-field ' + field}><option value="">Select a range</option><option>Under £15k</option><option>£15k to £35k</option><option>£35k to £75k</option><option>£75k+</option></select>
              </div>
              <div className="mb-2"><label htmlFor="pp-msg" className={lbl}>Tell us about your project{req}</label>
                <textarea id="pp-msg" maxLength={5000} aria-invalid={!!errors.msg} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="What you're building, current stage, timeline" className={field + ' h-[92px] resize-y py-3' + bad('msg')} />
              </div>
              <div className="mb-5 flex flex-wrap gap-2">
                {['ASAP', 'Next month', 'This quarter', 'Just exploring'].map((c) => (
                  <button type="button" key={c} onClick={() => setMsg((m) => (m ? m + ', ' : '') + c)} className="rounded-full border border-field bg-white px-3 py-1.5 font-body text-[13px] text-heading transition-colors duration-150 hover:border-accent hover:text-accent">+ {c}</button>
                ))}
              </div>
              <label className="mb-4 flex items-start gap-2 font-body text-[14px] leading-5 text-heading"><input type="checkbox" name="whatsapp" className="mt-0.5 h-4 w-4 shrink-0 accent-accent" /> Also send me occasional updates on WhatsApp (reply STOP any time)</label>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 font-body text-[14px] text-heading"><input type="checkbox" name="nda" className="h-4 w-4 accent-accent" /> Request NDA</label>
                <button type="submit" disabled={status === 'sending'} className="inline-flex items-center gap-2.5 rounded-[10px] bg-accent px-[30px] py-3 font-body text-[18px] text-white transition-[background-color] duration-200 hover:bg-[#0965bc] disabled:cursor-wait disabled:opacity-80">
                  {status === 'sending' && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
                  {status === 'sending' ? 'Sending…' : 'Send message'}
                </button>
              </div>
              <div aria-live="polite">
                {status === 'error' && problem && (
                  <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-body text-[14px] leading-5 text-red-700">
                    {problem} You can also email <a href={`mailto:${CO.email}`} className="font-semibold underline underline-offset-2">{CO.email}</a>.
                  </p>
                )}
              </div>
              <p className="mt-4 font-body text-[12px] leading-4 text-[#6a6a6a]">We only use these details to reply to your enquiry.</p>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}
