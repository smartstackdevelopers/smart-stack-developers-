import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Icon from './Icon';
import { API } from '../data/live';

/* Newsletter sign-up in the footer. The person gets an email with a confirm link (double
   opt-in); only after confirming do they receive anything else. */
export default function NewsletterSignup() {
  const { pathname } = useLocation();
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState('');
  const [state, setState] = useState('idle'); // idle | busy | done | error
  const [msg, setMsg] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy'); setMsg('');
    try {
      const r = await fetch(`${API}/public/subscribe`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), website: trap, page: pathname }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.fields?.email || j.error || 'Could not sign you up. Please try again.');
      setState('done');
    } catch (x) { setState('error'); setMsg(x.message); }
  }

  if (state === 'done') {
    return (
      <div className="mt-8 max-w-[460px] rounded-lg border border-white/20 bg-white/[0.06] p-4 font-sans" role="status">
        <p className="flex items-center gap-2 text-[15px] font-bold text-white"><Icon name="mail" className="h-4 w-4 text-hl" />Check your inbox</p>
        <p className="mt-1 text-[14px] leading-[21px] text-muted-dark">We sent a confirm link to {email.trim()}. Press it and you are in. Nothing else is sent until you do.</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="mt-8 max-w-[460px] font-sans" noValidate>
      <label htmlFor="nl-email" className="block text-[16px] font-bold text-white">Get our guides by email</label>
      <p className="mt-1 text-[14px] leading-[21px] text-muted-dark">Practical notes on websites, software and AI automation. Once or twice a month, unsubscribe in one click.</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input id="nl-email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com" aria-invalid={state === 'error'} aria-describedby={msg ? 'nl-msg' : undefined}
          className="h-11 w-full min-w-0 shrink-0 rounded-lg sm:flex-1 border border-white/25 bg-white/[0.07] px-3.5 text-[14.5px] text-white outline-none transition-colors placeholder:text-white/45 focus:border-hl" />
        {/* left empty by people; bots fill it */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" aria-hidden="true" />
        <button type="submit" disabled={state === 'busy' || !email.trim()} className="h-11 shrink-0 rounded-lg bg-accent px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#0969c3] disabled:opacity-60">
          {state === 'busy' ? 'Sending…' : 'Subscribe'}
        </button>
      </div>
      {msg && <p id="nl-msg" className="mt-2 text-[13px] text-[#ffb4ab]">{msg}</p>}
    </form>
  );
}
