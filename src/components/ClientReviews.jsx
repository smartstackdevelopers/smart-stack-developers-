import { useEffect, useState } from 'react';
import { API } from '../data/live';

/* Reviews real clients sent through their private link and agreed to show. Approved in
   the admin; nothing renders until there is at least one. */
export default function ClientReviews({ className = '' }) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let on = true;
    fetch(`${API}/public/reviews`).then((r) => (r.ok ? r.json() : [])).then((x) => on && Array.isArray(x) && setList(x)).catch(() => {});
    return () => { on = false; };
  }, []);
  if (!list.length) return null;
  const avg = list.reduce((n, r) => n + r.rating, 0) / list.length;
  return (
    <div className={className}>
      <p className="font-body text-[15px] text-muted"><span className="text-[18px] text-[#f5a623]" aria-hidden="true">★</span> <b className="text-heading">{avg.toFixed(1)} out of 5</b> from {list.length} verified client review{list.length > 1 ? 's' : ''}</p>
      <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, 6).map((r) => (
          <li key={r.id} className="flex flex-col rounded-xl border border-line bg-white p-6">
            <p className="text-[17px] tracking-[2px] text-[#f5a623]" aria-label={`${r.rating} out of 5 stars`}>{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></p>
            <blockquote className="mt-3 flex-1 font-body text-[16px] leading-[1.55] text-[#3d4f63]">“{r.text}”</blockquote>
            <p className="mt-4 font-body text-[14px]"><b className="text-heading">{r.name}</b>{(r.role || r.company) && <span className="text-muted"> · {[r.role, r.company].filter(Boolean).join(', ')}</span>}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
