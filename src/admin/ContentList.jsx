/* List screen shared by job posts, blog posts and projects. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Card, Empty, LoadError, Pager, PageHeader, SearchBox, Table, Tabs, useLoad } from './ui';

export default function ContentList({ section, title, sub, newLabel, statuses, columns, emptyText, size = 20 }) {
  const nav = useNavigate();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page, size, ...(status && { status }), ...(q && { q }) }).toString();
  const { data, error, loading, reload } = useLoad(`/${section}?${qs}`);
  return (
    <>
      <PageHeader title={title} sub={sub}
        actions={<Link to={`/admin/${section}/new`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white hover:bg-[#0969c3]"><Icon name="plus" className="h-4 w-4" strokeWidth={2} />{newLabel}</Link>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} items={[['', 'All'], ...statuses.map((s) => [s, s[0].toUpperCase() + s.slice(1)])]} />
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={`Search ${title.toLowerCase()}`} />
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <>
            <Table columns={columns} rows={data?.rows} loading={loading} onRow={(r) => nav(`/admin/${section}/${r.id}`)}
              empty={<Empty title={`No ${title.toLowerCase()} here`} action={<Link to={`/admin/${section}/new`} className="text-[14px] font-semibold text-accent">{newLabel}</Link>}>{emptyText}</Empty>} />
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
          </>
        )}
      </Card>
    </>
  );
}
