import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { useSettings } from '../data/live';
import { track } from '../data/visit';

/* The short notice at the bottom of the site and the WhatsApp chat button, both switched on
   in the admin (Settings → Website notice and WhatsApp). Presses are counted by name only. */
export default function SiteExtras() {
  const s = useSettings()?.site || {};
  const [hidden, setHidden] = useState(false);

  // taps on phone numbers and email addresses anywhere on the site
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="tel:"], a[href^="mailto:"]');
      if (a) track(a.getAttribute('href').startsWith('tel:') ? 'phone' : 'email');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const inside = s.announceLink?.startsWith('/');
  return (
    <>
      {s.announce && !hidden && (
        <div role="region" aria-label="Notice" className="fixed bottom-4 left-4 right-[76px] z-[140] flex items-center gap-3 rounded-xl bg-navy px-4 py-3 text-white shadow-form sm:right-auto sm:max-w-[560px]">
          <Icon name="zap" className="h-5 w-5 shrink-0 text-hl" />
          <p className="min-w-0 flex-1 font-body text-[14px] leading-5">
            {s.announce}
            {s.announceLink && (inside
              ? <Link to={s.announceLink} onClick={() => track('announce')} className="ml-2 font-semibold text-hl underline-offset-2 hover:underline">Find out more →</Link>
              : <a href={s.announceLink} target="_blank" rel="noopener noreferrer" onClick={() => track('announce')} className="ml-2 font-semibold text-hl underline-offset-2 hover:underline">Find out more →</a>)}
          </p>
          <button type="button" onClick={() => setHidden(true)} aria-label="Close the notice" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      )}
      {s.whatsapp && (
        <a href={s.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp')} aria-label="Chat with us on WhatsApp"
          className="fixed right-5 bottom-[76px] z-[150] grid h-12 w-12 place-items-center rounded-full bg-[#25d366] text-white shadow-form transition-transform hover:scale-105">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z" /></svg>
        </a>
      )}
    </>
  );
}
