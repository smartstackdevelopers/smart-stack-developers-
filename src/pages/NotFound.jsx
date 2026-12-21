import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Badge, Btn } from '../components/ui';
import { SERVICES } from '../data/content';

export default function NotFound() {
  return (
    <section className="bg-navy pt-[150px] pb-[110px] text-white">
      <div className="wrap max-w-[900px]!">
        <div className="enter enter-1"><Badge>Error 404</Badge></div>
        <h1 className="enter enter-2 mt-4 text-[clamp(2.4rem,4.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-2px]">This page <span className="text-hl">does not exist.</span></h1>
        <p className="enter enter-3 mt-5 max-w-[56ch] text-[19px] leading-[30px] text-white/85">The link may be old, or the page may have moved. These are good places to start.</p>
        <div className="enter enter-3 mt-8 flex flex-wrap gap-3"><Btn to="/" arrow>Go to the home page</Btn><Btn to="/contact" variant="ghost">Contact us</Btn></div>
        <ul className="enter enter-4 mt-14 grid gap-3 border-t-[0.4px] border-accent pt-8 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <li key={s.id}>
              <Link to={`/services/${s.id}`} className="group flex items-center justify-between gap-3 rounded-lg border-[0.67px] border-white/20 px-5 py-3.5 text-[16px] font-semibold transition-colors hover:border-transparent hover:bg-white/10">
                {s.t}<Icon name="arrow" className="h-4 w-4 shrink-0 text-hl transition-transform duration-200 group-hover:translate-x-[3px]" strokeWidth={2} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
