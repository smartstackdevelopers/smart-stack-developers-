import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import Logo from './Logo';
import { MENU } from '../data/content';

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(null);
  const [mobile, setMobile] = useState(false);
  const [sub, setSub] = useState(null);
  const t = useRef();
  const loc = useLocation();

  useEffect(() => {
    // only flips a boolean, so React skips re-rendering while the value stays the same
    const on = () => setScrolled(window.scrollY > 30);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => { setMega(null); setMobile(false); setSub(null); }, [loc.pathname, loc.search, loc.hash]);
  useEffect(() => { document.body.style.overflow = mobile ? 'hidden' : ''; }, [mobile]);

  const [last, setLast] = useState('about'); // keeps panel content while it fades out
  const open = (k) => { clearTimeout(t.current); setMega(k); setLast(k); };
  const close = () => { t.current = setTimeout(() => setMega(null), 160); };
  const light = (scrolled || mega) && !mobile;

  return (
    <>
      {/* page dimmer behind the open mega menu; hovering it closes the menu */}
      <div
        aria-hidden="true"
        onMouseEnter={close}
        className={`hidden lg:block fixed inset-0 z-[190] bg-[#05193b]/35 transition-opacity duration-300 ease-out ${mega ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <header
        className={`fixed inset-x-0 top-0 z-[200] transition-[background-color,color,box-shadow] duration-300 ease-[var(--ease-ref)] ${
          mega && !mobile
            ? 'bg-[#f6f7fa] text-[#0d1b2a]'
            : light
              ? 'bg-white/[.94] text-[#0d1b2a] backdrop-blur-[24px] backdrop-saturate-200 [box-shadow:0_8px_30px_#0000001f,inset_0_-1px_0_#0d1b2a14]'
              : mobile ? 'bg-navy text-white' : 'text-white'
        }`}
      >
        <div className="wrap relative flex items-center justify-between h-[76px] gap-5 lg:px-16!">
          <Link to="/" aria-label="Smart Stack Developers home" className="group shrink-0">
            <span className="block transition-transform duration-300 ease-[var(--ease-ref)] group-hover:scale-[1.04]"><Logo light={!light} /></span>
          </Link>

          {/* desktop nav: centred on the page, Contact button on the right */}
          <nav className="hidden lg:flex items-center gap-[clamp(1rem,2.2vw,2.5rem)] lg:mx-auto xl:absolute xl:left-1/2 xl:-translate-x-1/2">
            {MENU.map((m) => (
              <Link
                key={m.k}
                to={m.h}
                onMouseEnter={() => open(m.k)}
                onMouseLeave={close}
                className={`relative flex items-center gap-1.5 py-[27px] text-[16px] leading-[21px] whitespace-nowrap transition-colors duration-200 ${
                  mega === m.k ? 'font-semibold' : 'font-medium'
                } ${mega === m.k || loc.pathname === m.h ? (light ? 'text-accent' : 'text-[#87c5ff]') : light ? 'hover:text-accent' : 'hover:text-[#87c5ff]'}`}
              >
                {m.t}
                <Icon name="down" className={`w-3.5 h-3.5 transition-transform duration-[250ms] ease-[var(--ease-ref)] ${mega === m.k ? 'rotate-180' : ''}`} strokeWidth={2} />
                {/* underline marks the open menu only, it does not follow the hover */}
                <span className={`absolute left-0 right-0 bottom-[16px] h-[3px] rounded-[2px] bg-current origin-left transition-[opacity,transform] duration-[250ms] ease-[var(--ease-ref)] ${mega === m.k ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0'}`} />
              </Link>
            ))}
          </nav>
          <Link to="/contact" className="group hidden lg:inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-lg bg-accent px-5 py-3 text-[14px] font-semibold leading-[18px] text-white transition-[background-color,transform,box-shadow] duration-[250ms] ease-[var(--ease-ref)] hover:-translate-y-0.5 hover:bg-[#0e8bff] hover:shadow-[0_10px_24px_#0a76db59] active:translate-y-0">
            Contact Us <Icon name="arrow" className="w-4 h-4 transition-transform duration-200 ease-[var(--ease-ref)] group-hover:translate-x-[3px]" strokeWidth={2} />
          </Link>

          <button className="lg:hidden grid place-items-center w-11 h-11" aria-label="Menu" onClick={() => setMobile((v) => !v)}>
            <span className="relative block w-6 h-0.5 bg-current transition-[background-color] duration-300" style={mobile ? { background: 'transparent' } : {}}>
              <span className={`absolute left-0 w-6 h-0.5 bg-current transition-[top,transform] duration-300 ease-[var(--ease-ref)] ${mobile ? 'top-0 rotate-45' : '-top-2'}`} />
              <span className={`absolute left-0 w-6 h-0.5 bg-current transition-[top,transform] duration-300 ease-[var(--ease-ref)] ${mobile ? 'top-0 -rotate-45' : 'top-2'}`} />
            </span>
          </button>
        </div>

        {/* mega menu: solid panel joined to the header; it opens downwards with clip-path,
            so no gap or see-through strip ever shows the hero behind it */}
        <div
          onMouseEnter={() => clearTimeout(t.current)}
          onMouseLeave={close}
          className={`hidden lg:block absolute inset-x-0 top-full overflow-hidden bg-[#f6f7fa] text-[#0d1b2a] [box-shadow:0_20px_40px_#0000002e,inset_0_-1px_0_#0d1b2a14] transition-[clip-path,visibility] duration-[350ms] ease-[var(--ease-ref)] ${mega ? 'visible [clip-path:inset(0_0_-60px_0)]' : 'invisible [clip-path:inset(0_0_100%_0)]'}`}
        >
          <div className={`wrap lg:px-16! relative grid grid-cols-[300px_minmax(0,1fr)] gap-16 py-10 transition-opacity duration-[250ms] ease-[var(--ease-ref)] ${mega ? 'opacity-100' : 'opacity-0'}`}>
            {/* soft blue glow in the top-right corner of the panel */}
            <span aria-hidden="true" className="pointer-events-none absolute -top-[120px] -right-20 h-[320px] w-[480px] bg-[radial-gradient(closest-side,#0a76db1f,transparent)]" />
            <div className="relative flex flex-col gap-1">
              {MENU.map((m) => (
                <Link key={m.k} to={m.h} onMouseEnter={() => open(m.k)} className={`group flex items-center justify-between gap-2 rounded-[10px] px-4 py-[13px] transition-colors duration-[180ms] ${mega === m.k ? 'bg-[#b5d6f4]' : 'hover:bg-[#0d1b2a0d]'}`}>
                  <span>
                    <b className={`block text-[17px] leading-[22px] ${mega === m.k ? 'font-bold text-accent' : 'font-semibold'}`}>{m.t}</b>
                    <small className="text-[13px] leading-[17px] text-[#0d1b2a]/50">{m.s}</small>
                  </span>
                  <Icon name="right" className={`h-[18px] w-[18px] shrink-0 text-accent transition-transform duration-200 ease-[var(--ease-ref)] group-hover:translate-x-[3px] ${mega === m.k ? 'translate-x-[3px]' : ''}`} strokeWidth={2} />
                </Link>
              ))}
            </div>
            {MENU.filter((m) => m.k === (mega || last)).map((m) => (
              <div key={m.k} className="relative grid grid-cols-2 gap-x-10 gap-y-1.5 content-start animate-fade-up">
                {m.items.map(([ic, title, desc, href]) => (
                  <Link key={title} to={href} className="group flex items-start gap-3.5 rounded-lg p-3 transition-colors duration-150 hover:bg-[#0d1b2a0d]">
                    <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-lg border border-[#e9ebef] bg-white/85 text-accent transition-colors duration-150 group-hover:border-accent group-hover:bg-accent group-hover:text-white"><Icon name={ic} className="h-[18px] w-[18px]" /></span>
                    <span className="flex min-w-0 flex-col gap-0.5"><strong className="block text-[16px] font-bold leading-[1.3]">{title}</strong><small className="block text-[13.5px] leading-[1.45] text-[#0d1b2a8c]">{desc}</small></span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* mobile nav */}
        <nav className={`lg:hidden fixed inset-x-0 top-[76px] bottom-0 overflow-auto bg-navy text-white px-[5%] pt-3 pb-8 transition-transform duration-[400ms] ease-[var(--ease-ref)] ${mobile ? 'translate-x-0' : 'translate-x-full'}`}>
          {MENU.map((m) => (
            <div key={m.k} className="border-b border-navy-line">
              <button aria-expanded={sub === m.k} onClick={() => setSub(sub === m.k ? null : m.k)} className={`w-full flex justify-between items-center py-4 text-[1.02rem] font-medium transition-colors duration-200 hover:text-[#3b91e2] ${sub === m.k ? 'text-[#3b91e2]' : ''}`}>
                {m.t}<Icon name="down" className={`w-4 h-4 transition-transform duration-[250ms] ease-[var(--ease-ref)] ${sub === m.k ? 'rotate-180' : ''}`} strokeWidth={2} />
              </button>
              {/* panel opens with grid rows, 0.3s */}
              <div className={`grid transition-[grid-template-rows] duration-300 ease-[var(--ease-ref)] ${sub === m.k ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="min-h-0 overflow-hidden">
                  <div className="pb-3 pl-3">
                    <Link to={m.h} className="block py-2 text-muted-dark transition-colors hover:text-white">{m.t} overview</Link>
                    {m.items.map(([, title, , href]) => <Link key={title} to={href} className="block py-2 text-muted-dark transition-colors hover:text-white">{title}</Link>)}
                  </div>
                </div>
              </div>
            </div>
          ))}
          <Link to="/contact" className="mt-6 flex justify-center items-center gap-2 rounded-lg bg-accent px-5 py-3 text-[14px] font-semibold">Contact Us <Icon name="arrow" className="w-4 h-4" /></Link>
        </nav>
      </header>
    </>
  );
}
