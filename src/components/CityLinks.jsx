import { Link } from 'react-router-dom';
import Icon from './Icon';
import { useLive } from '../data/live';

/* Links from a service page to its city pages (Content → City pages in the admin). */
export default function CityLinks({ service }) {
  const all = useLive('landing').filter((x) => x.svc === service);
  if (!all.length) return null;
  return (
    <div className="mt-10">
      <p className="mb-3 font-body text-[14px] font-semibold uppercase tracking-[1px] text-muted">Where we work</p>
      <ul className="flex flex-wrap gap-2.5">
        {all.map((x) => (
          <li key={x.slug}>
            <Link to={`/locations/${x.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 font-body text-[14px] font-semibold text-heading hover:border-accent hover:text-accent">
              <Icon name="pin" className="h-3.5 w-3.5 text-accent" />{x.city || x.t}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
