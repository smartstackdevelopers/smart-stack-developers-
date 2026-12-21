import { useState } from 'react';
import { Badge, Card, LoadError, Pager, PageHeader, SearchBox, Select, Table, fmtDateTime, useLoad } from '../ui';

const ENTITIES = [['', 'Everything'], ['enquiry', 'Enquiries'], ['job', 'Job posts'], ['application', 'Applications'], ['post', 'Blog posts'], ['project', 'Projects'], ['media', 'Media'], ['user', 'Team'], ['settings', 'Settings']];
const TONE = { create: 'green', update: 'blue', delete: 'red', login: 'teal', logout: 'gray', export: 'amber', download: 'amber', login_failed: 'red' };

export default function Audit() {
  const [entity, setEntity] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page, size: 50, ...(entity && { entity }), ...(q && { q }) }).toString();
  const { data, error, loading, reload } = useLoad(`/audit?${qs}`);
  const columns = [
    { key: 'created_at', label: 'When', render: (r) => <span className="whitespace-nowrap text-[#66758a]">{fmtDateTime(r.created_at)}</span> },
    { key: 'user_name', label: 'Who', render: (r) => r.user_name || <span className="text-[#98a4b3]">Website / system</span> },
    { key: 'action', label: 'Action', render: (r) => <Badge tone={TONE[r.action] || 'gray'}>{r.action.replace('_', ' ')}</Badge> },
    { key: 'summary', label: 'What happened' },
    { key: 'ip', label: 'IP', render: (r) => <span className="font-mono text-[12px] text-[#98a4b3]">{r.ip}</span>, className: 'hidden xl:table-cell' },
  ];
  return (
    <>
      <PageHeader title="Activity log" sub="Every change, sign-in, download and export in the admin. Entries cannot be edited." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select aria-label="Area" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }} options={ENTITIES} className="sm:w-56" />
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search the log" />
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <>
            <Table columns={columns} rows={data?.rows} loading={loading} />
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
          </>
        )}
      </Card>
    </>
  );
}
