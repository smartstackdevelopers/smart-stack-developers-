import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Proposal from '../components/Proposal';
import { Crumbs } from '../components/Rich';
import { Badge, Btn, CardCta, Pills, StoryCard } from '../components/ui';
import Prose from '../components/Prose';
import { CO, LIVE, SERVICES, U, servicesOfStory } from '../data/content';
import { track } from '../data/visit';

/* global __SITE_URL__ */
const SITE_HOST = ((typeof __SITE_URL__ !== 'undefined' && __SITE_URL__) || 'https://smartstack-developers.vercel.app').replace(/^https?:\/\//, '');
import { useLive, useLiveItem } from '../data/live';
import NotFound, { PageLoading } from './NotFound';

// YouTube / Vimeo links play in an embedded player; anything else is treated as a video file
function videoEmbed(url) {
  let m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return `https://player.vimeo.com/video/${m[1]}`;
  return null;
}

export default function StoryPage() {
  const { slug } = useParams();
  const all = useLive('projects');
  const [s, state] = useLiveItem('projects', slug, all.find((x) => x.slug === slug));
  if (state === 'loading') return <PageLoading />;
  if (!s) return <NotFound />;

  const [name, sub] = s.t.split(/:\s*/);
  const live = s.l === LIVE;
  const svcs = servicesOfStory(s).map((id) => SERVICES.find((x) => x.id === id)).filter(Boolean);
  // same sector first, then the same kind of work
  const more = [
    ...all.filter((x) => x.slug !== s.slug && x.i === s.i),
    ...all.filter((x) => x.slug !== s.slug && x.i !== s.i && servicesOfStory(x).some((id) => servicesOfStory(s).includes(id))),
  ].slice(0, 3);
  const embed = s.video ? videoEmbed(s.video) : null;
  const story = [['The Challenge', s.challenge], ['What We Built', s.solution]].filter(([, v]) => v);
  const facts = [['Sector', s.i], ['Type', s.l], ['Year', s.y], ['Scope', s.s.join(', ')]];

  return (
    <>
      <section className="bg-navy pt-[120px] pb-16 text-white lg:pt-[136px] print:pt-0">
        {/* only on paper: who made it and how to reach us */}
        <div className="wrap mb-6 hidden items-center justify-between border-b-2 border-accent pb-4 print:flex">
          <span className="flex items-center gap-3"><img src="/images/brand/logo-mark-160.png" alt="" width="40" height="44" /><b className="text-[18px]">{CO.name}</b></span>
          <span className="text-right font-body text-[12px] leading-5">{CO.email} · {CO.phone}<br />{SITE_HOST}/success-stories/{s.slug}</span>
        </div>
        <div className="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
          <div>
            <Crumbs items={[['Home', '/'], ['Success Stories', '/success-stories'], [name]]} />
            <div className="enter enter-1"><Badge>{live ? 'Client work' : 'Product demo'}</Badge></div>
            <h1 className="enter enter-1 mt-3 text-[clamp(2.3rem,4.2vw,3.6rem)] font-semibold leading-[1.06] tracking-[-2px]">{name}</h1>
            {sub && <p className="enter enter-2 mt-2 text-[clamp(1.25rem,2vw,1.6rem)] font-medium leading-[1.3] text-hl">{sub}</p>}
            <p className="enter enter-2 mt-6 max-w-[60ch] text-[19px] leading-[30px] text-white/90">{s.d}</p>
            <div className="enter enter-3 mt-8 flex flex-wrap gap-3">
              {s.url
                ? <Btn href={s.url} target="_blank" rel="noopener noreferrer" arrow>Visit the live site</Btn>
                : <Btn to="/contact" arrow>Ask for a walkthrough</Btn>}
              <Btn to="/contact" variant="ghost">{live ? 'Start a similar project' : 'Build something like this'}</Btn>
              <button type="button" onClick={() => { track('case_pdf'); window.print(); }} className="no-print inline-flex items-center gap-2 rounded-lg px-3 py-2 font-body text-[15px] font-semibold text-white/85 hover:text-white">
                <Icon name="file" className="h-4 w-4" />Download PDF
              </button>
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

            {/* a recorded walkthrough shows here once the project has one (added in the admin) */}
            {s.video && (
              <div className="mt-10 aspect-video overflow-hidden rounded-xl bg-navy">
                {embed
                  ? <iframe src={embed} title={`${name} walkthrough video`} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen className="h-full w-full border-0" />
                  : <video src={s.video} poster={U(s.img, 1200)} controls preload="none" playsInline className="h-full w-full" />}
              </div>
            )}

            {story.map(([h, text]) => (
              <div key={h} className="mt-12">
                <h3 className="mb-4 text-[26px] font-semibold leading-[32px] tracking-[-0.5px] text-black">{h}</h3>
                <div className="max-w-[68ch]"><Prose text={text} /></div>
              </div>
            ))}

            {s.results?.length > 0 && (
              <div className="mt-12">
                <h3 className="mb-5 text-[26px] font-semibold leading-[32px] tracking-[-0.5px] text-black">{live ? 'Results' : 'What It Does'}</h3>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {s.results.map((r) => (
                    <li key={r} className="flex items-start gap-3 rounded-lg border-[0.67px] border-line bg-white p-4 text-[16px] font-semibold leading-[23px] text-heading shadow-card">
                      <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={2} />{r}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {s.gallery?.length > 0 && (
              <div className="mt-12">
                <h3 className="mb-5 text-[26px] font-semibold leading-[32px] tracking-[-0.5px] text-black">Screens</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {s.gallery.map((g, i) => (
                    <a key={g} href={U(g, 1600)} target="_blank" rel="noopener noreferrer" className="group block aspect-[16/10] overflow-hidden rounded-xl border-[0.67px] border-line bg-soft">
                      <img src={U(g, 900)} alt={`${name} screen ${i + 1}`} loading="lazy" decoding="async" className="zoom-img h-full w-full object-cover object-top" />
                    </a>
                  ))}
                </div>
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
