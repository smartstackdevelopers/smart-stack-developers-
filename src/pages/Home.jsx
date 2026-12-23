import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Counter, Reveal, TypeLines } from '../components/motion';
import Slider, { Dots } from '../components/Slider';
import Accordion from '../components/Accordion';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import ClientReviews from '../components/ClientReviews';
import { CardCta, SectionHead, Tile, TrustedRow } from '../components/ui';
import { COMMITMENTS, INSIGHTS, QUOTES, SERVICES, STORIES, TECH, TECH_TILES, U } from '../data/content';

const B = (f) => `/images/brand/${f}`;

/* Hero slides: background, two typed lines, colour of the second line */
const HERO = [
  { bg: U('1757466762489-52fea38071ad', 1800), lines: ['Smart Stack Builds', 'Websites That Sell'], c: 'text-hl' },
  { bg: B('ai-command-center.webp'), lines: ['Smart Stack Builds', 'AI That Works'], c: 'text-[#6dc49b]' },
  { bg: B('service-software.webp'), lines: ['Smart Stack Builds', 'Software You Own'], c: 'text-[#87c5ff]' },
];
const HERO_MS = 6500;

const SLIDES = [
  { k: 'Why Teams Choose Us', h: ['Senior-Led Delivery,', 'Shipped in Weeks'], stats: [['1:1', 'Senior lead on every project'], ['Weekly', 'Demos of deployable progress']], img: B('service-software.webp') },
  { k: 'You Own Everything', h: ['Your Code, Cloud and IP,', 'From Day One'], stats: [['100%', 'Code ownership, yours to keep'], ['Zero', 'Vendor lock-in']], img: B('case-svs-live.webp') },
  { k: 'AI With Oversight', h: ['AI That Handles', 'the Busywork'], stats: [['Human', 'Review on sensitive decisions'], ['Logged', 'Evaluation and a named owner']], img: B('ai-command-center.webp') },
];

const CAPS = SERVICES.map((s) => ({ title: s.short, body: `${s.line} ${s.outcome}`, img: s.img, thumb: s.thumb }));

// testimonial cards show the client's own project behind the quote
const QUOTE_IMG = [B('case-svs-live.webp'), B('service-software.webp')];

/* HOME HERO: full-screen slideshow copied from the reference motion:
   backgrounds dissolve over 1.1s with a slow 7s zoom-out, the headline fades (0.25s) and is
   typed again, the active dot shows a ring that fills over 6.5s, and the whole hero fades
   and lifts slightly as the page scrolls away from it. */
