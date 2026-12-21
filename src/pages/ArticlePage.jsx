import { Link, useParams } from 'react-router-dom';
import Accordion from '../components/Accordion';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Crumbs, Rich } from '../components/Rich';
import { Badge, Btn, InsightCard, Pills } from '../components/ui';
import { INSIGHTS, SERVICES, U } from '../data/content';
import { ARTICLE_BODIES } from '../data/details';
import NotFound from './NotFound';

// heading id for the "In this guide" links
export const anchor = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function Block({ b }) {
  const [type, val] = b;
  if (type === 'h2') return <h2 id={anchor(val)} className="mt-12 mb-4 scroll-mt-28 text-[clamp(1.5rem,2.3vw,1.9rem)] font-semibold leading-[1.25] tracking-[-0.5px] text-black">{val}</h2>;
  if (type === 'h3') return <h3 className="mt-8 mb-3 text-[21px] font-semibold leading-[28px] text-heading">{val}</h3>;
  if (type === 'ul' || type === 'ol') {
    const Tag = type;
    return (
      <Tag className={`my-5 grid gap-2.5 pl-0 ${type === 'ol' ? '[counter-reset:li]' : ''}`}>
        {val.map((x) => (
          <li key={x} className={`relative pl-7 text-[17px] leading-[28px] text-heading ${type === 'ol'
            ? 'before:absolute before:left-0 before:font-semibold before:text-accent before:[counter-increment:li] before:content-[counter(li)"."]'
            : 'before:absolute before:left-1.5 before:top-[12px] before:h-1.5 before:w-1.5 before:rounded-full before:bg-accent'}`}><Rich text={x} /></li>
        ))}
      </Tag>
    );
  }
  return <p className="my-5 text-[17px] leading-[29px] text-heading"><Rich text={val} /></p>;
}

export default function ArticlePage() {
  const { slug } = useParams();
  const a = INSIGHTS.find((x) => x.slug === slug);
  const body = ARTICLE_BODIES[slug];
  if (!a || !body) return <NotFound />;

  const toc = body.blocks.filter(([t]) => t === 'h2').map(([, v]) => v);
  const svc = SERVICES.find((s) => s.id === a.svc);
  const more = INSIGHTS.filter((x) => x.slug !== slug).slice(0, 3);
  const half = Math.ceil(body.faqs.length / 2);
  const toItems = (list) => list.map(([q, ans]) => ({ title: q, body: ans }));

  return (
    <>
      <header className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap max-w-[1100px]!">
          <Crumbs items={[['Home', '/'], ['Insights', '/insights'], [a.tp]]} />
          <div className="enter enter-1 flex flex-wrap items-center gap-3"><Badge>{a.k}</Badge><span className="font-body text-[14px] uppercase tracking-[1px] text-white/75">{a.tp}</span></div>
          <h1 className="enter enter-2 mt-4 max-w-[26ch] text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.12] tracking-[-1.5px]">{a.t}</h1>
          <p className="enter enter-3 mt-5 max-w-[65ch] text-[19px] leading-[30px] text-white/90">{a.d}</p>
          <p className="enter enter-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-body text-[14px] text-white/75">
            <span>By Smart Stack Developers</span>
            <span className="flex items-center gap-1.5"><Icon name="clock" className="h-4 w-4" />{a.read}</span>
            <time>{a.date}</time>
          </p>
        </div>
      </header>

      <div className="wrap max-w-[1100px]! -mt-px">
        <div className="tint aspect-[21/9] overflow-hidden border-b-[6px] border-accent bg-soft">
          <img src={U(a.img, 1400)} alt="" fetchPriority="high" decoding="async" width="1400" height="600" className="h-full w-full object-cover" />
        </div>
      </div>

      <section className="py-14">
        <div className="wrap max-w-[1100px]! grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="min-w-0 max-w-[72ch]">
            {body.blocks.map((b, i) => <Block key={i} b={b} />)}
            <div className="mt-10"><Pills items={a.tags} /></div>
          </article>

          <aside>
            <div className="lg:sticky lg:top-28">
              {toc.length > 0 && (
                <nav aria-label="In this guide" className="rounded-xl border-[0.67px] border-line bg-soft p-6">
                  <p className="mb-3 font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">In this guide</p>
                  <ol className="grid gap-2">
                    {toc.map((h) => <li key={h}><a href={`#${anchor(h)}`} className="block text-[15px] leading-[21px] text-heading transition-colors hover:text-accent">{h}</a></li>)}
                  </ol>
                </nav>
              )}
              {svc && (
                <div className="mt-5 rounded-xl bg-navy p-6 text-white">
                  <p className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-hl">Need help with this?</p>
                  <p className="mt-2 text-[18px] font-semibold leading-[25px]">{svc.t}</p>
                  <p className="mt-2 text-[14px] leading-[21px] text-white/80">{svc.line}</p>
                  <Link to={`/services/${svc.id}`} className="group mt-5 inline-flex items-center gap-2 text-[15px] font-semibold text-white transition-colors hover:text-hl">
                    View the service <Icon name="arrow" className="h-4 w-4 text-hl transition-transform duration-200 group-hover:translate-x-[3px]" strokeWidth={2} />
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>

      {body.faqs.length > 0 && (
        <section className="bg-navy py-[60px] text-white">
          <div className="wrap">
            <h2 className="h-sec mb-10 text-white">Frequently Asked Questions</h2>
            <div className="grid gap-x-[60px] lg:grid-cols-2">
              <Accordion dark items={toItems(body.faqs.slice(0, half))} />
              <Accordion dark items={toItems(body.faqs.slice(half))} defaultOpen={-1} />
            </div>
          </div>
        </section>
      )}

      <section className="py-[90px]">
        <div className="wrap">
          <div className="mb-[30px] flex flex-wrap items-end justify-between gap-5">
            <h2 className="h-sec text-black">More Guides</h2>
            <Btn to="/insights" variant="outline" size="sm" arrow>All guides</Btn>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((g, i) => <InsightCard key={g.slug} s={g} i={i} />)}
          </div>
        </div>
      </section>
      <Proposal />
    </>
  );
}
