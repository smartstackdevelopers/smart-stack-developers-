import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Crumbs } from '../components/Rich';
import { Badge } from '../components/ui';
import { CO } from '../data/content';
import { API } from '../data/live';
import { visit } from '../data/visit';

const dayLabel = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDay = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const localTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const myZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } };
const FIELD = 'h-12 w-full rounded-lg border border-[#cfd7e2] bg-white px-4 font-body text-[15px] text-heading outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20';

const STEPS = [
  ['Pick a time', 'Any open slot below. Times show in UK time and in yours.'],
  ['Tell us a little', 'Your name, email and what you would like to talk about.'],
  ['Talk to a senior engineer', 'Thirty honest minutes: scope, risks, a rough plan and cost range.'],
];

/* Book a free strategy call: free times come from the admin (Settings → Strategy call bookings). */
export default function BookPage() {
  const [state, setState] = useState({ loading: true });
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState(null);
  const [f, setF] = useState({ name: '', email: '', company: '', phone: '', topic: '', website: '', wa_reminder: false });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const zone = useMemo(myZone, []);
  const notUk = zone && zone !== 'Europe/London';

  const load = () => {
    setState((s) => ({ ...s, loading: true }));
    fetch(`${API}/public/booking/slots`).then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d) => { setState({ loading: false, ...d }); setDay((cur) => (d.days.some((x) => x.date === cur) ? cur : d.days[0]?.date || '')); })
      .catch(() => setState({ loading: false, failed: true }));
  };
  useEffect(load, []);
  const slots = state.days?.find((d) => d.date === day)?.slots || [];
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const bad = {};
    if (f.name.trim().length < 2) bad.name = 'Please add your name';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) bad.email = 'Please add a valid email';
    if (f.wa_reminder && f.phone.replace(/\D/g, '').length < 10) bad.phone = 'Add your WhatsApp number with the country code';
    setErr(bad);
    if (Object.keys(bad).length || !slot) return;
    setBusy(true);
    try {
      const r = await fetch(`${API}/public/bookings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, start: slot.start, visit: visit() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setErr(d.fields || { form: d.error || 'Something went wrong. Please try again.' });
        if (r.status === 409) { setSlot(null); load(); }
        return;
      }
      setDone({ ...d, slot, day });
      requestAnimationFrame(() => document.getElementById('booked')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } catch { setErr({ form: 'Could not reach us. Check your connection and try again.' }); } finally { setBusy(false); }
  }

  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Book a Call']]} />
          <div className="enter enter-1"><Badge>Free · 30 minutes · No obligation</Badge></div>
          <h1 className="enter enter-2 mt-3 max-w-[18ch] text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">Book a strategy call</h1>
          <p className="enter enter-3 mt-4 max-w-[60ch] font-body text-[17px] leading-7 text-white/80">Talk through your idea, product or problem with a senior engineer. You leave with a clear next step, or an honest answer if we are not the right fit.</p>
        </div>
      </section>

      <section className="py-[60px] lg:py-[80px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            {done ? (
              <div id="booked" className="rounded-2xl border border-[#cfe3d6] bg-[#f1faf4] p-8" role="status">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1b7a43] text-white"><Icon name="check" className="h-6 w-6" /></span>
                <h2 className="mt-5 text-[26px] font-semibold tracking-[-0.5px] text-heading">You are booked in</h2>
                <p className="mt-3 font-body text-[16px] leading-7 text-[#3d4f63]">{done.when} (UK time){notUk ? `, which is ${localTime(done.slot.start)} where you are` : ''}.{done.emailed ? ` We have emailed ${f.email} a calendar invite.` : ' We will confirm by email shortly.'}</p>
                <p className="mt-3 font-body text-[15px] text-muted">Need to cancel? <a className="text-accent underline-offset-2 hover:underline" href={done.manage}>Use this link</a> (keep it for later). Questions: <a className="text-accent underline-offset-2 hover:underline" href={`mailto:${CO.email}`}>{CO.email}</a>.</p>
                <Link to="/success-stories" className="mt-6 inline-flex items-center gap-2 font-semibold text-accent">See our work while you wait <Icon name="arrow" className="h-4 w-4" /></Link>
              </div>
            ) : state.loading && !state.days ? (
              <div className="grid gap-3" aria-busy="true"><div className="h-12 animate-pulse rounded-lg bg-[#eef2f7]" /><div className="h-48 animate-pulse rounded-lg bg-[#eef2f7]" /></div>
            ) : state.failed || !state.open || !state.days?.length ? (
              <div className="rounded-2xl border border-line bg-[#f6f8fb] p-8">
                <h2 className="text-[22px] font-semibold text-heading">{state.failed ? 'Booking is not loading right now' : 'No times are open right now'}</h2>
                <p className="mt-3 font-body text-[16px] leading-7 text-[#3d4f63]">Send us a message instead and we will suggest a time that suits you.</p>
                <Link to="/contact" className="mt-5 inline-flex rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-[#0969c3]">Go to the contact form</Link>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="grid gap-8">
                <fieldset>
                  <legend className="text-[20px] font-semibold text-heading">1. Choose a day</legend>
                  <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="radiogroup" aria-label="Day">
                    {state.days.map((d) => (
                      <button key={d.date} type="button" role="radio" aria-checked={day === d.date} onClick={() => { setDay(d.date); setSlot(null); }}
                        className={`shrink-0 rounded-lg border px-4 py-3 text-left font-body text-[14px] transition-colors ${day === d.date ? 'border-accent bg-accent text-white' : 'border-line bg-white text-heading hover:border-accent'}`}>
                        <span className="block font-semibold">{dayLabel(d.date)}</span><span className={`text-[12px] ${day === d.date ? 'text-white/80' : 'text-muted'}`}>{d.slots.length} time{d.slots.length > 1 ? 's' : ''}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-[20px] font-semibold text-heading">2. Choose a time <span className="font-body text-[14px] font-normal text-muted">· {longDay(day)}, UK time</span></legend>
                  <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6" role="radiogroup" aria-label="Time">
                    {slots.map((s) => (
                      <button key={s.start} type="button" role="radio" aria-checked={slot?.start === s.start} onClick={() => setSlot(s)}
                        className={`rounded-lg border py-2.5 font-body text-[15px] font-semibold transition-colors ${slot?.start === s.start ? 'border-accent bg-accent text-white' : 'border-line bg-white text-heading hover:border-accent'}`}>
                        {s.time}{notUk && <span className={`block text-[11px] font-normal ${slot?.start === s.start ? 'text-white/80' : 'text-muted'}`}>{localTime(s.start)} yours</span>}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 font-body text-[13px] text-muted">Each call is {state.minutes} minutes.{notUk ? ` Your time zone: ${zone}.` : ''}</p>
                </fieldset>
                {slot && (
                  <fieldset className="grid gap-4 sm:grid-cols-2">
                    <legend className="mb-4 text-[20px] font-semibold text-heading">3. Your details</legend>
                    <label className="grid gap-1.5 font-body text-[14px] font-semibold text-heading">Name *<input className={FIELD} value={f.name} onChange={set('name')} autoComplete="name" aria-invalid={!!err.name} maxLength={100} />{err.name && <span className="text-[13px] font-normal text-[#c0392b]">{err.name}</span>}</label>
                    <label className="grid gap-1.5 font-body text-[14px] font-semibold text-heading">Work email *<input className={FIELD} type="email" value={f.email} onChange={set('email')} autoComplete="email" aria-invalid={!!err.email} />{err.email && <span className="text-[13px] font-normal text-[#c0392b]">{err.email}</span>}</label>
                    <label className="grid gap-1.5 font-body text-[14px] font-semibold text-heading">Company<input className={FIELD} value={f.company} onChange={set('company')} autoComplete="organization" maxLength={120} /></label>
                    <label className="grid gap-1.5 font-body text-[14px] font-semibold text-heading">Phone{f.wa_reminder ? ' *' : ''}<input className={FIELD} type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={40} placeholder="+44 7700 900123" aria-invalid={!!err.phone} />{err.phone && <span className="text-[13px] font-normal text-[#c0392b]">{err.phone}</span>}</label>
                    <label className="flex items-start gap-2.5 font-body text-[14px] text-[#3d4f63] sm:col-span-2"><input type="checkbox" checked={f.wa_reminder} onChange={(e) => setF({ ...f, wa_reminder: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#0a76db]" />Send me a WhatsApp reminder before the call (only this reminder, nothing else)</label>
                    <label className="grid gap-1.5 font-body text-[14px] font-semibold text-heading sm:col-span-2">What would you like to talk about?<textarea className={`${FIELD} h-auto py-3`} rows={4} value={f.topic} onChange={set('topic')} maxLength={1000} placeholder="A sentence or two is plenty" /></label>
                    <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden="true" />
                    {err.form && <p role="alert" className="rounded-lg bg-[#fde9e7] px-4 py-3 font-body text-[14px] text-[#b0352a] sm:col-span-2">{err.form}</p>}
                    <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                      <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-[14px] font-semibold text-white transition-colors hover:bg-[#0969c3] disabled:opacity-60">{busy ? 'Booking…' : `Book ${slot.time} on ${dayLabel(day)}`}<Icon name="arrow" className="h-4 w-4" /></button>
                      <p className="font-body text-[13px] text-muted">We use your details only for this call. <Link to="/privacy" className="text-accent underline-offset-2 hover:underline">Privacy</Link></p>
                    </div>
                  </fieldset>
                )}
              </form>
            )}
          </div>
          <aside className="h-fit rounded-2xl bg-[#f6f8fb] p-7">
            <h2 className="text-[18px] font-semibold text-heading">How it works</h2>
            <ol className="mt-5 grid gap-5">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-white">{i + 1}</span>
                  <div><p className="font-semibold text-heading">{t}</p><p className="mt-1 font-body text-[14px] leading-6 text-[#3d4f63]">{d}</p></div>
                </li>
              ))}
            </ol>
            <p className="mt-6 border-t border-line pt-5 font-body text-[14px] leading-6 text-[#3d4f63]">Want a rough price first? <Link to="/cost-calculator" className="font-semibold text-accent">Try the cost calculator</Link>.</p>
            <p className="mt-3 font-body text-[14px] leading-6 text-[#3d4f63]">Rather write? <Link to="/contact" className="font-semibold text-accent">Send a message</Link> or email <a className="text-accent" href={`mailto:${CO.email}`}>{CO.email}</a>.</p>
          </aside>
        </div>
      </section>
    </>
  );
}
