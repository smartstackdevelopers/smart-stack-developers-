import { Reveal, TypeLines } from '../components/motion';
import Slider from '../components/Slider';
import Accordion from '../components/Accordion';
import Icon from '../components/Icon';
import Faq from '../components/Faq';
import Proposal from '../components/Proposal';
import TrustBand from '../components/TrustBand';
import { Btn, Kicker } from '../components/ui';
import { U } from '../data/content';

/* Copy from smartstackdevelopers.com/about */
const OPERATE = [
  ['Why We Exist: Growth Is the Point', 'A lot of the businesses we speak to are good at what they do but thin on new work. The website has not kept up, marketing is inconsistent, and too much time goes into admin instead of sales. We take on those problems directly.', [['Better websites', 'Sites and landing pages meant to generate business, not just look polished.'], ['Enquiries coming in', 'Search and campaigns that reach people already looking for your services.'], ['Less admin', 'Software and automation that remove repetitive tasks.']], '/images/brand/service-software.webp'],
  ['Where We Help Most', 'More visibility, more enquiries, or less operational drag. We take on the work that moves those numbers, with a senior team that cares about leads, revenue and time saved.', [['More enquiries', 'When leads are slow, the website is often the first place to fix.'], ['Search visibility', 'SEO and content delivered globally from our London office.'], ['Clearer marketing', 'Campaigns, social and brand work that state your offer plainly.']], '/images/brand/case-cssg.webp'],
];
// Card colours measured on the reference "Core Values" grid
const VALUES = [
  ['Outcomes Over Output', 'We judge work by the business result it creates, not the volume of tasks completed.', 'target', 'bg-tint text-navy', 'bg-accent text-white', 'text-heading'],
  ['Craft-First Engineering', 'Good software is deliberate in structure and detail. It is not decoration added at the end.', 'code', 'bg-navy text-white', 'bg-white/15 text-white', 'text-white/75'],
  ['Partnership, Not Vendor', 'We work inside your goals, not around them. The relationship should feel like an extension of your team.', 'users', 'bg-accent text-white', 'bg-white/20 text-white', 'text-white/85'],
  ['AI as Leverage', 'AI supports our senior engineers. It does not replace the people accountable for the work.', 'cpu', 'bg-navy text-white', 'bg-white/15 text-white', 'text-white/75'],
];
const STORY = [
  ['2021', 'Founded', 'Started as a small studio building websites and internal tools for growing businesses.'],
  ['2022', 'Early client work', 'Delivered products across fintech, health and B2B software.'],
  ['2023', 'Automation practice', 'Added production AI workflows and business automations to client delivery.'],
  ['2024', 'Global team', 'Expanded to senior specialists working across multiple countries and timezones.'],
  ['2025', 'Full-stack delivery', 'Websites, software, SEO, marketing, QA and brand work under one roof.'],
  ['2026', 'Today', 'Serving clients worldwide from our London studio.'],
];
const PRINCIPLES = [
  ['01', 'Weekly demos', 'Deployable progress each week. We report what shipped, not what is in progress.'],
  ['02', 'Small senior pods', 'Three to five experienced people on a project. Fewer handoffs, faster decisions.'],
  ['03', 'You own everything', 'Code, cloud and IP transfer to you from the start. No vendor lock-in.'],
  ['04', 'AI with oversight', 'Where we use AI, there is evaluation, logging and a named person accountable for the result.'],
];
const FAQ = {
  left: [
    { title: 'Where is Smart Stack based?', body: 'Our HQ is at 86-90 Paul Street, London EC2A 4NE. Delivery is remote-first, with a senior team working across timezones.' },
    { title: 'Who will work on my project?', body: 'A small senior pod of three to five experienced people, with one senior lead you speak to directly. No sales handoffs.' },
  ],
  right: [
    { title: 'Do we own the code?', body: 'Yes. Code, cloud and IP transfer to you from the start. There is no vendor lock-in.' },
    { title: 'How do projects usually start?', body: 'With a free 30-minute strategy call. You leave with a clear plan, or an honest answer if we are not the right fit.' },
  ],
};

