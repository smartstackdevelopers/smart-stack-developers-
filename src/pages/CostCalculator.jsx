import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Crumbs } from '../components/Rich';
import { Badge } from '../components/ui';
import { CO } from '../data/content';
import { estimate, pounds, SIZE_HINTS } from '../data/estimate';
import { API } from '../data/live';
import { track, visit } from '../data/visit';

const FIELD = 'h-12 w-full rounded-lg border border-[#cfd7e2] bg-white px-4 font-body text-[15px] text-heading outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20';
const TYPE_ICONS = { website: 'globe', shop: 'cart', webapp: 'code', mobile: 'mobile', ai: 'cpu' };
const choice = (on) => `rounded-xl border p-4 text-left transition-colors ${on ? 'border-accent bg-tint ring-2 ring-accent/20' : 'border-line bg-white hover:border-accent'}`;

function Step({ n, title, children }) {
  return (
    <fieldset className="border-b border-line pb-9 last:border-0">
      <legend className="mb-4 flex items-center gap-3 text-[20px] font-semibold text-heading">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[15px] text-white">{n}</span>{title}
      </legend>
      {children}
    </fieldset>
  );
}

/* A rough price and timeline in about two minutes; the detailed estimate goes by email
   and lands in the admin as an enquiry. Prices are set in the admin (Settings → Cost calculator). */
