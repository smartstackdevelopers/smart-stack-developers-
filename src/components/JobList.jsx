import { Link } from 'react-router-dom';
import Icon from './Icon';
import { CardCta } from './ui';

/* Open positions, each linking to its own page with the application form */
export default function JobList({ jobs, exclude }) {
  const list = jobs.filter((j) => j.slug !== exclude);
  if (!list.length) return null;
  return (
    <ul className="grid gap-4">
      {list.map((j) => (
        <li key={j.slug}>
          <Link to={`/careers/${j.slug}`} className="group grid gap-3 rounded-xl border-[0.67px] border-line bg-white p-6 shadow-card transition-colors duration-300 hover:border-accent md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="min-w-0">
              {j.department && <p className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-accent">{j.department}</p>}
              <h3 className="mt-1 text-[21px] font-semibold leading-[27px] text-heading transition-colors group-hover:text-accent">{j.title}</h3>
              {j.summary && <p className="mt-2 text-[15px] leading-[22px] text-[#4a5668] line-clamp-2">{j.summary}</p>}
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-body text-[14px] text-muted">
                <span className="flex items-center gap-1.5"><Icon name="pin" className="h-4 w-4" />{j.location}</span>
                <span className="flex items-center gap-1.5"><Icon name="globe" className="h-4 w-4" />{j.workType}</span>
                <span className="flex items-center gap-1.5"><Icon name="clock" className="h-4 w-4" />{j.employmentType}</span>
                {j.salary && <span className="flex items-center gap-1.5"><Icon name="coin" className="h-4 w-4" />{j.salary}</span>}
              </p>
            </div>
            <span className="text-[15px] font-semibold text-black"><CardCta>View role</CardCta></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
