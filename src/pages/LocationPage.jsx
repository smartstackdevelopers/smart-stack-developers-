import { Link, useParams } from 'react-router-dom';
import Accordion from '../components/Accordion';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import Prose from '../components/Prose';
import { Crumbs } from '../components/Rich';
import { Badge, Btn, SectionHead, StoryCard } from '../components/ui';
import { SERVICES, U, storiesOfService } from '../data/content';
import { useLive, useLiveItem } from '../data/live';
import NotFound, { PageLoading } from './NotFound';

const toItems = (list) => list.map(([q, a]) => ({ title: q, body: a }));

/* "Web development in Manchester" and the like: each page has its own text, written in the
   admin (Content → City pages), plus our real work for that service. */
export default function LocationPage() {
  const { slug } = useParams();
  const all = useLive('landing');
  const [l, state] = useLiveItem('landing', slug, all.find((x) => x.slug === slug && x.body !== undefined));
  if (state === 'loading') return <PageLoading />;
  if (!l) return <NotFound />;
  const svc = SERVICES.find((s) => s.id === l.svc);
  const work = svc ? storiesOfService(svc.id).slice(0, 3) : [];
  const nearby = all.filter((x) => x.slug !== l.slug && (x.svc === l.svc || x.city === l.city)).slice(0, 6);
  const faqs = l.faqs || [];
  const half = Math.ceil(faqs.length / 2);
  return (
    <>
      <section className="bg-navy pt-[120px] pb-16 text-white lg:pt-[136px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
          <div>
            <Crumbs items={[['Home', '/'], ...(svc ? [[svc.short || svc.t, `/services/${svc.id}`]] : []), [l.city || l.t]]} />
            {l.city && <div className="enter enter-1"><Badge><Icon name="pin" className="mr-1 inline h-3.5 w-3.5" />{l.city}</Badge></div>}
            <h1 className="enter enter-2 mt-3 text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">{l.t}</h1>
            {l.intro && <p className="enter enter-3 mt-5 max-w-[60ch] text-[19px] leading-[30px] text-white/90">{l.intro}</p>}
            <div className="enter enter-3 mt-8 flex flex-wrap gap-3">
              <Btn to="/book" arrow>Book a free call</Btn>
              <Btn to="/cost-calculator" variant="ghost">Get a rough price</Btn>
            </div>
          </div>
          {l.img && <div className="enter enter-4 aspect-[4/3] overflow-hidden"><img src={U(l.img, 1200)} alt="" fetchPriority="high" className="h-full w-full object-cover" /></div>}
        </div>
      </section>

      {l.body && (
        <section className="py-[80px]">
          <div className="wrap"><div className="max-w-[72ch]"><Prose text={l.body} /></div>
            {svc && <Link to={`/services/${svc.id}`} className="mt-8 inline-flex items-center gap-2 font-semibold text-accent">More about our {svc.t.toLowerCase()} service <Icon name="arrow" className="h-4 w-4" /></Link>}
          </div>
        </section>
      )}

      {work.length > 0 && (
        <section className="bg-soft py-[80px]">
          <div className="wrap">
            <SectionHead title="Our Work" sub="Client sites in production and product builds for realistic scenarios." link="/success-stories" linkText="View all work" />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{work.map((w, i) => <StoryCard key={w.slug} s={w} i={i} />)}</div>
          </div>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="bg-navy py-[60px] text-white">
          <div className="wrap">
            <h2 className="h-sec mb-10 text-white">Common Questions</h2>
            <div className="grid gap-x-[60px] lg:grid-cols-2">
              <Accordion dark items={toItems(faqs.slice(0, half))} />
              <Accordion dark items={toItems(faqs.slice(half))} defaultOpen={-1} />
            </div>
          </div>
        </section>
      )}

      {nearby.length > 0 && (
        <section className="py-[60px]">
          <div className="wrap">
            <h2 className="text-[22px] font-semibold text-heading">Also see</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {nearby.map((x) => <li key={x.slug}><Link to={`/locations/${x.slug}`} className="inline-flex rounded-full border border-line px-4 py-2 font-body text-[14px] font-semibold text-heading hover:border-accent hover:text-accent">{x.t}</Link></li>)}
            </ul>
          </div>
        </section>
      )}
      <Proposal />
    </>
  );
}
