import { Reveal, TypeLines } from '../components/motion';
import Accordion from '../components/Accordion';
import Faq from '../components/Faq';
import { Badge, Btn, Hero, Tile } from '../components/ui';
import ApplyForm from '../components/ApplyForm';
import JobList from '../components/JobList';
import { CO, U } from '../data/content';
import { useLive, useSettings } from '../data/live';

/* Copy from smartstackdevelopers.com/enroll ("Join the network") */
const STATS = [['5 days', 'CV review turnaround'], ['Paid', 'Trial tasks for strong fits'], ['Global', 'Remote-first delivery'], ['Senior', 'Lead oversight on every pod']];
const TRACKS = [
  ['code', 'Software Development', 'Full-stack, backend, integrations'], ['cpu', 'AI & Automation', 'Agents, workflows, LLMs'],
  ['globe', 'Website Development', 'Marketing sites, e-commerce'], ['shield', 'QA & Testing', 'Manual and automated'],
  ['target', 'SEO', 'Technical and content'], ['chart', 'Digital Marketing', 'Paid media, lifecycle'],
  ['star', 'Brand & Design', 'Identity, UI, systems'], ['users', 'Project Delivery', 'Scrum and client comms'],
];
const STEPS = [
  { title: '01  Apply', body: 'Submit your CV, portfolio links and the kind of work you want.' },
  { title: '02  Review', body: 'Every application is read by a person. We respond within five business days.' },
  { title: '03  Intro call', body: 'A 20-minute chat about your craft, availability and live client demand.' },
  { title: '04  Trial & onboard', body: 'Strong fits get a paid trial task, then join the delivery network.' },
];
const PERKS = [
  ['Vetted clients', 'Scoped briefs and clear deliverables. No unpaid pitch cycles.', '1542744173-8e7e53415bb0'],
  ['Worldwide, remote-first', 'Based in London with delivery across timezones.', '1522071820081-009f0129c71c'],
  ['Senior pods', 'Work alongside experienced engineers, designers and delivery leads.', '/images/brand/service-software.webp'],
];
const FAQ = {
  left: [
    { title: 'Who can apply?', body: 'Developers, marketers, designers, QA specialists, SEO consultants and delivery leads with demonstrable client or product experience.' },
    { title: 'Is this full-time employment?', body: 'Most collaborators join on contract, freelance or project basis. We match availability to live client work.' },
    { title: 'Do I need to be UK-based?', body: 'No. We work with specialists worldwide. What matters is your craft, communication and overlap with client timezones when a project needs it.' },
  ],
  right: [
    { title: 'What should my CV include?', body: 'Recent projects, your role on each, tools you used, and links to live work or case studies. Portfolio beats buzzwords.' },
    { title: 'Can I apply for more than one discipline?', body: 'Yes. Choose your main discipline and mention any secondary skills in your cover note.' },
  ],
};

export default function Careers() {
  const jobs = useLive('jobs');
  const settings = useSettings();
  return (
    <>
      <Hero bg={U('1690378820474-b468b8ee64d3', 1800)}>
        <div className="enter enter-1"><Badge>Join the Network</Badge></div>
        <h1 className="mt-3 mb-6 text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-2px]"><TypeLines lines={['Build With a Senior', 'Delivery Studio']} colors={['', 'text-hl']} /></h1>
        <p className="enter enter-2 mb-8 max-w-[60ch] text-[20px] leading-8 text-white/90">Developers, marketers, designers, QA specialists, SEO consultants and delivery leads can apply to join client work worldwide, with clear briefs and senior oversight.</p>
        <div className="enter enter-3 flex flex-wrap gap-3"><Btn href={jobs.length ? '#roles' : '#apply'} arrow>{jobs.length ? `See ${jobs.length} open role${jobs.length > 1 ? 's' : ''}` : 'Apply now'}</Btn><Btn to="/what-we-do" variant="ghost">See our services</Btn></div>
        <dl className="enter enter-4 mt-12 grid max-w-[900px] grid-cols-2 gap-6 border-t border-white/15 pt-8 md:grid-cols-4">
          {STATS.map(([b, l]) => <div key={l}><dt className="text-[30px] font-semibold leading-none tracking-[-1px]">{b}</dt><dd className="mt-2 text-[15px] leading-[21px] text-white/75">{l}</dd></div>)}
        </dl>
      </Hero>

      <section className="py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec text-black">Eight Tracks. One Application.</h2></Reveal>
          <Reveal><p className="mt-2.5 mb-[30px] max-w-[80ch] text-[18px] leading-7 text-black">Choose the discipline closest to your work. We staff software, AI, websites, growth, design, QA and delivery teams worldwide.</p></Reveal>
          <Reveal className="grid grid-cols-2 gap-4 sm:gap-[27px] sm:grid-cols-4 xl:grid-cols-[repeat(4,220px)]">
            {TRACKS.map(([ic, t, s]) => <Tile key={t} icon={ic} title={t} sub={s} />)}
          </Reveal>
        </div>
      </section>

      {jobs.length > 0 && (
        <section id="roles" className="scroll-mt-20 pb-[90px]">
          <div className="wrap">
            <h2 className="h-sec text-black">Open Roles</h2>
            <p className="mt-2.5 mb-[30px] max-w-[80ch] text-[18px] leading-7 text-black">Current positions. Not the right fit? Send a general application below.</p>
            <JobList jobs={jobs} />
          </div>
        </section>
      )}

      <section className="bg-soft py-[90px]">
        <div className="wrap">
          <Reveal><h2 className="h-sec mb-[30px]">Why Join Smart Stack</h2></Reveal>
          <div className="grid gap-6 md:grid-cols-3">
            {PERKS.map(([t, d, img], k) => (
              <Reveal key={t} delay={k} as="article" className="overflow-hidden rounded-xl border-[0.67px] border-line bg-white shadow-card">
                <div className="aspect-video overflow-hidden"><img loading="lazy" decoding="async" src={U(img, 700)} alt="" className="h-full w-full object-cover" /></div>
                <div className="p-6"><h3 className="mb-2 text-[22px] font-semibold leading-[28.6px]">{t}</h3><p className="text-[16px] leading-6 text-heading">{d}</p></div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="apply" className="bg-band py-[90px] text-white">
        <div className="wrap grid gap-[60px] lg:grid-cols-2">
          <div>
            <Reveal><h2 className="h-sec mb-4">How Joining Works</h2></Reveal>
            <Reveal><p className="mb-8 text-[18px] leading-7 text-white/85">A direct path from application to live client work.</p></Reveal>
            <Reveal><Accordion dark items={STEPS} defaultOpen={0} /></Reveal>
          </div>
          <div className="self-start">
            {settings.careers?.open === false ? (
              <div className="border-[0.67px] border-white/15 bg-white/5 p-8">
                <h3 className="text-[26px] font-semibold leading-[32px]">Applications are paused</h3>
                <p className="mt-3 text-[18px] leading-7 text-white/80">We are not taking new applications right now. Please check back soon, or email <a className="underline" href={`mailto:${CO.email}`}>{CO.email}</a>.</p>
              </div>
            ) : <ApplyForm />}
          </div>
        </div>
      </section>
      <Faq {...FAQ} />
    </>
  );
}