export default function About() {
  return (
    <>
      {/* HERO: 850px, 60px/600 headline, Nunito 20/32 copy, 14×24 button */}
      <section className="relative isolate flex items-center overflow-hidden bg-navy pt-[130px] pb-16 lg:min-h-[min(850px,100svh)] lg:pt-[76px] lg:pb-10 text-white">
        <div className="absolute inset-0 -z-10 bg-cover bg-center opacity-45" style={{ backgroundImage: `url(${U('1521737604893-d14cc237f11d', 1800)})` }}>
          <div className="absolute inset-0 bg-gradient-to-r from-navy from-30% to-navy/30" />
        </div>
        <div className="wrap">
          <h1 className="text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-none tracking-[-2px]"><TypeLines lines={['We Help Businesses', 'Grow and Get Found']} colors={['', 'text-hl']} /></h1>
          <p className="enter enter-2 mt-6 max-w-[56ch] text-[20px] leading-8">Smart Stack Developers builds websites, SEO, marketing, AI and software for businesses worldwide, from our studio in London.</p>
          <div className="enter enter-3 mt-10 flex flex-wrap gap-3"><Btn to="/contact" className="py-[14px]! px-6!">Book a strategy call</Btn><Btn to="/what-we-do" variant="ghost" className="py-[14px]! px-6!">View services</Btn></div>
        </div>
      </section>

      {/* HOW WE OPERATE */}
      <section className="pt-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px] text-black">How We Operate</h2></Reveal>
          <Reveal>
            <Slider auto={8000}>
              {OPERATE.map(([h, p, items, img]) => (
                <div key={h} className="grid min-h-[560px] bg-soft-2 md:grid-cols-[1fr_498px]">
                  <div className="p-8 md:p-[60px]">
                    <h3 className="text-[clamp(1.5rem,2.2vw,1.875rem)] font-medium leading-[1.3] text-heading">{h}</h3>
                    <p className="mt-[30px] text-[20px] leading-8 text-heading">{p}</p>
                    <div className="mt-[30px]"><Accordion size="sm" items={items.map(([title, body]) => ({ title, body }))} /></div>
                  </div>
                  <div className="relative min-h-[260px]">
                    <img loading="lazy" decoding="async" src={U(img, 1000)} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
                    <div className="absolute inset-0 bg-[rgba(3,13,28,.35)]" />
                  </div>
                </div>
              ))}
            </Slider>
          </Reveal>
        </div>
      </section>

      {/* VALUES: 397×320 square cards, 32px padding, 20px gaps, 3 + 2 layout */}
      <section id="values" className="pt-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px] text-black">What We Believe About Good Software</h2></Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(([h, p, ic, bg, ib, pc], k) => (
              <Reveal key={h} delay={k % 4} as="article" className={`flex min-h-[320px] flex-col justify-between p-8 ${bg}`}>
                <div><h3 className="text-[22px] font-semibold leading-[28.6px]">{h}</h3><p className={`mt-4 text-[18px] leading-[28.8px] ${pc}`}>{p}</p></div>
                <span className={`mt-6 grid h-14 w-14 place-items-center rounded-xl ${ib}`}><Icon name={ic} className="h-6 w-6" /></span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* OUR STORY: timeline 2021 to today */}
      <section id="story" className="mt-[90px] bg-tint py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[50px] text-black">How the Studio Has Grown</h2></Reveal>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {STORY.map(([y, t, d], k) => (
              <Reveal key={y} as="li" delay={k % 3} className="border-t-[3px] border-accent bg-white p-6">
                <span className="text-[30px] font-semibold leading-none tracking-[-1px] text-accent">{y}</span>
                <h3 className="mt-4 text-[18px] font-semibold leading-6 text-heading">{t}</h3>
                <p className="mt-2 text-[15px] leading-[22px] text-[#4a5668]">{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* OPERATING PRINCIPLES */}
      <section id="principles" className="py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px] text-black">The Rules We Actually Follow</h2></Reveal>
          <div className="grid gap-x-[60px] md:grid-cols-2">
            {PRINCIPLES.map(([n, t, d]) => (
              <Reveal key={n} className="flex gap-6 border-b-[0.67px] border-line py-7">
                <span className="text-[30px] font-medium leading-none text-[#a2a2a2]">{n}</span>
                <div><h3 className="text-[22px] font-semibold leading-[28.6px] text-heading">{t}</h3><p className="mt-2 text-[18px] leading-[28.8px] text-heading">{d}</p></div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <TrustBand id="commitments" sub="Promises we put in writing for every client." />

      {/* JOIN THE TEAM */}
      <section id="join" className="py-[90px]">
        <div className="wrap grid items-center gap-14 lg:grid-cols-2">
          <Reveal className="aspect-[4/3] overflow-hidden"><img loading="lazy" decoding="async" src={U('1522071820081-009f0129c71c', 1100)} alt="" className="h-full w-full object-cover" /></Reveal>
          <Reveal delay={1}>
            <Kicker>Join the Network</Kicker>
            <h2 className="h-sec mt-4 text-black">Want to Join the Team?</h2>
            <p className="mt-4 text-[18px] leading-[28.8px] text-heading">We hire senior people who care about the quality of the work. Developers, marketers, designers, QA specialists, SEO consultants and delivery leads can apply to join client work worldwide.</p>
            <Btn to="/careers" className="mt-7" arrow>Apply now</Btn>
          </Reveal>
        </div>
      </section>

      <Faq {...FAQ} />
      <Proposal />
    </>
  );
}
