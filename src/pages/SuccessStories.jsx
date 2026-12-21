import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Proposal from '../components/Proposal';
import { TypeLines } from '../components/motion';
import { Btn, StoryCard } from '../components/ui';
import { LoadMore } from './Insights';
import { U } from '../data/content';
import { useLive } from '../data/live';

const uniq = (a) => [...new Set(a)].sort();
// Static collage of the live client sites (18px radius cards, outlined caps tag)
const COLLAGE = [
  ['/images/brand/case-svs.webp', 'SVS Midlands', 'Automotive', 'left-0 top-[60px] w-[48%] h-[300px]'],
  ['/images/brand/case-cssg.webp', 'CSSG UK', 'Facilities', 'right-0 top-0 w-[48%] h-[260px]'],
  ['/images/brand/case-anchor.webp', 'Anchor Housing', 'Housing', 'left-0 bottom-0 w-[48%] h-[190px]'],
  ['/images/brand/case-completecare.webp', 'Complete Care Support', 'Care', 'right-0 bottom-[30px] w-[48%] h-[260px]'],
];

export default function SuccessStories() {
  const [qs] = useSearchParams();
  const [f, setF] = useState({ i: qs.get('i') || '', s: qs.get('s') || '', l: qs.get('l') || '' });
  const [shown, setShown] = useState(9);
  const STORIES = useLive('projects');
  const list = useMemo(() => STORIES.filter((c) => (!f.i || c.i === f.i) && (!f.s || c.s.includes(f.s)) && (!f.l || c.l === f.l)), [f, STORIES]);
  const set = (k) => (e) => { setF((o) => ({ ...o, [k]: e.target.value })); setShown(9); };

  return (
    <>
      {/* HERO: 850px, 60px/72px title, Nunito 20/32, 14×24 buttons */}
      <header className="relative flex items-center overflow-hidden bg-[#051837] pt-[130px] pb-16 lg:min-h-[min(850px,100svh)] lg:pt-[108px] lg:pb-10 text-white">
        <div className="wrap grid items-center gap-14 lg:grid-cols-[1fr_520px]">
          <div>
            <h1 className="text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.2] tracking-[-2px]"><TypeLines lines={['Client Work', 'and Product Demos']} colors={['', 'text-hl']} /></h1>
            <p className="enter enter-2 mt-6 max-w-[54ch] text-[20px] leading-8">Live client websites in production, plus AI agents, mobile apps and operational tools built for real business scenarios.</p>
            <div className="enter enter-3 mt-12 flex flex-wrap gap-3"><Btn to="/contact" size="lg">Book a strategy call</Btn><Btn href="#filters" variant="ghost" size="lg">Find work in your sector</Btn></div>
          </div>
          <div className="enter enter-4 relative hidden h-[560px] lg:block" aria-hidden="true">
            {COLLAGE.map(([img, t, tag, pos]) => (
              <div key={t} className={`absolute overflow-hidden rounded-[18px] bg-navy-2 ${pos}`}>
                <img src={U(img, 600)} alt="" className="h-full w-full object-cover object-top opacity-80" />
                <span className="absolute left-3.5 top-3.5 rounded-full border-[0.67px] border-white/75 bg-[#051837]/30 px-[11px] py-1.5 font-body text-[10px] font-semibold uppercase leading-[10px] tracking-[1px]">{tag}</span>
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#051837] to-transparent px-4 pt-8 pb-3.5 text-[15px] font-medium leading-[21px]">{t}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <section id="filters" className="bg-soft py-[72px]">
        <div className="wrap">
          {/* Projects from smartstackdevelopers.com/work */}
          <div className="mb-8 flex items-center justify-between">
            <h2 className="text-[32px] font-normal leading-[38.4px] text-[#0b1b33]">Filter by</h2>
            <p className="text-[15px] text-[#5b6b82]">{list.length} projects</p>
          </div>
          <div className="mb-12 grid gap-8 sm:grid-cols-3">
            {[['i', 'Sector', 'All sectors', uniq(STORIES.map((x) => x.i))], ['s', 'Type of work', 'All work', uniq(STORIES.flatMap((x) => x.s))], ['l', 'Project', 'Live sites and demos', uniq(STORIES.map((x) => x.l))]].map(([k, label, all, opts]) => (
              <label key={k} className="flex flex-col gap-3 text-[16px] text-[#0b1b33]">{label}
                <select value={f[k]} onChange={set(k)} className="select-field w-full cursor-pointer border-b-[0.67px] border-[#cfd8e3] bg-transparent py-3 pr-8 font-body text-[19px] text-[#4a5668] outline-none focus:border-accent"><option value="">{all}</option>{opts.map((v) => <option key={v}>{v}</option>)}</select>
              </label>
            ))}
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.slice(0, shown).map((s, i) => <StoryCard key={s.t} s={s} i={i} />)}
            {!list.length && <p className="col-span-full py-16 text-center text-muted">No projects match these filters yet.</p>}
          </div>
          {list.length > shown && <div className="mt-12 text-center"><LoadMore onClick={() => setShown((n) => n + 3)} /></div>}
        </div>
      </section>
      <Proposal />
    </>
  );
}
