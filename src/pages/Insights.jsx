import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Reveal } from '../components/motion';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Badge, InsightCard, Kicker, Pills, TrustedRow } from '../components/ui';
import { U } from '../data/content';
import { useLive } from '../data/live';

const uniq = (a) => [...new Set(a)].sort();
// Filter dropdown measured on the reference: 6px radius, 8×14 padding, Nunito 15px
const sel = 'select-field cursor-pointer rounded-md border-[0.67px] border-line bg-white py-2 pl-3.5 pr-10 font-body text-[15px] text-muted min-w-[140px]';
export { sel };

export default function Insights() {
  const [qs] = useSearchParams();
  const [kind, setKind] = useState(qs.get('k') || '');
  const [topic, setTopic] = useState(qs.get('t') || 'All');
  const [shown, setShown] = useState(6);
  const INSIGHTS = useLive('posts');
  const feat = INSIGHTS.find((x) => x.featured) || INSIGHTS[0];
  // the featured essay also appears in the list when its topic is picked
  const list = useMemo(
    () => INSIGHTS.filter((x) => (topic === 'All' ? x !== feat : x.tp === topic) && (!kind || x.k === kind)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, topic, INSIGHTS]
  );

  return (
    <>
      {/* HERO: 136px top, 45px/700 title */}
      <header className="bg-navy pt-[136px] pb-[60px] text-white">
        <div className="wrap">
          <div className="enter enter-1"><Badge>Insights</Badge></div>
          <h1 className="enter enter-1 mt-2.5 max-w-[22ch] text-[clamp(2.1rem,3.3vw,2.8rem)] font-bold capitalize leading-[1.25] tracking-[-2px]">Practical guides for buyers.</h1>
          <p className="enter enter-2 mt-3 max-w-[62ch] text-[18px] leading-7">Clear writing on AI, software, search and marketing. Written for founders and engineering leads making supplier decisions.</p>
          <TrustedRow label="Popular topics" items={['AI automation', 'Website cost', 'Bespoke software', 'SEO, AEO & GEO', 'Marketing cost', 'QA checklist']} />
        </div>
      </header>

      {/* FEATURED: soft band, 16px card with 8px accent edge on the image */}
      <section className="bg-soft py-12">
        <div className="wrap lg:px-[110px]!">
          <Reveal as="article" className="grid overflow-hidden rounded-2xl border-[0.67px] border-line bg-white shadow-card md:grid-cols-[1fr_598px]">
            <div className="flex flex-col justify-center gap-4 p-8 md:px-12 md:py-10">
              <div className="flex flex-wrap items-center gap-3"><Kicker>{feat.k}</Kicker><span className="font-body text-[13px] uppercase tracking-[1px] text-muted">{feat.date} · {feat.read}</span></div>
              <h2 className="text-[clamp(1.4rem,2vw,1.75rem)] font-bold leading-[1.3] text-[#1d303a]"><Link to={`/insights/${feat.slug}`} className="transition-colors duration-200 hover:text-accent">{feat.t}</Link></h2>
              <p className="text-[15px] leading-6 text-[#1d303a]">{feat.d}</p>
              <p className="font-body text-[14px] text-muted">By Smart Stack Developers</p>
              <Pills items={feat.tags} />
              <div><Link to={`/insights/${feat.slug}`} className="group mt-2 inline-flex items-center gap-2 rounded-md bg-accent px-[22px] py-3 font-body text-[14px] font-semibold text-white transition-colors duration-200 hover:bg-[#0969c3]">Read the guide <Icon name="arrow" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[3px]" strokeWidth={2} /></Link></div>
            </div>
            <div className="min-h-[260px] border-t-8 border-accent bg-soft md:border-t-0 md:border-l-8"><img loading="lazy" decoding="async" src={U(feat.img, 1100)} alt="" className="h-full w-full object-cover" width="1100" height="733" /></div>
          </Reveal>
        </div>
      </section>

      {/* FILTER BAR: 64px white strip with a bottom rule */}
      <div className="border-b-[0.67px] border-line bg-white">
        <div className="wrap flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex flex-wrap gap-3">
            {['All', ...new Set(INSIGHTS.map((x) => x.tp).filter(Boolean))].map((k) => (
              <button key={k} onClick={() => { setTopic(k); setShown(6); }} className={`rounded-[20px] border-[0.67px] px-[18px] py-2 font-body text-[15px] transition-colors ${topic === k ? 'border-accent bg-accent font-semibold text-white' : 'border-[#e5e5e5] bg-[#f8f8f8] text-[#6a6a6a] hover:border-accent hover:text-accent'}`}>{k}</button>
            ))}
          </div>
          <select aria-label="Type" value={kind} onChange={(e) => { setKind(e.target.value); setShown(6); }} className={sel}>
            <option value="">Type: All</option>{uniq(INSIGHTS.map((x) => x.k)).map((v) => <option key={v}>{v}</option>)}
          </select>
        </div>
      </div>

      {/* LIST: 56px padding, 22px/700 title, 3 columns with 24px gaps */}
      <section className="py-14">
        <div className="wrap">
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-[22px] font-bold text-[#1d303a]">{topic === 'All' ? 'All Guides' : topic}</h2>
            <span className="rounded-[20px] bg-soft px-2.5 py-1 font-body text-[11px] font-semibold text-muted">{list.length} {list.length === 1 ? 'guide' : 'guides'}</span>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.slice(0, shown).map((s, i) => <InsightCard key={s.t} s={s} i={i} />)}
            {!list.length && <p className="col-span-full py-16 text-center text-muted">Nothing here yet. Try another filter.</p>}
          </div>
          {list.length > shown && (
            <div className="mt-12 text-center">
<LoadMore onClick={() => setShown((n) => n + 3)} />
            </div>
          )}
        </div>
      </section>
      <Proposal />
    </>
  );
}

export function LoadMore({ onClick }) {
  return <button onClick={onClick} className="rounded-md border border-accent bg-white px-[22px] py-3 font-body text-[14px] font-semibold text-accent transition-colors duration-200 hover:border-[#0969c3] hover:bg-[#0969c3] hover:text-white">Load More <Icon name="down" className="ml-1 inline h-3.5 w-3.5" /></button>;
}
