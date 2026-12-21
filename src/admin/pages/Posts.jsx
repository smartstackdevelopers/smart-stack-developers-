import { U } from '../../data/content';
import ContentList from '../ContentList';
import { Badge, fmtDate } from '../ui';

export default function Posts() {
  return (
    <ContentList section="posts" title="Blog / Insights" newLabel="New post" statuses={['published', 'draft', 'archived']}
      sub="Guides and articles on the Insights page. Published posts go live straight away."
      emptyText="Write a guide, publish it, and it appears on the Insights page."
      columns={[
        { key: 'title', label: 'Title', render: (r) => (
          <div className="flex items-center gap-3">
            {r.cover ? <img src={U(r.cover, 160)} alt="" className="h-10 w-14 shrink-0 rounded object-cover" loading="lazy" /> : <span className="h-10 w-14 shrink-0 rounded bg-[#eef1f5]" />}
            <div className="min-w-0"><p className="line-clamp-1 font-semibold">{r.title}{r.featured && <span className="ml-2 text-[11px] font-bold text-[#b26b00]">★ Featured</span>}</p><p className="text-[12px] text-[#66758a]">{[r.kicker, r.topic].filter(Boolean).join(' · ')}</p></div>
          </div>
        ) },
        { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
        { key: 'published_at', label: 'Date', render: (r) => fmtDate(r.published_at || r.created_at), className: 'hidden md:table-cell' },
        { key: 'updated_at', label: 'Updated', render: (r) => fmtDate(r.updated_at), className: 'hidden lg:table-cell' },
      ]} />
  );
}
