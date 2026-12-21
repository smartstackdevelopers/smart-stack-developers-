import { U } from '../../data/content';
import ContentList from '../ContentList';
import { Badge } from '../ui';

export default function Projects() {
  return (
    <ContentList section="projects" title="Projects" newLabel="New project" statuses={['published', 'draft']} size={50}
      sub="Case studies and demos on the Success Stories page, in the order shown here (lowest sort number first)."
      emptyText="Add a project with a cover, summary and results."
      columns={[
        { key: 'title', label: 'Project', render: (r) => (
          <div className="flex items-center gap-3">
            {r.cover ? <img src={U(r.cover, 160)} alt="" className="h-10 w-14 shrink-0 rounded object-cover" loading="lazy" /> : <span className="h-10 w-14 shrink-0 rounded bg-[#eef1f5]" />}
            <div className="min-w-0"><p className="line-clamp-1 font-semibold">{r.title}</p><p className="text-[12px] text-[#66758a]">{[r.industry, r.year].filter(Boolean).join(' · ')}</p></div>
          </div>
        ) },
        { key: 'kind', label: 'Type', render: (r) => <Badge status={r.kind}>{r.kind === 'live' ? 'Live client site' : 'Product demo'}</Badge> },
        { key: 'video', label: 'Video', render: (r) => (r.video_url ? 'Yes' : <span className="text-[#98a4b3]">—</span>), className: 'hidden md:table-cell' },
        { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
        { key: 'sort', label: 'Sort', className: 'hidden lg:table-cell' },
      ]} />
  );
}