function HomeHero() {
  const [k, setK] = useState(0);          // background on top
  const [prev, setPrev] = useState(null); // background fading out underneath
  const [hk, setHk] = useState(0);        // headline being typed
  const [fading, setFading] = useState(false);
  const hero = useRef(null);

  const pick = useCallback((n) => {
    if (n === k) return;
    setPrev(k);
    setK(n);
    setFading(true);
    setTimeout(() => { setHk(n); setFading(false); }, 250);
    setTimeout(() => setPrev(null), 1100);
  }, [k]);

  useEffect(() => {
    const t = setTimeout(() => pick((k + 1) % HERO.length), HERO_MS);
    return () => clearTimeout(t);
  }, [k, pick]);

  // scroll "dissolve": written straight to a CSS variable, so scrolling never re-renders
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = hero.current;
        if (!el) return;
        const d = Math.min(Math.max(window.scrollY / el.offsetHeight, 0), 1);
        el.style.setProperty('--dissolve', d.toFixed(3));
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);

  const next = () => document.getElementById('after-hero')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section
      ref={hero}
      className="relative flex min-h-svh flex-col overflow-hidden bg-navy pt-20 text-white will-change-[opacity,transform] md:pt-24"
      style={{ opacity: 'calc(1 - var(--dissolve, 0) * .55)', transform: 'scale(calc(1 + var(--dissolve, 0) * .015))' }}
    >
      {/* slides */}
      <div className="absolute inset-0 isolate z-0">
        {HERO.map((s, n) => (n === k || n === prev) && (
          <div
            key={n}
            className={`absolute inset-0 overflow-hidden ${n === k ? 'z-[2]' : 'z-[1]'}`}
            style={{ animation: `${n === k ? 'fadeIn' : 'fadeOut'} 1.1s var(--ease-ref) both` }}
          >
            <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${s.bg})`, animation: 'kenBurns 7s var(--ease-ref) forwards' }} />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 z-[1] bg-[radial-gradient(58%_48%_at_50%_46%,#060c1899,#0000_70%),linear-gradient(#060c188c_0%,#060c182e_32%,#060c1880_100%)]" />
      {/* two soft glows drifting slowly, desktop only */}
      <span aria-hidden="true" className="pointer-events-none absolute top-[-140px] left-[6%] z-[1] h-[520px] w-[520px] opacity-50 mix-blend-screen max-md:hidden" style={{ animation: 'floatGlow 13s ease-in-out infinite' }}>
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#6c98c98c,transparent_70%)] blur-[90px]" />
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute right-[4%] bottom-[-200px] z-[1] h-[620px] w-[620px] opacity-50 mix-blend-screen max-md:hidden" style={{ animation: 'floatGlow 16s ease-in-out infinite reverse' }}>
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#0a76db80,transparent_70%)] blur-[90px]" />
      </span>

      <div
        className="relative z-[2] flex min-h-0 flex-1 flex-col"
        style={{ opacity: 'calc(1 - var(--dissolve, 0) * 1.3)', transform: 'translateY(calc(var(--dissolve, 0) * -26px))' }}
      >
        <div className="wrap flex flex-1 items-center">
          <div className="flex max-w-[1000px] flex-col items-start">
            <h1 className="enter enter-1 mb-6 inline-flex max-w-full border-l-4 border-accent bg-[#161e2b] px-3.5 py-2 text-[12px] font-semibold tracking-[-0.28px] md:px-5 md:py-2.5 md:text-[16px] md:tracking-[-0.32px]">
              London · Worldwide Delivery
            </h1>
            <p className={`max-w-full font-sans text-[45px] font-bold leading-none tracking-[-0.04em] transition-opacity duration-[250ms] md:text-[clamp(40px,6.5vw,80px)] ${fading ? 'opacity-0' : ''}`}>
              <TypeLines key={hk} lines={HERO[hk].lines} colors={['', HERO[hk].c]} hideCursor speed={60} />
            </p>
          </div>
        </div>
        <div className="wrap enter-fade pb-7">
          <Dots count={HERO.length} active={k} onPick={pick} duration={HERO_MS} tone="light" size={10} activeSize={20} border />
        </div>
        {/* vertical "scroll" cue with a dot running down the line */}
        <button type="button" onClick={next} aria-label="Scroll to next section" className="enter-fade absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3 [animation-delay:1s] max-md:hidden">
          <span className="rotate-180 text-[12px] font-medium uppercase tracking-[.25em] text-white/75 [writing-mode:vertical-rl]">scroll</span>
          <span className="relative h-16 w-px bg-white/20">
            <span className="absolute top-[-3.5px] left-1/2 -ml-[3.5px] h-[7px] w-[7px] rounded-full bg-[#87c5ff] shadow-[0_0_10px_2px_#87c5ff99]" style={{ animation: 'scrollDot 1.6s var(--ease-ref) infinite' }} />
          </span>
        </button>
      </div>

      <div className="wrap relative z-[2]">
        <TrustedRow label="Built with the tools we trust" items={TECH} />
      </div>
    </section>
  );
}

export default function Home() {
  const [cap, setCap] = useState(0);

  return (
    <>
      <HomeHero />

      {/* FEATURE SLIDER: 609fr / 528fr grid, 60px gap, the next slide slides in over the last */}
      <section id="after-hero" className="pt-[90px] lg:pt-[150px]">
        <div className="wrap">
          <Slider auto={6500}>
            {SLIDES.map((s) => (
              <div key={s.k} className="grid min-h-[395px] grid-cols-[minmax(0,1fr)] gap-7 bg-white py-2 md:grid-cols-[609fr_528fr] md:gap-4 lg:gap-[3.75rem] lg:px-[clamp(0px,3.5%,48px)]">
                <div className="flex flex-col justify-start gap-5">
                  <div className="w-fit border-l-4 border-accent bg-accent/[.08] px-3.5 py-2 text-[12px] font-semibold tracking-[-0.32px] text-accent md:px-5 md:py-2.5 md:text-[16px]">{s.k}</div>
                  <h2 className="text-[35px] font-semibold leading-none tracking-[-2px] text-black md:text-[44px]">{s.h[0]} <b className="font-semibold text-accent">{s.h[1]}</b></h2>
                  <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
                    {s.stats.map(([b, l]) => (
                      <div key={l} className="flex min-w-0 flex-col gap-[.7rem] border-l border-black pl-5">
                        <h3 className="text-[32px] font-semibold leading-none tracking-[-2px] text-black md:text-[40px]">{b}</h3>
                        <div className="text-[17px] leading-[1.4] text-black/80 md:text-[20px]">{l}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="group relative aspect-[4/3] self-start overflow-hidden">
                  <img loading="lazy" decoding="async" src={U(s.img, 1000)} alt="" className="zoom-img absolute inset-0 h-full w-full object-cover" />
                </div>
              </div>
            ))}
          </Slider>
        </div>
      </section>

      {/* WHY BAND: 100px padding, 85px counters on a 1px top rule */}
      <section className="mt-[72px] bg-[linear-gradient(to_bottom_right,#0a2472,#12379f,#1a56db)] text-white">
        <div className="wrap flex flex-col gap-12 py-20 lg:gap-[70px] lg:py-[100px]">
          <div className="flex flex-col gap-[11px]">
            <h2 className="text-[35px] font-semibold leading-none tracking-[-1.5px] md:text-[44px] md:tracking-[-2.8px]">Why Smart Stack</h2>
            <p className="max-w-[95ch] text-[18px] md:text-[22px]">Growth is the point. Better websites, search and campaigns that bring enquiries in, brand work that earns trust, and software and automation that remove repetitive tasks. You work with a senior team that cares about leads, revenue and time saved.</p>
          </div>
          <div className="grid grid-cols-2 gap-6 lg:flex lg:gap-5">
            {[[7, '', 'service disciplines under one roof'], [23, '', 'client sites and product builds in our portfolio'], [100, '%', 'code ownership for every client'], [1, ' day', 'to reply, from a senior engineer']].map(([n, s, l]) => (
              <div key={l} className="flex flex-col gap-2.5 border-t border-white/30 pt-4 lg:flex-1 lg:border-white">
                <span className="block text-[52px] font-semibold leading-none tracking-[-1.7px] md:text-[64px] lg:text-[85px]"><Counter to={n} suffix={s} /></span>
                <p className="max-w-[24ch] text-[17px] leading-[1.5] md:text-[20px] md:leading-7">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES: 528px image column, numbered list with one open row */}
      <section className="bg-white">
        <div className="wrap flex flex-col gap-10 py-[60px] md:py-20 lg:flex-row lg:items-start lg:gap-10 lg:py-[100px] xl:gap-14">
          <div className="group flex w-full shrink-0 flex-col overflow-hidden lg:w-[380px] xl:w-[528px]">
            <div className="mb-12 flex flex-col gap-2.5">
              <h2 className="text-[35px] font-semibold leading-[1.2] text-black md:text-[44px] md:leading-[55px]">Core Capabilities</h2>
              <p className="text-[18px] text-black">Seven services, one partner: strategy, build and growth under one roof.</p>
            </div>
            <div className="aspect-[4/3] overflow-hidden">
              <img key={cap} src={U(CAPS[cap].img, 1100)} alt="" className="zoom-img h-full w-full object-cover animate-fade-up" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <Accordion
              numbered
              onOpen={setCap}
              items={CAPS.map((c) => ({ title: c.title, body: c.body, extra: <img loading="lazy" decoding="async" src={U(c.thumb, 320)} alt="" className="zoom-img h-[149px] w-[155px] object-cover" /> }))}
            />
          </div>
        </div>
      </section>

      {/* TESTIMONIALS: 451px cards, quote panel fades in on hover over the client's project */}
      <section id="voices" className="bg-white">
        <div className="wrap flex flex-col gap-7 pb-[60px] md:gap-[38px] md:pb-20 lg:pb-[100px]">
          <h2 className="text-[35px] font-semibold leading-[1.2] tracking-[-0.64px] text-black md:text-[44px] md:leading-[55px] md:tracking-normal">What Our <b className="font-semibold text-accent">Clients</b> Say</h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {QUOTES.map((q, k) => (
              <figure key={q.a} tabIndex={0} className="group relative h-[451px] overflow-hidden bg-band">
                <img loading="lazy" decoding="async" src={QUOTE_IMG[k % QUOTE_IMG.length]} alt="" className="zoom-img h-full w-full object-cover object-top" />
                <div className="absolute inset-0 z-[1] bg-[#0d3f8ae0] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  <blockquote className="absolute inset-[55px_25px_110px_17px] overflow-hidden text-[16px] leading-[1.375] text-white">“{q.q}”</blockquote>
                </div>
                <figcaption className="absolute inset-x-0 bottom-0 z-[2] flex h-[88px] items-start justify-between gap-3 bg-black/70 p-5 backdrop-blur-[10px]">
                  <span className="flex min-w-0 flex-1 flex-col gap-2.5 font-body text-white">
                    <span className="text-[16px] font-medium leading-none tracking-[-0.2px]">{q.n}</span>
                    <span className="text-[14px]">{q.r}</span>
                  </span>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/40 text-[15px] font-semibold text-white">{q.a}</span>
                </figcaption>
              </figure>
            ))}
            <div className="flex h-[451px] flex-col justify-between bg-navy p-[35px] text-white">
              <div>
                <p className="text-[14px] font-semibold uppercase tracking-[1.4px] text-hl">Your turn</p>
                <h3 className="mt-4 text-[34px] font-semibold leading-[1.15] tracking-[-1.2px]">Your product could be next.</h3>
                <p className="mt-4 text-[18px] leading-[28px] text-white/80">Tell us what you are building: a website, mobile app, AI agent or internal tool.</p>
              </div>
              <Link to="/book" className="group inline-flex w-fit items-center gap-2 rounded-lg bg-accent px-5 py-3 text-[14px] font-semibold transition-colors duration-200 hover:bg-[#0969c3]">Book a strategy call <Icon name="arrow" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[3px]" /></Link>
            </div>
          </div>
          <ClientReviews />
        </div>
      </section>

      {/* SUCCESS STORIES BAND: 70px padding, 395px cards, every second card set 70px lower */}
      <section className="bg-band text-white">
        <div className="wrap flex flex-col gap-[50px] py-12 md:py-[60px] lg:py-[70px]">
          <SectionHead title="Our Success Stories, Building Change That Lasts" link="/success-stories" linkText="View all stories" light className="mb-0!" />
          <ul className="-mb-2 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] md:gap-5 [&::-webkit-scrollbar]:hidden">
            {[0, 1, 2, 3].map((n, k) => {
              const s = STORIES[n];
              return (
                <li key={n} className={`min-w-0 shrink-0 basis-[calc(100%-32px)] snap-start md:basis-[calc(50%-10px)] lg:basis-[calc(25%-15px)] ${k % 2 ? 'lg:pt-[70px]' : ''}`}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="group relative flex h-[395px] flex-col overflow-hidden bg-navy">
                    <div className="relative flex-1 overflow-hidden">
                      <img loading="lazy" decoding="async" src={U(s.img, 700)} alt="" className="zoom-img absolute inset-0 h-full w-full object-cover object-top" />
                      <div className="absolute top-[15px] left-4 z-[2] flex flex-wrap gap-1.5">
                        <span className="whitespace-nowrap rounded-[56px] bg-white px-3 py-1 font-body text-[13.15px] tracking-[-0.66px] text-black">{s.i}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-3.5 bg-[#fcfbfc] pt-[22px] pr-[26px] pb-[26px] pl-[25px] text-black">
                      <h3 className="line-clamp-2 text-[24.42px] font-semibold leading-[28.18px] tracking-[-1.22px]">{s.t}</h3>
                      <CardCta icon="ext" className="font-body text-[16.9px] font-light leading-[18.78px] tracking-[-0.68px]">Visit live site</CardCta>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* WHY TRUST: 155×122 badge tiles, 27px gaps */}
      <section className="pt-[60px] md:pt-[100px]">
        <div className="wrap flex flex-col gap-[49px]">
          <h2 className="text-[35px] font-semibold leading-[1.2] tracking-[-0.56px] text-black md:text-[44px] md:leading-[55px] md:tracking-normal">Why Growing Companies Trust Smart Stack</h2>
          <div className="flex flex-col gap-[53px]">
            <div className="flex flex-col gap-[35px]">
              <h3 className="text-[20px] font-medium leading-6 text-black md:text-[24px] md:leading-7 lg:text-[31.42px] lg:leading-[28.18px]">Technologies &amp; Platforms</h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-[27px] lg:grid-cols-6 xl:grid-cols-[repeat(6,155px)]">
                {TECH_TILES.map(([ic, t, s]) => <Tile key={t} icon={ic} title={t} sub={s} />)}
              </div>
            </div>
            <div className="flex flex-col gap-[35px]">
              <h3 className="text-[20px] font-medium leading-6 text-black md:text-[24px] md:leading-7 lg:text-[31.42px] lg:leading-[28.18px]">Our Commitments</h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-[27px] lg:grid-cols-6 xl:grid-cols-[repeat(6,155px)]">
                {COMMITMENTS.map(([ic, t, s]) => <Tile key={t} icon={ic} title={t} sub={s} />)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED INSIGHTS: three equal columns, 24px gap. On hover the image folds away
          and a navy-to-blue panel fades in behind white text with "Read more" */}
      <section className="py-[60px] md:py-[100px]">
        <div className="wrap flex flex-col gap-[30px]">
          <h2 className="text-[35px] font-semibold leading-[1.2] tracking-[-0.56px] text-[#0e1a2b] md:text-[44px] md:leading-[55px] md:tracking-normal">Featured Insights</h2>
          <div className="grid w-full gap-6 md:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))]">
            {INSIGHTS.slice(0, 3).map((s) => (
              <article key={s.t} className="group relative flex h-[562px] min-w-0 flex-col overflow-hidden border border-line bg-white">
                <div className="h-[185px] shrink-0 overflow-hidden border-b-[5px] border-accent bg-soft transition-[height] duration-300 ease-in-out group-hover:h-0 group-focus-within:h-0">
                  <img loading="lazy" decoding="async" src={U(s.img, 700)} alt="" className="h-full w-full object-cover" />
                </div>
                <div className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(#05193b,#0a76db)] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100" />
                <div className="relative z-[2] flex flex-1 flex-col gap-4 p-7 lg:p-[35px]">
                  <div className="flex min-h-0 flex-1 flex-col items-start gap-5">
                    <span className="inline-flex border-l-2 border-accent bg-[#eaf3ff] px-2.5 py-1 font-body text-[14px] font-semibold text-accent">{s.tp}</span>
                    <h3 className="line-clamp-3 text-[22px] font-semibold text-black transition-colors duration-300 group-hover:text-white group-focus-within:text-white">
                      <Link to="/insights" className="after:absolute after:inset-0 after:z-[3] focus-visible:outline-none">{s.t}</Link>
                    </h3>
                    <p className="line-clamp-3 font-body text-[15px] leading-5 text-black transition-colors duration-300 group-hover:text-white group-focus-within:text-white">{s.d}</p>
                    <span className="hidden items-center gap-2.5 font-body text-[18px] font-medium tracking-[-0.8px] text-white opacity-0 transition-opacity duration-300 group-hover:flex group-hover:opacity-100 group-focus-within:flex group-focus-within:opacity-100">Read more <Icon name="arrow" className="h-[18px] w-[18px]" strokeWidth={2} /></span>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2.5">
                    {s.tags.map((t) => <span key={t} className="whitespace-nowrap rounded border border-line bg-soft px-2.5 py-1 font-body text-[14px] text-muted transition-[color] duration-300 group-hover:font-bold group-hover:text-navy">{t}</span>)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Proposal />
    </>
  );
}
