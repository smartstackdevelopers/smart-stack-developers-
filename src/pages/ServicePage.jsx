import { Link, useParams } from 'react-router-dom';
import Accordion from '../components/Accordion';
import CityLinks from '../components/CityLinks';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Crumbs, Rich } from '../components/Rich';
import { Badge, Btn, CardCta, InsightCard, Kicker, Pills, SectionHead, StoryCard } from '../components/ui';
import { INSIGHTS, SERVICES, U, storiesOfService } from '../data/content';
import { SERVICE_DETAILS } from '../data/details';
import NotFound from './NotFound';

export default function ServicePage() {
  const { id } = useParams();
  const s = SERVICES.find((x) => x.id === id);
  const d = SERVICE_DETAILS[id];
  if (!s || !d) return <NotFound />;

  const work = storiesOfService(id).slice(0, 3);
  const guides = INSIGHTS.filter((g) => g.svc === id);
  const others = SERVICES.filter((x) => x.id !== id);
  const half = Math.ceil(d.faqs.length / 2);
  const toItems = (list) => list.map(([q, a]) => ({ title: q, body: a }));

  return (
    <>
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-navy pt-[120px] pb-16 text-white lg:pt-[136px] lg:pb-[72px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
          <div>
            <Crumbs items={[['Home', '/'], ['What We Do', '/what-we-do'], [s.short]]} />
            <div className="enter enter-1"><Badge>{s.n} · Service</Badge></div>
            <h1 className="enter enter-1 mt-3 mb-6 text-[clamp(2.3rem,4.2vw,3.6rem)] font-semibold leading-[1.06] tracking-[-2px]">{s.t}</h1>
            <p className="enter enter-2 mb-8 max-w-[60ch] text-[19px] leading-[30px] text-white/90">{s.p}</p>
            <div className="enter enter-3 flex flex-wrap gap-3">
              <Btn to="/book" arrow>Book a strategy call</Btn>
              <Btn href="#approach" variant="ghost">How we work</Btn>
            </div>
          </div>
          <div className="enter enter-4 group relative aspect-[4/3] overflow-hidden bg-navy-2">
            <img src={U(s.img, 1100)} alt={`${s.t} by Smart Stack Developers`} fetchPriority="high" decoding="async" className="zoom-img h-full w-full object-cover object-top" />
          </div>
        </div>
      </section>

      {/* WHAT YOU GET */}
      <section className="py-[90px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <Kicker>What you get</Kicker>
            <h2 className="h-sec mt-4 text-black">Clear Deliverables. Proper Scope.</h2>
            <p className="mt-4 text-[18px] leading-[28.8px] text-heading">{s.line}</p>
            <p className="mt-6 border-l-[3px] border-accent pl-4 text-[17px] italic leading-[26px] text-heading">{s.outcome}</p>
          </div>
          <div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {s.get.map((g) => (
                <li key={g} className="flex items-center gap-3 rounded-lg border-[0.67px] border-line bg-white px-4 py-4 text-[16px] font-semibold text-heading shadow-card">
                  <Icon name="check" className="h-5 w-5 shrink-0 text-accent" strokeWidth={2} />{g}
                </li>
              ))}
            </ul>
            <p className="mt-7 mb-3 font-body text-[14px] font-semibold uppercase tracking-[1px] text-muted">Tools we use</p>
            <Pills items={s.stack} />
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section className="bg-soft py-[90px]">
        <div className="wrap">
          <SectionHead title="Based in London. Working Globally." sub={d.local} />
          <div className="grid gap-5 md:grid-cols-3">
            {d.useCases.map(([h, p], k) => (
              <article key={h} className="group flex flex-col rounded-xl border-[0.67px] border-line bg-white p-7 shadow-card transition-colors duration-300 hover:border-accent">
                <span className="font-body text-[14px] font-semibold text-accent">0{k + 1}</span>
                <h3 className="mt-3 text-[21px] font-semibold leading-[27px] text-heading transition-colors duration-200 group-hover:text-accent">{h}</h3>
                <p className="mt-3 text-[16px] leading-[25px] text-[#4a5668]">{p}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* APPROACH */}
      <section id="approach" className="scroll-mt-24 py-[90px]">
        <div className="wrap">
          <SectionHead title="A Clear Route From Decision to Outcome." sub={d.route} />
          <ol className="grid gap-x-10 gap-y-8 md:grid-cols-3">
            {d.process.map(([h, p], k) => (
              <li key={h} className="border-t-2 border-accent pt-6">
                <span className="text-[44px] font-semibold leading-none tracking-[-2px] text-accent/25">0{k + 1}</span>
                <h3 className="mt-3 text-[22px] font-semibold leading-[28px] text-heading">{h}</h3>
                <p className="mt-3 text-[16px] leading-[25px] text-[#4a5668]">{p}</p>
              </li>
            ))}
          </ol>
          {d.sectors.length > 0 && (
            <div className="mt-14">
              <p className="mb-4 font-body text-[14px] font-semibold uppercase tracking-[1px] text-muted">Sectors we work with</p>
              <ul className="flex flex-wrap gap-3">
                {d.sectors.map((x) => <li key={x} className="rounded border-[0.67px] border-[#d8d8d8] bg-white px-5 py-2.5 text-[15px] font-semibold text-heading">{x}</li>)}
              </ul>
            </div>
          )}
          <CityLinks service={id} />
        </div>
      </section>

      {/* RELATED WORK */}
      <section className="bg-soft py-[90px]">
        <div className="wrap">
          <SectionHead title="Related Work" sub="Client sites in production and product builds for realistic scenarios." link="/success-stories" linkText="View all work" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {work.map((w, i) => <StoryCard key={w.slug} s={w} i={i} />)}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-navy py-[60px] text-white">
        <div className="wrap">
          <h2 className="h-sec mb-10 text-white">{s.short} FAQs</h2>
          <div className="grid gap-x-[60px] lg:grid-cols-2">
            <Accordion dark items={toItems(d.faqs.slice(0, half))} />
            <Accordion dark items={toItems(d.faqs.slice(half))} defaultOpen={-1} />
          </div>
        </div>
      </section>

      {/* GUIDES + OTHER SERVICES */}
      <section className="py-[90px]">
        <div className="wrap">
          {guides.length > 0 && (
            <>
              <SectionHead title="Research Before You Commit" sub="Practical guides on costs, risks, delivery choices and supplier questions." link="/insights" linkText="All guides" />
              <div className="mb-20 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {guides.map((g, i) => <InsightCard key={g.slug} s={g} i={i} />)}
              </div>
            </>
          )}
          <SectionHead title="Related Services" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => (
              <Link key={o.id} to={`/services/${o.id}`} className="group flex flex-col rounded-xl border-[0.67px] border-line bg-white p-6 shadow-card transition-colors duration-300 hover:border-accent">
                <span className="font-body text-[14px] font-semibold text-accent">{o.n} / 07</span>
                <h3 className="mt-3 text-[20px] font-semibold leading-[26px] text-heading">{o.t}</h3>
                <p className="mt-2 text-[15px] leading-[22px] text-[#4a5668]"><Rich text={o.line} /></p>
                <span className="mt-auto pt-5 text-[14px] font-semibold text-black"><CardCta>Explore service</CardCta></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <Proposal />
    </>
  );
}
