import { useState } from 'react';
import { Reveal, TypeLines } from '../components/motion';
import Slider from '../components/Slider';
import Icon from '../components/Icon';
import Faq from '../components/Faq';
import Proposal from '../components/Proposal';
import TrustBand from '../components/TrustBand';
import { Btn, Tile } from '../components/ui';
import { U } from '../data/content';

/* Operating principles and delivery process, from smartstackdevelopers.com */
const METHOD = [
  ['Weekly Demos', 'Deployable progress each week. We report what shipped, not what is in progress, so you always know where the project stands.', '/images/brand/case-svs-live.webp'],
  ['Small Senior Pods', 'Three to five experienced people on a project, with a senior lead you speak to directly. Fewer handoffs, faster decisions.', '/images/brand/service-software.webp'],
  ['You Own Everything', 'Code, cloud and IP transfer to you from the start. No vendor lock-in, and documentation you can hand to any team.', '/images/brand/case-anchor.webp'],
  ['AI With Oversight', 'Where we use AI, there is evaluation, logging and a named person accountable for the result. People stay in control of sensitive decisions.', '/images/brand/ai-command-center.webp'],
];
const IND = [
  ['heart', 'Healthcare', 'Care services sites, clinic voice agents and practice systems, explained with clarity and dignity.', ['Care Websites', 'Voice Triage', 'Booking', 'Recalls', 'Accessibility'], '/images/brand/case-completecare.webp', 'Healthcare'],
  ['cart', 'Automotive', 'Premium sites with AI quotes and DVLA lookup, plus hire desks and customer rental apps.', ['AI Quotes', 'Reg Lookup', 'Fleet Ops', 'Bookings', 'Mobile Apps'], '/images/brand/case-svs.webp', 'Automotive'],
  ['globe', 'Property & Housing', 'Lettings sites, tenant self-serve apps and buyer qualification agents that save hours every week.', ['Listings UX', 'Tenant App', 'Lead Qualify', 'Repairs', 'CRM Sync'], '/images/brand/case-anchor.webp', 'Housing'],
  ['plane', 'Hospitality', 'Restaurant brands with online booking and lightweight hotel systems sized for boutique properties.', ['Table Booking', 'Menus CMS', 'Room Status', 'Housekeeping', 'Channels'], '1504150558240-0b4fd8946624', 'Hospitality'],
  ['layers', 'Logistics & Field Ops', 'Dispatch agents, engineer job apps and EV charging consoles for teams that work on the move.', ['AI Dispatch', 'Offline App', 'Photo Proof', 'Maps', 'Scheduling'], '/images/brand/demo-fleet.webp', 'Logistics'],
];
const MODELS = [['zap', 'Discovery Sprint', 'From £8k, scope and plan'], ['target', 'Full Build', '£15k to £75k+'], ['refresh', 'Ongoing Retainer', 'Growth, SEO and care'], ['users', 'Senior Pod', 'Three to five people']];

export const FAQ_WORK = {
  left: [
    { title: 'How long until we can start?', body: 'Most engagements start within five business days. Discovery sprints can often begin the same week if the brief is clear.' },
    { title: 'What size projects do you take?', body: 'From £8k sprints to £75k+ builds and ongoing retainers. If the scope is smaller, we will refer you to someone suitable.' },
    { title: 'Can you redesign our existing website?', body: 'Yes. We review the current site, preserve useful content and search equity, improve the structure and plan a staged migration where appropriate.' },
  ],
  right: [
    { title: 'Can you support distributed teams remotely?', body: 'Yes. Our London-based team uses remote workshops, shared prototypes and structured reviews so stakeholders in any timezone can take part.' },
    { title: 'Do you sign NDAs?', body: 'Yes. We are happy to sign yours or send ours. Confidentiality is standard on every engagement.' },
  ],
};

