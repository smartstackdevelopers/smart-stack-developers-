import { Link } from 'react-router-dom';
import ContentList from '../ContentList';
import { Badge, fmtDate } from '../ui';

export default function Jobs() {
  return (
    <ContentList section="jobs" title="Job posts" newLabel="New job post" statuses={['open', 'draft', 'closed']}
      sub="Open roles appear on the Careers page with their own application form."
      emptyText="Create a job post, set it to Open, and it appears on the Careers page."
      columns={[
        { key: 'title', label: 'Role', render: (r) => <div><p className="font-semibold">{r.title}</p><p className="text-[12px] text-[#66758a]">{[r.department, r.location, r.work_type].filter(Boolean).join(' · ')}</p></div> },
        { key: 'employment_type', label: 'Type', className: 'hidden md:table-cell' },
        { key: 'applicants', label: 'Applicants', render: (r) => (
          <Link to={`/admin/applications?job=${r.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-accent hover:underline">
            {r.applicants}{r.new_applicants ? <span className="ml-1.5 rounded-full bg-[#e6f1fc] px-1.5 text-[11px]">{r.new_applicants} new</span> : null}
          </Link>
        ) },
        { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
        { key: 'closes_at', label: 'Closes', render: (r) => (r.closes_at ? fmtDate(r.closes_at) : '—'), className: 'hidden lg:table-cell' },
      ]} />
  );
}
