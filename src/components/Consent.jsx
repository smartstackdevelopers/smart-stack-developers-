import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../data/live';

/* Google Analytics 4, only after the visitor accepts (UK PECR / GDPR). Nothing is asked, and GA
   never loads, while no Measurement ID is set in the admin, or when the browser sends Do Not
   Track or Global Privacy Control. "Cookie settings" in the footer opens the question again. */
const KEY = 'ss-consent';
export const OPEN_CONSENT = 'ss-consent-open';
const refuses = () => typeof navigator !== 'undefined' && (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true);
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: asked again next visit */ } };

let loaded = false;
function loadGa(id) {
  if (loaded || !/^G-[A-Z0-9]{4,16}$/.test(id)) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag('js', new Date());
  window.gtag('config', id, { anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}
// taking consent back: remove Google's cookies and reload so the script is gone too
function unloadGa() {
  const host = window.location.hostname;
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (/^_ga/.test(name)) for (const d of ['', host, `.${host}`]) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
  }
  if (loaded) window.location.reload();
}

export default function Consent() {
  const id = useSettings()?.site?.ga4 || '';
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    if (!id || refuses()) return;
    const v = saved();
    if (v === 'yes') loadGa(id);
    else if (!v) setAsk(true);
  }, [id]);

  useEffect(() => {
    const open = () => { if (id && !refuses()) setAsk(true); };
    window.addEventListener(OPEN_CONSENT, open);
    return () => window.removeEventListener(OPEN_CONSENT, open);
  }, [id]);

  if (!ask) return null;
  const answer = (yes) => {
    const was = saved();
    save(yes ? 'yes' : 'no');
    setAsk(false);
    if (yes) loadGa(id);
    else if (was === 'yes') unloadGa();
  };
  return (
    <div role="dialog" aria-label="Cookies" className="fixed inset-x-4 bottom-4 z-[160] mx-auto max-w-[640px] rounded-xl border border-line bg-white p-5 shadow-form">
      <p className="font-body text-[15px] leading-6 text-heading">
        May we use Google Analytics cookies to see how visitors use this site? They help us improve it. No advertising cookies.
        {' '}<Link to="/cookies" className="font-semibold text-accent underline-offset-2 hover:underline">Cookie Policy</Link>
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={() => answer(true)} className="h-10 rounded-[6px] bg-accent px-5 font-body text-[15px] font-semibold text-white hover:bg-accent-d">Accept</button>
        <button type="button" onClick={() => answer(false)} className="h-10 rounded-[6px] border border-heading px-5 font-body text-[15px] font-semibold text-heading hover:bg-soft">Reject</button>
      </div>
    </div>
  );
}

// the footer shows "Cookie settings" only while there is something to choose
export function CookieSettingsLink({ className }) {
  const id = useSettings()?.site?.ga4;
  if (!id) return null;
  return <><span className="text-white/50">|</span><button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT))}>Cookie settings</button></>;
}
