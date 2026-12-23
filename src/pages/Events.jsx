import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Prose from '../components/Prose';
import { Crumbs } from '../components/Rich';
import { Badge } from '../components/ui';
import { CO, U } from '../data/content';
import { API, useLive, useLiveItem } from '../data/live';
import { track } from '../data/visit';
import NotFound, { PageLoading } from './NotFound';

const FIELD = 'h-12 w-full rounded-lg border border-[#cfd7e2] bg-white px-4 font-body text-[15px] text-heading outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20';
export const ukWhen = (iso) => new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const ukDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const isPast = (e) => new Date(e.at).getTime() + (e.minutes || 60) * 60000 < Date.now();

function EventCard({ e }) {
  const past = isPast(e);
  return (
    <Link to={`/events/${e.slug}`} className="group flex flex-col overflow-hidden rounded-xl border-[0.67px] border-line bg-white shadow-card transition-colors hover:border-accent">
      <div className="relative aspect-[16/9] overflow-hidden bg-navy">
        {e.img ? <img src={U(e.img, 800)} alt="" loading="lazy" decoding="async" className="zoom-img h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-hl"><Icon name="users" className="h-12 w-12" /></div>}
        <span className="absolute top-3 left-3 rounded-lg bg-white px-3 py-1.5 text-center font-semibold text-heading shadow-card">{ukDay(e.at)}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">{e.cancelled ? 'Cancelled' : past ? 'Past event' : e.place}</p>
        <h3 className="mt-2 text-[20px] font-semibold leading-[1.3] text-heading">{e.t}</h3>
        {e.d && <p className="mt-2 line-clamp-3 font-body text-[15px] leading-6 text-[#4a5668]">{e.d}</p>}
        <span className="mt-auto pt-5 text-[14px] font-semibold text-accent">{past || e.cancelled ? 'See details' : 'Register free'} →</span>
      </div>
    </Link>
  );
}