export default function CostCalculator() {
  const [p, setP] = useState(null);
  const [failed, setFailed] = useState(false);
  const [a, setA] = useState({ type: '', size: 's', extras: [], design: 'standard', rush: false });
  const [f, setF] = useState({ name: '', email: '', company: '', phone: '', notes: '', updates: false, whatsapp: false, website: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    fetch(`${API}/public/calculator`).then((r) => (r.ok ? r.json() : Promise.reject(r))).then(setP).catch(() => setFailed(true));
  }, []);
  const est = p ? estimate(a, p) : null;
  const pick = (k, v) => {
    if (!started.current) { started.current = true; track('calc_start'); }
    setA((o) => ({ ...o, [k]: v }));
  };
  const toggleExtra = (x) => pick('extras', a.extras.includes(x) ? a.extras.filter((y) => y !== x) : [...a.extras, x]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function send(e) {
    e.preventDefault();
    const bad = {};
    if (f.name.trim().length < 2) bad.name = 'Please add your name';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) bad.email = 'Please add a valid email';
    if (f.whatsapp && f.phone.replace(/\D/g, '').length < 10) bad.phone = 'Add your number with the country code';
    setErr(bad);
    if (Object.keys(bad).length || !est) return;
    setBusy(true);
    try {
      const r = await fetch(`${API}/public/estimates`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, answers: a, visit: visit() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d.fields || { form: d.error || 'Something went wrong. Please try again.' }); return; }
      setDone(d);
      track('estimate_sent');
      requestAnimationFrame(() => document.getElementById('estimate-sent')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } catch { setErr({ form: 'Could not reach us. Check your connection and try again.' }); } finally { setBusy(false); }
  }

  const o = p?.options;
  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Cost Calculator']]} />
          <div className="enter enter-1"><Badge>Free · About 2 minutes · No sign-up</Badge></div>
          <h1 className="enter enter-2 mt-3 max-w-[20ch] text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">What will your project cost?</h1>
          <p className="enter enter-3 mt-4 max-w-[62ch] font-body text-[17px] leading-7 text-white/80">Answer a few questions and see a rough price range and timeline straight away. Want it in writing? We email you the estimate and a senior engineer follows up.</p>
        </div>
      </section>

      <section className="py-[60px] lg:py-[80px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0">
            {failed ? (
              <div className="rounded-2xl border border-line bg-soft p-8">
                <h2 className="text-[22px] font-semibold text-heading">The calculator is not loading right now</h2>
                <p className="mt-3 font-body text-[16px] leading-7 text-[#3d4f63]">Tell us about your project instead and we will reply with a price range within one business day.</p>
                <Link to="/contact" className="mt-5 inline-flex rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-d">Go to the contact form</Link>
              </div>
            ) : !p ? (
              <div className="grid gap-3" aria-busy="true"><div className="h-28 animate-pulse rounded-xl bg-[#eef2f7]" /><div className="h-48 animate-pulse rounded-xl bg-[#eef2f7]" /></div>
            ) : !p.open ? (
              <div className="rounded-2xl border border-line bg-soft p-8">
                <h2 className="text-[22px] font-semibold text-heading">The calculator is resting</h2>
                <p className="mt-3 font-body text-[16px] leading-7 text-[#3d4f63]">Send us a few lines about your project and we will reply with a price range.</p>
                <Link to="/contact" className="mt-5 inline-flex rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-d">Go to the contact form</Link>
              </div>
            ) : (
              <div className="grid gap-9">
                <Step n="1" title="What do you want to build?">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Project type">
                    {o.types.map(([k, label]) => (
                      <button key={k} type="button" role="radio" aria-checked={a.type === k} onClick={() => pick('type', k)} className={choice(a.type === k)}>
                        <Icon name={TYPE_ICONS[k] || 'layers'} className="h-6 w-6 text-accent" />
                        <span className="mt-3 block font-semibold text-heading">{label}</span>
                      </button>
                    ))}
                  </div>
                </Step>
                <Step n="2" title="How big is it?">
                  <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Size">
                    {o.sizes.map(([k, label]) => (
                      <button key={k} type="button" role="radio" aria-checked={a.size === k} onClick={() => pick('size', k)} className={choice(a.size === k)}>
                        <span className="block font-semibold text-heading">{label}</span>
                        <span className="mt-1 block font-body text-[14px] text-muted">{SIZE_HINTS[a.type || 'website'][k]}</span>
                      </button>
                    ))}
                  </div>
                </Step>
                <Step n="3" title="What should it include?">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {o.extras.map(([k, label]) => (
                      <label key={k} className={`flex cursor-pointer items-start gap-3 ${choice(a.extras.includes(k))}`}>
                        <input type="checkbox" checked={a.extras.includes(k)} onChange={() => toggleExtra(k)} className="mt-1 h-4 w-4 accent-[#0a76db]" />
                        <span className="font-body text-[15px] font-semibold text-heading">{label}</span>
                      </label>
                    ))}
                  </div>
                </Step>
                <Step n="4" title="Design and timing">
                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Design">
                    {[['standard', 'Standard design', 'Built on a proven layout, styled to your brand'], ['custom', 'Fully custom design', 'Designed from scratch, screen by screen']].map(([k, t, d]) => (
                      <button key={k} type="button" role="radio" aria-checked={a.design === k} onClick={() => pick('design', k)} className={choice(a.design === k)}>
                        <span className="block font-semibold text-heading">{t}</span><span className="mt-1 block font-body text-[14px] text-muted">{d}</span>
                      </button>
                    ))}
                  </div>
                  <label className="mt-4 flex cursor-pointer items-center gap-3 font-body text-[15px] font-semibold text-heading">
                    <input type="checkbox" checked={a.rush} onChange={(e) => pick('rush', e.target.checked)} className="h-4 w-4 accent-[#0a76db]" />
                    It is urgent: I need it sooner than usual
                  </label>
                </Step>
              </div>
            )}
          </div>

          <aside className="h-fit lg:sticky lg:top-24">
            <div className="rounded-2xl bg-navy p-7 text-white">
              <p className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-hl">Your rough estimate</p>
              {est ? (
                <>
                  <p className="mt-3 text-[clamp(1.8rem,3vw,2.3rem)] font-semibold leading-tight" aria-live="polite">{pounds(est.low)} to {pounds(est.high)}</p>
                  <p className="mt-1 font-body text-[14px] text-white/70">excluding VAT</p>
                  <p className="mt-4 flex items-center gap-2 font-body text-[16px]"><Icon name="clock" className="h-5 w-5 text-hl" />About {est.weeksLow} to {est.weeksHigh} weeks</p>
                </>
              ) : <p className="mt-3 font-body text-[16px] leading-7 text-white/80">Choose what you want to build and your price range shows here.</p>}
              <p className="mt-5 border-t border-white/15 pt-4 font-body text-[13px] leading-5 text-white/60">A guide, not a quote. The final price comes after a short call, once we understand the details.</p>
            </div>

            {est && (done ? (
              <div id="estimate-sent" className="mt-5 rounded-2xl border border-[#cfe3d6] bg-[#f1faf4] p-6" role="status">
                <p className="flex items-center gap-2 font-semibold text-heading"><Icon name="check" className="h-5 w-5 text-[#1b7a43]" />{done.emailed ? `Sent to ${f.email}` : 'Your estimate is ready'}</p>
                <p className="mt-2 font-body text-[14px] leading-6 text-[#3d4f63]">A senior engineer will reply within one business day.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {done.url && <a href={done.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-accent-d">View or print it <Icon name="ext" className="h-4 w-4" /></a>}
                  <Link to="/book" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-[14px] font-semibold text-heading hover:border-accent">Book a call</Link>
                </div>
              </div>
            ) : (
              <form onSubmit={send} noValidate className="mt-5 grid gap-3 rounded-2xl border border-line bg-white p-6 shadow-card">
                <p className="font-semibold text-heading">Get it in writing</p>
                <p className="-mt-1 font-body text-[14px] text-muted">We email you this estimate as a printable page.</p>
                <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Name *<input className={FIELD} value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} aria-invalid={!!err.name} />{err.name && <span className="font-normal text-[#c0392b]">{err.name}</span>}</label>
                <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Work email *<input className={FIELD} type="email" value={f.email} onChange={set('email')} autoComplete="email" aria-invalid={!!err.email} />{err.email && <span className="font-normal text-[#c0392b]">{err.email}</span>}</label>
                <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Company<input className={FIELD} value={f.company} onChange={set('company')} autoComplete="organization" maxLength={120} /></label>
                <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Anything we should know?<textarea className={`${FIELD} h-auto py-2.5`} rows={3} value={f.notes} onChange={set('notes')} maxLength={2000} /></label>
                <label className="flex items-start gap-2.5 font-body text-[13px] text-[#3d4f63]"><input type="checkbox" checked={f.updates} onChange={set('updates')} className="mt-0.5 h-4 w-4 accent-[#0a76db]" />Also send me occasional guides (you can unsubscribe any time)</label>
                <label className="flex items-start gap-2.5 font-body text-[13px] text-[#3d4f63]"><input type="checkbox" checked={f.whatsapp} onChange={set('whatsapp')} className="mt-0.5 h-4 w-4 accent-[#0a76db]" />Also send me updates on WhatsApp (reply STOP any time)</label>
                {f.whatsapp && <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">WhatsApp number *<input className={FIELD} type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={40} placeholder="+44 7700 900123" aria-invalid={!!err.phone} />{err.phone && <span className="font-normal text-[#c0392b]">{err.phone}</span>}</label>}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden="true" />
                {err.form && <p role="alert" className="rounded-lg bg-[#fde9e7] px-3 py-2 font-body text-[13px] text-[#b0352a]">{err.form}</p>}
                <button type="submit" disabled={busy} className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-white transition-colors hover:bg-accent-d disabled:opacity-60">{busy ? 'Sending…' : 'Email me the estimate'}<Icon name="arrow" className="h-4 w-4" /></button>
                <p className="font-body text-[12px] text-muted">We use your details only to reply. <Link to="/privacy" className="text-accent">Privacy</Link></p>
              </form>
            ))}
            <p className="mt-5 font-body text-[14px] leading-6 text-[#3d4f63]">Prefer to talk? <Link to="/book" className="font-semibold text-accent">Book a free call</Link> or email <a href={`mailto:${CO.email}`} className="text-accent">{CO.email}</a>.</p>
          </aside>
        </div>
      </section>
    </>
  );
}
