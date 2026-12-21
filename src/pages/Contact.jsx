import { Reveal, TypeLines } from '../components/motion';
import Icon from '../components/Icon';
import Faq from '../components/Faq';
import Proposal from '../components/Proposal';
import { Badge, Hero, TrustedRow } from '../components/ui';
import { CO, FAQ_CONTACT } from '../data/content';

const WHY = [
  ['clock', 'Reply in 1 business day', 'A senior engineer responds within 24 hours, not an automated inbox.'],
  ['msg', 'Free 30-minute consult', 'We scope the shape of your project before you commit budget.'],
  ['check', 'Straight talk', 'A plan, an estimate, or an honest answer if we are not the right fit.'],
];

export default function Contact() {
  const ways = [
    ['mail', 'Email', CO.email, `mailto:${CO.email}`],
    ['phone', 'Phone', CO.phone, `tel:${CO.tel}`],
    ['msg', 'WhatsApp community', 'Join the Smart Stack network', CO.whatsapp],
    ['pin', 'London HQ', CO.address.join(', '), 'https://maps.google.com/?q=86-90+Paul+Street+London+EC2A+4NE'],
  ];
  return (
    <>
      <Hero pb="pb-16">
        <div className="enter enter-1"><Badge>Contact</Badge></div>
        <h1 className="mt-3 mb-6 text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-2px]"><TypeLines lines={['Tell Us About', 'Your Project']} colors={['', 'text-hl']} /></h1>
        <p className="enter enter-2 mb-10 max-w-[60ch] text-[20px] leading-8 text-white/90">Send a short brief. We reply within one business day with a plan, or an honest answer if we are not the right fit.</p>
        <TrustedRow label="Reach us directly" items={[CO.email, CO.phone]} />
      </Hero>

      <section className="py-[90px]">
        <div className="wrap grid items-start gap-[60px] lg:grid-cols-2">
          <Reveal>
            <h2 className="h-sec text-black">Talk to a Senior Engineer</h2>
            <p className="mt-2.5 mb-8 text-[18px] leading-7 text-black">You speak directly with someone who can scope the work. No sales handoffs.</p>
            <ul className="grid gap-4 sm:grid-cols-2">
              {ways.map(([ic, l, v, href]) => (
                <li key={l}>
                  <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="flex h-full gap-4 rounded-xl border-[0.67px] border-line bg-white p-5 shadow-card transition-colors hover:border-accent">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-tint text-accent"><Icon name={ic} className="h-5 w-5" /></span>
                    <span><span className="block font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">{l}</span><span className="mt-1 block text-[16px] font-semibold leading-[22px] text-heading [overflow-wrap:anywhere]">{v}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={1} className="bg-soft-2 p-8 md:p-10">
            <h3 className="text-[24px] font-semibold leading-[30px] text-heading">Why teams choose us</h3>
            <ul className="mt-6">
              {WHY.map(([ic, t, d]) => (
                <li key={t} className="flex gap-4 border-b-[0.67px] border-line py-5 last:border-0">
                  <Icon name={ic} className="mt-1 h-5 w-5 shrink-0 text-accent" />
                  <div><p className="text-[18px] font-semibold text-heading">{t}</p><p className="mt-1 text-[16px] leading-6 text-[#4a5668]">{d}</p></div>
                </li>
              ))}
            </ul>
            <p className="mt-6 font-body text-[14px] leading-[22px] text-muted">Remote-first delivery with a London HQ. {CO.legal}, registered in England &amp; Wales, company no. {CO.number}. GMT · UTC+0.</p>
          </Reveal>
        </div>
      </section>

      <Proposal />
      <Faq {...FAQ_CONTACT} />
    </>
  );
}