export default function HowWeWork() {
  const [ind, setInd] = useState(0);
  return (
    <>
      {/* HERO: 850px, 60px/600 headline with typing caret, Nunito 20/32 copy */}
      <section className="relative isolate flex items-center overflow-hidden bg-navy pt-[130px] pb-16 lg:min-h-[min(850px,100svh)] lg:pt-[76px] lg:pb-10 text-white">
        <div className="absolute inset-y-0 right-0 -z-10 w-[55%] bg-cover bg-center opacity-50 max-lg:hidden" style={{ backgroundImage: `url(${U('1551288049-bebda4e38f71', 1400)})` }}>
          <div className="absolute inset-0 bg-gradient-to-r from-navy to-navy/10" />
        </div>
        <div className="wrap">
          <h1 className="text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold capitalize leading-none tracking-[-2px]"><TypeLines lines={['The Rules We', 'Actually Follow']} colors={['', 'text-hl']} /></h1>
          <p className="enter enter-2 mt-6 max-w-[54ch] text-[20px] leading-8">Every engagement is scoped around the problem, the people using the result, and the evidence that will show it is working.</p>
          <div className="enter enter-3 mt-10"><Btn to="/contact">Talk to a senior engineer</Btn></div>
        </div>
      </section>

      {/* METHOD SLIDER: 1117px card on #f7f9fc, 60px padding, 30/39 title */}
      <section id="method" className="pt-[90px]">
        <div className="wrap"><Reveal>
          <Slider auto={7000}>
            {METHOD.map(([h, p, img]) => (
              <div key={h} className="grid min-h-[403px] bg-soft-2 md:grid-cols-[1fr_498px]">
                <div className="p-8 md:p-[60px]"><h3 className="text-[clamp(1.5rem,2.2vw,1.875rem)] font-medium leading-[1.3] text-heading">{h}</h3><p className="mt-[30px] text-[20px] leading-8 text-heading">{p}</p></div>
                <div className="relative min-h-[260px]">
                  <img loading="lazy" decoding="async" src={U(img, 1000)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-[rgba(3,13,28,.35)]" />
                </div>
              </div>
            ))}
          </Slider>
        </Reveal></div>
      </section>

      {/* INDUSTRIES */}
      <section id="industries" className="pt-[90px]">
        <div className="wrap">
          <Reveal>
            <h2 className="h-sec text-black">A Clear Route From Decision to Outcome</h2>
            <p className="mt-2.5 max-w-[115ch] text-[18px] leading-7 text-black">Discovery, then design and development in reviewable increments, then quality assurance and a controlled launch. The same discipline works for every sector we build for.</p>
          </Reveal>
          <Reveal className="mt-12 mb-4 flex items-center gap-2 text-[20px] font-medium leading-[19px] tracking-[-0.8px] text-black">
            Explore Sectors <Icon name="arrow" className="h-5 w-5 text-accent" />
          </Reveal>
          <Reveal className="mb-10 inline-flex flex-wrap gap-1 rounded-[7px] bg-tint-2 p-1.5">
            {IND.map(([ic, t], k) => (
              <button key={t} onClick={() => setInd(k)} className={`flex items-center gap-2 rounded-md px-5 py-2 text-[15px] font-semibold capitalize tracking-[-0.51px] transition-colors ${ind === k ? 'bg-white text-accent' : 'text-[#5e5e5e] hover:text-black'}`}><Icon name={ic} className="h-4 w-4" />{t}</button>
            ))}
          </Reveal>
          <Reveal>
            <Slider index={ind} onChange={setInd}>
              {IND.map(([, t, p, tiles, img, q]) => (
                <div key={t} className="grid items-start gap-10 md:grid-cols-[537px_1fr]">
                  <img loading="lazy" decoding="async" src={U(img, 1000)} alt="" className="h-[322px] w-full rounded-[14.5px] object-cover object-top" />
                  <div>
                    <h3 className="text-[clamp(1.5rem,2.2vw,1.875rem)] font-semibold capitalize tracking-[-0.6px] text-heading">{t}</h3>
                    <p className="mt-3 text-[18px] leading-[24.4px] text-heading">{p}</p>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      {tiles.map((x) => <span key={x} className="grid h-[60px] min-w-[160px] place-items-center rounded border-[0.67px] border-accent bg-white px-5 text-[16px] font-semibold text-heading">{x}</span>)}
                    </div>
                    <Btn to={`/success-stories?i=${encodeURIComponent(q)}`} className="mt-6 rounded! px-5! py-2.5!">See projects</Btn>
                  </div>
                </div>
              ))}
            </Slider>
          </Reveal>
        </div>
      </section>

      <TrustBand id="commitments" className="mt-[90px]" />

      {/* ENGAGEMENT MODELS */}
      <section id="models" className="py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px] text-black">Engagement Sizes</h2></Reveal>
          <Reveal className="grid grid-cols-2 gap-4 sm:gap-[27px] sm:grid-cols-4 xl:grid-cols-[repeat(4,220px)]">
            {MODELS.map(([ic, t, s]) => <Tile key={t} icon={ic} title={t} sub={s} />)}
          </Reveal>
        </div>
      </section>

      <Faq {...FAQ_WORK} />
      <Proposal />
    </>
  );
}
