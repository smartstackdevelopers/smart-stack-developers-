import { Link } from 'react-router-dom';
import Prose from '../components/Prose';
import { Crumbs } from '../components/Rich';
import { Badge } from '../components/ui';
import { LEGAL_DEFAULTS, LEGAL_PAGES, LEGAL_UPDATED } from '../data/legal';
import { useLegal, useSettings } from '../data/live';
import { CO } from '../data/content';

const longDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/* Privacy, Cookie and Security policy pages: text from the admin, or the default. */
export default function LegalPage({ kind }) {
  const legal = useLegal();
  const page = LEGAL_PAGES[kind];
  const ga4 = useSettings()?.site?.ga4;
  let text = (legal[kind] || '').trim() || LEGAL_DEFAULTS[kind];
  // while Google Analytics is switched on, the Cookie Policy says so
  if (kind === 'cookies' && ga4) {
    text = `${text.replace('This website does not use advertising, tracking or analytics cookies, so we do not ask you to accept any.',
      'This website uses no advertising cookies. Google Analytics cookies are set only if you accept them, and you can change your mind at any time.')}\n\n${LEGAL_DEFAULTS.ga4}`;
  }
  if (kind === 'privacy' && ga4) {
    text += '\n\n## Google Analytics\nIf you accept analytics cookies, Google Analytics 4 records how you use this website (pages, device, rough location from your IP address, which Google does not store). We use it only in summary form, under our legitimate interest in improving the site and with your consent for the cookies. Google Ireland Limited processes this data for us. Details and how to change your choice are in the [Cookie Policy](/cookies).';
  }
  const updated = (legal[kind] || '').trim() && legal.updated ? legal.updated : LEGAL_UPDATED;
  const others = Object.entries(LEGAL_PAGES).filter(([k]) => k !== kind);
  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], [page.title]]} />
          <div className="enter enter-1"><Badge>Legal</Badge></div>
          <h1 className="enter enter-2 mt-3 text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">{page.title}</h1>
          <p className="enter enter-3 mt-4 font-body text-[16px] text-white/80">{CO.legal} · Last updated {longDate(updated)}</p>
        </div>
      </section>
      <section className="py-[70px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="min-w-0 max-w-[72ch]"><Prose text={text} /></article>
          <aside className="h-fit border-l-2 border-accent pl-5 font-body text-[15px] leading-6 text-muted">
            <p className="font-semibold text-heading">Related</p>
            <ul className="mt-2 grid gap-1.5">
              {others.map(([k, p]) => <li key={k}><Link to={p.path} className="text-accent underline-offset-2 hover:underline">{p.title}</Link></li>)}
            </ul>
            <p className="mt-5">Questions: <a className="text-accent underline-offset-2 hover:underline" href={`mailto:${CO.email}`}>{CO.email}</a></p>
          </aside>
        </div>
      </section>
    </>
  );
}