/* Webinars and events, added in the admin (Marketing → Events). */
export default function Events() {
  const all = useLive('events');
  const upcoming = all.filter((e) => !isPast(e) && !e.cancelled);
  const past = all.filter((e) => isPast(e)).reverse();
  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Events']]} />
          <h1 className="enter enter-2 max-w-[20ch] text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">Events and webinars</h1>
          <p className="enter enter-3 mt-4 max-w-[62ch] font-body text-[17px] leading-7 text-white/80">Free, practical sessions on websites, software and AI for growing businesses. Register in a minute and get the joining details by email.</p>
        </div>
      </section>
      <section className="py-[60px] lg:py-[80px]">
        <div className="wrap">
          <h2 className="h-sec text-black">Coming up</h2>
          {upcoming.length ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{upcoming.map((e) => <EventCard key={e.slug} e={e} />)}</div>
          ) : (
            <div className="mt-6 rounded-2xl border border-line bg-soft p-8">
              <p className="font-body text-[16px] leading-7 text-[#3d4f63]">No events are planned right now. Get our guides by email (sign-up at the bottom of the page) and you will hear about the next one first, or <Link to="/book" className="font-semibold text-accent">book a free call</Link> if you have a question today.</p>
            </div>
          )}
          {past.length > 0 && (
            <>
              <h2 className="mt-16 text-[26px] font-semibold text-black">Past events</h2>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{past.slice(0, 6).map((e) => <EventCard key={e.slug} e={e} />)}</div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

export function EventPage() {
  const { slug } = useParams();
  const all = useLive('events');
  const [e, state] = useLiveItem('events', slug, all.find((x) => x.slug === slug));
  const [f, setF] = useState({ name: '', email: '', company: '', updates: false, website: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  if (state === 'loading') return <PageLoading />;
  if (!e) return <NotFound />;
  const past = isPast(e);
  const full = e.spotsLeft === 0;
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value });

  async function register(ev) {
    ev.preventDefault();
    const bad = {};
    if (f.name.trim().length < 2) bad.name = 'Please add your name';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) bad.email = 'Please add a valid email';
    setErr(bad);
    if (Object.keys(bad).length) return;
    setBusy(true);
    try {
      const r = await fetch(`${API}/public/events/${encodeURIComponent(e.slug)}/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d.fields || { form: d.error || 'Something went wrong. Please try again.' }); return; }
      setDone(d);
      track('event_signup');
    } catch { setErr({ form: 'Could not reach us. Check your connection and try again.' }); } finally { setBusy(false); }
  }

  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Events', '/events'], [e.t]]} />
          <div className="enter enter-1"><Badge>{e.cancelled ? 'Cancelled' : past ? 'Past event' : 'Free event'}</Badge></div>
          <h1 className="enter enter-2 mt-3 max-w-[24ch] text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">{e.t}</h1>
          <p className="enter enter-3 mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-body text-[17px] text-white/85">
            <span className="flex items-center gap-2"><Icon name="clock" className="h-5 w-5 text-hl" />{ukWhen(e.at)} (UK time) · {e.minutes} min</span>
            <span className="flex items-center gap-2"><Icon name="pin" className="h-5 w-5 text-hl" />{e.place}</span>
          </p>
          {zone && zone !== 'Europe/London' && <p className="enter enter-3 mt-2 font-body text-[14px] text-white/60">Your time: {new Date(e.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
        </div>
      </section>
      <section className="py-[60px] lg:py-[80px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 max-w-[72ch]">
            {e.img && <img src={U(e.img, 1200)} alt="" className="mb-8 aspect-[16/9] w-full rounded-xl object-cover" />}
            {e.d && <p className="mb-6 text-[19px] leading-[30px] text-heading">{e.d}</p>}
            {e.body && <Prose text={e.body} />}
          </div>
          <aside className="h-fit rounded-2xl border border-line bg-white p-6 shadow-card lg:sticky lg:top-24">
            {e.cancelled ? <p className="font-body text-[16px] text-[#3d4f63]">This event has been cancelled. See <Link to="/events" className="font-semibold text-accent">other events</Link>.</p>
              : past ? <p className="font-body text-[16px] text-[#3d4f63]">This event has finished. See <Link to="/events" className="font-semibold text-accent">upcoming events</Link>, or <Link to="/book" className="font-semibold text-accent">book a call</Link> to ask about it.</p>
                : done ? (
                  <div role="status">
                    <p className="flex items-center gap-2 text-[18px] font-semibold text-heading"><Icon name="check" className="h-5 w-5 text-[#1b7a43]" />{done.already ? 'You are already registered' : 'You are registered'}</p>
                    <p className="mt-2 font-body text-[15px] leading-6 text-[#3d4f63]">{done.emailed ? `We have emailed ${f.email} the details and a calendar invite.` : 'We will email you the joining details before the event.'}</p>
                    {done.manage && <p className="mt-2 font-body text-[14px] text-muted">Can't come? <a href={done.manage} className="text-accent">Free your place</a>.</p>}
                  </div>
                ) : full ? <p className="font-body text-[16px] text-[#3d4f63]">This event is full. Email <a href={`mailto:${CO.email}`} className="text-accent">{CO.email}</a> to join the waiting list.</p>
                  : (
                    <form onSubmit={register} noValidate className="grid gap-3">
                      <p className="text-[18px] font-semibold text-heading">Register free</p>
                      {e.spotsLeft != null && e.spotsLeft <= 10 && <p className="-mt-1 font-body text-[14px] font-semibold text-[#b26b00]">{e.spotsLeft} place{e.spotsLeft === 1 ? '' : 's'} left</p>}
                      <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Name *<input className={FIELD} value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} aria-invalid={!!err.name} />{err.name && <span className="font-normal text-[#c0392b]">{err.name}</span>}</label>
                      <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Email *<input className={FIELD} type="email" value={f.email} onChange={set('email')} autoComplete="email" aria-invalid={!!err.email} />{err.email && <span className="font-normal text-[#c0392b]">{err.email}</span>}</label>
                      <label className="grid gap-1 font-body text-[13px] font-semibold text-heading">Company<input className={FIELD} value={f.company} onChange={set('company')} autoComplete="organization" maxLength={120} /></label>
                      <label className="flex items-start gap-2.5 font-body text-[13px] text-[#3d4f63]"><input type="checkbox" checked={f.updates} onChange={set('updates')} className="mt-0.5 h-4 w-4 accent-[#0a76db]" />Also send me occasional guides and future events</label>
                      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} className="hidden" aria-hidden="true" />
                      {err.form && <p role="alert" className="rounded-lg bg-[#fde9e7] px-3 py-2 font-body text-[13px] text-[#b0352a]">{err.form}</p>}
                      <button type="submit" disabled={busy} className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-white hover:bg-accent-d disabled:opacity-60">{busy ? 'Registering…' : 'Register'}<Icon name="arrow" className="h-4 w-4" /></button>
                      <p className="font-body text-[12px] text-muted">We use your details only for this event. <Link to="/privacy" className="text-accent">Privacy</Link></p>
                    </form>
                  )}
          </aside>
        </div>
      </section>
    </>
  );
}
