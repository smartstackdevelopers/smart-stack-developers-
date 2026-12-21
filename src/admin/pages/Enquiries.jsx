import { useState } from 'react';
import { useAuth } from '../AdminApp';
import { del, download, patch, post } from '../api';
import { can } from '../roles';
import { Avatar, Badge, Button, Card, Drawer, LoadError, Pager, PageHeader, SearchBox, Select, Tabs, Table, TextArea, fmtDateTime, timeAgo, useConfirm, useLoad, useToast, Empty } from '../ui';

const STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'spam'];

export function Notes({ notes, onAdd }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => { if (!text.trim()) return; setBusy(true); try { await onAdd(text.trim()); setText(''); } finally { setBusy(false); } };
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-semibold text-[#0f1f36]">Notes</h3>
      <ul className="mb-3 grid gap-2">
        {(notes || []).slice().reverse().map((n, i) => (
          <li key={i} className="rounded-lg bg-[#f6f8fb] px-3 py-2.5">
            <p className="text-[14px] whitespace-pre-wrap text-[#24324a]">{n.text}</p>
            <p className="mt-1 text-[12px] text-[#98a4b3]">{n.by} · {fmtDateTime(n.at)}</p>
          </li>
        ))}
        {!notes?.length && <li className="text-[13px] text-[#98a4b3]">No notes yet.</li>}
      </ul>
      <TextArea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note for the team" aria-label="New note" />
      <Button className="mt-2" size="sm" variant="primary" loading={busy} onClick={add} disabled={!text.trim()}>Add note</Button>
    </div>
  );
}

function Detail({ row, team, onChange, onClose, canDelete }) {
  const toast = useToast();
  const confirm = useConfirm();
  const set = async (body) => {
    try { onChange(await patch(`/enquiries/${row.id}`, body)); toast('Saved'); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this enquiry?', text: `The enquiry from ${row.name} will be removed for good. Use the Spam status instead if you only want to hide it.`, ok: 'Delete', danger: true }))) return;
    try { await del(`/enquiries/${row.id}`); toast('Enquiry deleted'); onChange(null); onClose(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-3">
        <Avatar name={row.name} size="h-11 w-11 text-[14px]" />
        <div className="min-w-0"><p className="text-[16px] font-semibold">{row.name}</p><p className="text-[13px] text-[#66758a]">Received {fmtDateTime(row.created_at)}</p></div>
      </div>
      <dl className="grid gap-3 rounded-lg border border-[#eef1f5] p-4 text-[14px] sm:grid-cols-2">
        <div><dt className="text-[12px] text-[#66758a]">Email</dt><dd><a className="font-medium text-accent" href={`mailto:${row.email}?subject=${encodeURIComponent(`Your enquiry to Smart Stack Developers`)}`}>{row.email}</a></dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Phone</dt><dd>{row.phone ? <a className="font-medium text-accent" href={`tel:${row.phone.replace(/[^\d+]/g, '')}`}>{row.phone}</a> : '—'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Service</dt><dd className="font-medium">{row.service || '—'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Budget</dt><dd className="font-medium">{row.budget || 'Not given'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">NDA requested</dt><dd className="font-medium">{row.nda ? 'Yes' : 'No'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Sent from</dt><dd className="font-medium">{row.page || '/'}</dd></div>
      </dl>
      <div>
        <h3 className="mb-2 text-[14px] font-semibold">Project details</h3>
        <p className="rounded-lg bg-[#f6f8fb] p-4 text-[14px] leading-[1.6] whitespace-pre-wrap text-[#24324a]">{row.message}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Status" value={row.status} onChange={(e) => set({ status: e.target.value })} options={STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)])} />
        <Select label="Owner" value={row.assigned_to || ''} onChange={(e) => set({ assigned_to: e.target.value ? Number(e.target.value) : null })} options={[['', 'Nobody yet'], ...team.map((t) => [t.id, t.name])]} />
      </div>
      <Notes notes={row.notes} onAdd={async (text) => onChange(await post(`/enquiries/${row.id}/notes`, { text }))} />
      {canDelete && <div className="border-t border-[#eef1f5] pt-4"><Button variant="danger" size="sm" icon="x" onClick={remove}>Delete enquiry</Button></div>}
    </div>
  );
}

export default function Enquiries() {
  const { user } = useAuth();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const qs = new URLSearchParams({ page, ...(status && { status }), ...(q && { q }) }).toString();
  const { data, error, loading, reload, setData } = useLoad(`/enquiries?${qs}`);
  const team = useLoad('/team').data || [];

  const update = (row) => {
    if (!row) { reload(); return; }
    setOpen(row);
    setData((d) => d && { ...d, rows: d.rows.map((r) => (r.id === row.id ? { ...r, ...row, assigned_name: team.find((t) => t.id === row.assigned_to)?.name } : r)) });
  };

  const columns = [
    { key: 'name', label: 'Contact', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} /><div className="min-w-0"><p className="font-semibold">{r.name}</p><p className="text-[12px] text-[#66758a]">{r.email}</p></div></div> },
    { key: 'service', label: 'Service', render: (r) => r.service || '—' },
    { key: 'budget', label: 'Budget', render: (r) => r.budget || '—', className: 'hidden md:table-cell' },
    { key: 'owner', label: 'Owner', render: (r) => r.assigned_name || <span className="text-[#98a4b3]">—</span>, className: 'hidden lg:table-cell' },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    { key: 'created_at', label: 'Received', render: (r) => <span className="text-[#66758a]">{timeAgo(r.created_at)}</span> },
  ];

  return (
    <>
      <PageHeader title="Enquiries" sub="Messages from the website's proposal and contact forms."
        actions={<Button icon="file" onClick={() => download(`/enquiries/export.csv?${new URLSearchParams({ ...(status && { status }), ...(q && { q }) })}`, 'enquiries.csv').catch((e) => toast(e.message, 'error'))}>Export CSV</Button>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} items={[['', 'All active'], ...STATUSES.map((s) => [s, s[0].toUpperCase() + s.slice(1)])]} />
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, email or message" />
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <>
            <Table columns={columns} rows={data?.rows} loading={loading} onRow={setOpen}
              empty={<Empty icon="msg" title="No enquiries here">New messages from the website's forms appear here.</Empty>} />
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
          </>
        )}
      </Card>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `Enquiry from ${open.name}` : ''}>
        {open && <Detail row={open} team={team} onChange={update} onClose={() => setOpen(null)} canDelete={can(user, 'settings')} />}
      </Drawer>
    </>
  );
}
