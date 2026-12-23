import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import Logo from './Logo';
import NewsletterSignup from './NewsletterSignup';
import { CookieSettingsLink } from './Consent';
import TechLogo, { brandColor, FOOTER_STACK } from './TechLogo';
import { CO, SERVICES } from '../data/content';

const COLS = [
  ['Services', SERVICES.map((s) => [s.short, `/services/${s.id}`])],
  ['Studio', [['Work', '/success-stories'], ['About', '/about'], ['How We Work', '/how-we-work'], ['Insights', '/insights'], ['Events', '/events'], ['Cost Calculator', '/cost-calculator'], ['Contact', '/contact'], ['Join the Network', '/careers'], ['Partner Programme', '/partners']]],
];

export default function Footer() {
  const [top, setTop] = useState(false);
  useEffect(() => {
    const on = () => setTop(window.scrollY > 700);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <>
      <footer className="relative isolate overflow-hidden bg-foot py-[50px] text-white">
        {/* soft colour glows, as on the reference footer */}
        <span className="pointer-events-none absolute -top-28 left-[27%] -z-10 h-[277px] w-[277px] rounded-full bg-accent opacity-40 blur-[120px]" />
        <span className="pointer-events-none absolute right-0 top-[36%] -z-10 h-[625px] w-[625px] rounded-full bg-[#3b3fc4] opacity-30 blur-[160px]" />
        <div className="wrap">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div>
              <Link to="/" aria-label="Smart Stack Developers home"><Logo size="lg" /></Link>
              <p className="mt-7 font-sans text-[clamp(1.9rem,3.15vw,2.67rem)] font-normal leading-[1.3] tracking-[-2px] text-white">If You Have an <b className="font-bold text-hl">Idea</b>,<br />We Can <b className="font-bold text-hl">Stack</b> It Up</p>
              <NewsletterSignup />
            </div>
            <nav className="grid grid-cols-2 gap-x-14 gap-y-8 sm:grid-cols-3">
              {COLS.map(([h, links]) => (
                <div key={h}>
                  <h3 className="mb-2.5 text-[18px] font-bold leading-5 text-white">{h}</h3>
                  <ul>
                    {links.map(([t, to]) => <li key={t} className="font-sans"><Link to={to} className="block py-[5px] text-[14.5px] leading-[19px] text-white underline-offset-2 hover:underline">{t}</Link></li>)}
                  </ul>
                </div>
              ))}
              <div>
                <h3 className="mb-2.5 text-[18px] font-bold leading-5 text-white">Get in Touch</h3>
                <ul className="font-sans text-[14.5px] leading-[19px]">
                  <li><a href={`mailto:${CO.email}`} className="block py-[5px] underline-offset-2 hover:underline">{CO.email}</a></li>
                  <li><a href={`tel:${CO.tel}`} className="block py-[5px] underline-offset-2 hover:underline">{CO.phone}</a></li>
                  <li><Link to="/book" className="block py-[5px] underline-offset-2 hover:underline">Book a strategy call</Link></li>
                  <li><a href={CO.whatsapp} target="_blank" rel="noopener noreferrer" className="block py-[5px] underline-offset-2 hover:underline">WhatsApp community</a></li>
                </ul>
              </div>
            </nav>
          </div>

          <h3 className="mt-14 mb-[18px] text-[21.8px] font-bold leading-[27px] tracking-[-0.44px] text-[#fbfaf2]">Our Office</h3>
          <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            <li className="font-sans">
              <h4 className="mb-3.5 text-[20px] font-bold leading-[27px] tracking-[-0.4px] text-[#fbfaf2]">London HQ</h4>
              <span className="mb-1.5 flex gap-2.5 text-[14.5px] leading-[22.7px] text-muted-dark"><Icon name="phone" className="mt-1 h-3.5 w-3.5 shrink-0" />{CO.phone}</span>
              <span className="flex gap-2.5 text-[14.5px] leading-[22.7px] text-muted-dark"><Icon name="pin" className="mt-1 h-3.5 w-3.5 shrink-0" /><span>{CO.address.map((l) => <span key={l} className="block">{l}</span>)}</span></span>
            </li>
            <li className="font-sans">
              <h4 className="mb-3.5 text-[20px] font-bold leading-[27px] tracking-[-0.4px] text-[#fbfaf2]">Worldwide Delivery</h4>
              <span className="flex gap-2.5 text-[14.5px] leading-[22.7px] text-muted-dark"><Icon name="globe" className="mt-1 h-3.5 w-3.5 shrink-0" />Remote-first team across timezones. GMT · UTC+0.</span>
            </li>
            <li className="font-sans">
              <h4 className="mb-3.5 text-[20px] font-bold leading-[27px] tracking-[-0.4px] text-[#fbfaf2]">Registered Company</h4>
              <span className="flex gap-2.5 text-[14.5px] leading-[22.7px] text-muted-dark"><Icon name="file" className="mt-1 h-3.5 w-3.5 shrink-0" /><span>{CO.legal}<br />Company no. {CO.number}<br />England &amp; Wales</span></span>
            </li>
          </ul>

          <h3 className="mt-14 mb-[18px] text-[21.8px] font-bold leading-[27px] tracking-[-0.44px] text-[#fbfaf2]">Technologies We Build With</h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3 sm:flex sm:flex-wrap sm:gap-4">
            {FOOTER_STACK.map((t) => (
              <li key={t} style={{ '--brand': brandColor(t) }} className="group flex h-[96px] flex-col items-center justify-center gap-2.5 rounded-lg bg-navy-3 px-3 text-center font-sans text-[13px] font-semibold leading-4 text-white transition-colors duration-300 hover:bg-[#1c2d4a] sm:h-[109px] sm:w-[141px]">
                <TechLogo name={t} className="h-8 w-8 text-white transition-[color,transform] duration-300 group-hover:scale-110 group-hover:text-[var(--brand)]" title="" />
                {t}
              </li>
            ))}
          </ul>

          <div className="mt-11 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <a href={`mailto:${CO.email}`} className="flex items-center gap-2.5 text-[14.85px] underline-offset-2 hover:underline"><Icon name="mail" className="h-4 w-4" />{CO.email}</a>
            <a href={CO.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 rounded-full border-[1.33px] border-white/80 px-4 py-2 text-[14px] font-semibold transition-colors hover:bg-white hover:text-foot"><Icon name="msg" className="h-4 w-4" />Join our WhatsApp community</a>
          </div>
          <div className="mt-5 flex flex-wrap justify-between gap-3 border-t-[0.67px] border-[#586572] pt-2.5 text-[15.4px]">
            <nav className="flex gap-3 text-[14px]"><Link to="/privacy" className="underline-offset-2 hover:underline">Privacy Policy</Link><span className="text-white/50">|</span><Link to="/security" className="underline-offset-2 hover:underline">Security Policy</Link><span className="text-white/50">|</span><Link to="/cookies" className="underline-offset-2 hover:underline">Cookie Policy</Link><CookieSettingsLink className="underline-offset-2 hover:underline" /></nav>
            <span>© {new Date().getFullYear()} {CO.legal} · {CO.number} · England &amp; Wales</span>
          </div>
        </div>
      </footer>
      <button
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className={`fixed right-5 bottom-5 z-[150] grid h-11 w-11 place-items-center rounded-full bg-accent text-white transition duration-300 ${top ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-5'}`}
      >
        <Icon name="up" className="h-5 w-5" strokeWidth={2} />
      </button>
    </>
  );
}
