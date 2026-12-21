import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Crumbs } from '../components/Rich';
import { Badge, Btn, CardCta, Pills, StoryCard } from '../components/ui';
import { SERVICES, STORIES, U, servicesOfStory } from '../data/content';
import NotFound from './NotFound';

export default function StoryPage() {
  const { slug } = useParams();
  const s = STORIES.find((x) => x.slug === slug);
  if (!s) return <NotFound />;

  const [name, sub] = s.t.split(/:\s*/);
  const live = Boolean(s.url);
  const svcs = servicesOfStory(s).map((id) => SERVICES.find((x) => x.id === id)).filter(Boolean);
  // same sector first, then the same kind of work
  const more = [
    ...STORIES.filter((x) => x !== s && x.i === s.i),
    ...STORIES.filter((x) => x !== s && x.i !== s.i && servicesOfStory(x).some((id) => servicesOfStory(s).includes(id))),
  ].slice(0, 3);
  const facts = [['Sector', s.i], ['Type', s.l], ['Year', s.y], ['Scope', s.s.join(', ')]];

  return (
    <>
      <section className="bg-navy pt-[120px] pb-16 text-white lg:pt-[136px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
          <div>
            <Crumbs items={[['Home', '/'], ['Success Stories', '/success-stories'], [name]]} />
            <div className="enter enter-1"><Badge>{live ? 'Client work' : 'Product demo'}</Badge></div>
            <h1 className="enter enter-1 mt-3 text-[clamp(2.3rem,4.2vw,3.6rem)] font-semibold leading-[1.06] tracking-[-2px]">{name}</h1>
            {sub && <p className="enter enter-2 mt-2 text-[clamp(1.25rem,2vw,1.6rem)] font-medium leading-[1.3] text-hl">{sub}</p>}
            <p className="enter enter-2 mt-6 max-w-[60ch] text-[19px] leading-[30px] text-white/90">{s.d}</p>
            <div className="enter enter-3 mt-8 flex flex-wrap gap-3">
              {live
                ? <Btn href={s.url} target="_blank" rel="noopener noreferrer" arrow>Visit the live site</Btn>
                : <Btn to="/contact" arrow>Ask for a walkthrough</Btn>}
              <Btn to="/contact" variant="ghost">{live ? 'Start a similar project' : 'Build something like this'}</Btn>
            </div>
          </div>
          <div className="enter enter-4 relative aspect-[4/3] overflow-hidden bg-navy-2">
            <img src={U(s.img, 1200)} alt={`${name} ${live ? 'website' : 'product'} preview`} fetchPriority="high" decoding="async" width="1200" height="900" className="h-full w-full object-cover object-top" />
          </div>
        </div>
      </section>

      <section className="py-[90px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
          <dl className="grid h-fit gap-0 rounded-xl border-[0.67px] border-line bg-soft">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b-[0.67px] border-line px-6 py-4 last:border-b-0">
                <dt className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">{k}</dt>
                <dd className="mt-1 text-[16px] font-semibold text-heading">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="min-w-0">
            <h2 className="h-sec text-black">{live ? 'About the Project' : 'About the Build'}</h2>
            <p className="mt-5 max-w-[68ch] text-[18px] leading-[29px] text-heading">{s.d}</p>
            <p className="mt-5 max-w-[68ch] text-[17px] leading-[28px] text-[#4a5668]">
              {live
                ? `${name} is a live client site in production. Visit it to see the finished work, and ask us for a walkthrough of how it was planned, built and launched.`
                : `${name} is a product demo: a working build made for a realistic ${s.i.toLowerCase()} scenario, not a client engagement. We can walk you through it on a call and adapt it to your own process.`}
            </p>
            <div className="mt-7"><Pills items={s.s} caps /></div>

            {/* a recorded walkthrough shows here once the project has one */}
            {s.video && (
              <div className="mt-10 aspect-video overflow-hidden rounded-xl bg-navy">
                <video src={s.video} poster={U(s.img, 1200)} controls preload="none" playsInline className="h-full w-full" />
              </div>
            )}

            {svcs.length > 0 && (
              <div className="mt-12">
                <p className="mb-4 font-body text-[14px] font-semibold uppercase tracking-[1px] text-muted">Services involved</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {svcs.map((v) => (
                    <Link key={v.id} to={`/services/${v.id}`} className="group flex items-start gap-4 rounded-xl border-[0.67px] border-line bg-white p-5 shadow-card transition-colors duration-300 hover:border-accent">
                      <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={2} />
                      <span>
                        <span className="block text-[17px] font-semibold text-heading">{v.t}</span>
                        <span className="mt-1 block text-[14px] leading-[21px] text-[#4a5668]">{v.line}</span>
                        <span className="mt-3 block text-[14px] font-semibold text-black"><CardCta>View service</CardCta></span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {more.length > 0 && (
        <section className="bg-soft py-[90px]">
          <div className="wrap">
            <div className="mb-[30px] flex flex-wrap items-end justify-between gap-5">
              <h2 className="h-sec text-black">More Work</h2>
              <Btn to="/success-stories" variant="outline" size="sm" arrow>All work</Btn>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((x, i) => <StoryCard key={x.slug} s={x} i={i} />)}
            </div>
          </div>
        </section>
      )}
      <Proposal />
    </>
  );
}
