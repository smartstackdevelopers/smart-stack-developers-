import { Link } from 'react-router-dom';
import { Reveal, TypeLines } from '../components/motion';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Badge, Btn, CardCta, Hero, Kicker, Pills, Tile } from '../components/ui';
import { SERVICES, TECH_TILES, U } from '../data/content';

export default function WhatWeDo() {
  return (
    <>
      <Hero>
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div>
            <div className="enter enter-1"><Badge>Our Services</Badge></div>
            <h1 className="mt-3 mb-6 text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-2px]"><TypeLines lines={['What We Deliver for', 'Growing Businesses']} colors={['', 'text-hl']} /></h1>
            <p className="enter enter-2 mb-8 max-w-[58ch] text-[20px] leading-8 text-white/90">AI automation, websites, custom software, SEO, marketing, QA testing and brand design from one senior team based in London.</p>
            <div className="enter enter-3 flex flex-wrap gap-3"><Btn to="/contact" arrow>Book a strategy call</Btn><Btn to="/success-stories" variant="ghost">View work</Btn></div>
          </div>
          <Reveal className="enter enter-4 group relative aspect-[4/3] overflow-hidden">
            <img src="/images/brand/service-software.webp" alt="Senior engineer reviewing a software build" className="h-full w-full object-cover" />
          </Reveal>
        </div>
      </Hero>

      {/* quick index of the seven services */}
      <section className="pt-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec text-black">Seven Services. One Partner.</h2></Reveal>
          <Reveal><p className="mt-2.5 max-w-[80ch] text-[18px] leading-7 text-black">From AI automation to brand and print: strategy, build and growth under one roof.</p></Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((s, k) => (
              <Reveal key={s.id} delay={k % 4}>
                <Link to={`/services/${s.id}`} className="group flex h-full flex-col rounded-xl border-[0.67px] border-line bg-white p-6 shadow-card transition-colors hover:border-accent">
                  <span className="font-body text-[14px] font-semibold text-accent">{s.n} / 07</span>
                  <h3 className="mt-3 text-[20px] font-semibold leading-[26px] text-heading">{s.t}</h3>
                  <p className="mt-2 text-[15px] leading-[22px] text-[#4a5668]">{s.line}</p>
                  <span className="mt-auto pt-5 text-[14px] font-semibold text-accent"><CardCta>View service</CardCta></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {SERVICES.map((s, n) => (
        <section key={s.id} id={s.id} className={`py-[90px] ${n % 2 ? '' : 'bg-soft'} ${n === 0 ? 'mt-[90px]' : ''}`}>
          <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-10 md:gap-14 lg:grid-cols-2">
            <Reveal className={`aspect-[4/3] overflow-hidden ${n % 2 ? 'lg:order-2' : ''}`}><img loading="lazy" src={U(s.img, 1100)} alt="" className="h-full w-full object-cover object-top" /></Reveal>
            <Reveal delay={1}>
              <Kicker>{s.n} · {s.short}</Kicker>
              <h2 className="h-sec my-4 text-current">{s.t}</h2>
              <p className="mb-6 text-[18px] leading-[28.8px] text-heading">{s.p}</p>
              <ul className="mb-6 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {s.get.map((g) => <li key={g} className="flex items-center gap-2.5 text-[16px] font-semibold text-heading"><Icon name="check" className="h-4 w-4 shrink-0 text-accent" strokeWidth={2.2} />{g}</li>)}
              </ul>
              <Pills items={s.stack} />
              <p className="mt-6 border-l-[3px] border-accent pl-4 text-[17px] italic leading-[26px] text-heading">{s.outcome}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Btn to={`/services/${s.id}`} arrow>Explore {s.short}</Btn>
                <Btn to="/contact" variant="outline">Book a call</Btn>
              </div>
            </Reveal>
          </div>
        </section>
      ))}

      <section id="technologies" className="py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px]">Tools We Use</h2></Reveal>
          <Reveal className="grid grid-cols-2 gap-4 sm:gap-[27px] sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-[repeat(6,155px)]">
            {TECH_TILES.map(([ic, t, s]) => <Tile key={t} icon={ic} title={t} sub={s} />)}
          </Reveal>
        </div>
      </section>
      <Proposal />
    </>
  );
}
