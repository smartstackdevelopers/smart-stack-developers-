import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { del, download, patch, post } from '../api';
import { can } from '../roles';
import { Avatar, Badge, Button, Card, Drawer, Empty, LoadError, Pager, PageHeader, SearchBox, Select, Spinner, Table, Tabs, fmtDateTime, timeAgo, useConfirm, useLoad, useToast } from '../ui';
import { Notes } from './Enquiries';
import { HiringPanel } from './Hiring';

const STAGES = ['new', 'screening', 'interview', 'offer', 'hired', 'rejected'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function Stars({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)}
          className={`text-[22px] leading-none transition-colors ${n <= (value || 0) ? 'text-[#f2a900]' : 'text-[#d5dce6] hover:text-[#f2c14e]'}`}>★</button>
      ))}
    </div>
  );
}

function Detail({ id, onChange, onClose, canDelete }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data: a, setData, error, reload } = useLoad(`/applications/${id}`);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!a) return <div className="flex justify-center py-16 text-accent"><Spinner /></div>;
  const set = async (body) => {
    try { const r = await patch(`/applications/${a.id}`, body); setData(r); onChange(r); toast('Saved'); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this application?', text: `${a.name}'s application and CV will be removed for good. Do this when they ask you to delete their data.`, ok: 'Delete', danger: true }))) return;
    try { await del(`/applications/${a.id}`); toast('Application deleted'); onChange(null); onClose(); } catch (e) { toast(e.message, 'error'); }
  };
  const links = [['LinkedIn', a.linkedin], ['Portfolio', a.portfolio]].filter(([, v]) => v);
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-3">
        <Avatar name={a.name} size="h-11 w-11 text-[14px]" />
        <div className="min-w-0"><p className="text-[16px] font-semibold">{a.name}</p><p className="text-[13px] text-[#66758a]">{a.job_title} · applied {fmtDateTime(a.created_at)}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {a.cv_file && <Button variant="primary" icon="file" onClick={() => download(`/applications/${a.id}/cv`, a.cv_name || 'cv').catch((e) => toast(e.message, 'error'))}>Download CV</Button>}
        <a href={`mailto:${a.email}?subject=${encodeURIComponent(`Your application: ${a.job_title}`)}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="mail" className="h-4 w-4" />Email</a>
        {links.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="ext" className="h-4 w-4" />{k}</a>)}
      </div>
      <dl className="grid gap-3 rounded-lg border border-[#eef1f5] p-4 text-[14px] sm:grid-cols-2">
        <div><dt className="text-[12px] text-[#66758a]">Email</dt><dd className="font-medium break-all">{a.email}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Phone</dt><dd className="font-medium">{a.phone || '—'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">Based in</dt><dd className="font-medium">{a.location || '—'}</dd></div>
        <div><dt className="text-[12px] text-[#66758a]">CV file</dt><dd className="font-medium break-all">{a.cv_name || 'No file'}</dd></div>
      </dl>
      {a.cover_letter && (
        <div><h3 className="mb-2 text-[14px] font-semibold">About them</h3><p className="rounded-lg bg-[#f6f8fb] p-4 text-[14px] leading-[1.6] whitespace-pre-wrap">{a.cover_letter}</p></div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Stage" value={a.stage} onChange={(e) => set({ stage: e.target.value })} options={STAGES.map((s) => [s, cap(s)])} />
        <div><span className="mb-1.5 block text-[13px] font-semibold text-[#3b4a5e]">Rating</span><Stars value={a.rating} onChange={(rating) => set({ rating })} /></div>
      </div>
      <HiringPanel a={a} onApp={setData} />
      <Notes notes={a.notes} onAdd={async (text) => { const r = await post(`/applications/${a.id}/notes`, { text }); setData(r); }} />
      {canDelete && <div className="border-t border-[#eef1f5] pt-4"><Button variant="danger" size="sm" icon="x" onClick={remove}>Delete application and CV</Button></div>}
    </div>
  );
}

export default function Applications() {
  const { user } = useAuth();
  const [qs, setQs] = useSearchParams();
  const job = qs.get('job') || '';
  const [stage, setStage] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(() => Number(qs.get('open')) || null);
  const params = new URLSearchParams({ page, ...(stage && { stage }), ...(q && { q }), ...(job && { job }) }).toString();
  const { data, error, loading, reload, setData } = useLoad(`/applications?${params}`);
  const jobs = useLoad('/jobs?size=100').data?.rows || [];
  const counts = Object.fromEntries((data?.counts || []).map((c) => [c.stage, c.n]));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const columns = [
    { key: 'name', label: 'Candidate', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name} /><div className="min-w-0"><p className="font-semibold">{r.name}</p><p className="text-[12px] text-[#66758a]">{r.email}</p></div></div> },
    { key: 'job_title', label: 'Role' },
    { key: 'rating', label: 'Rating', render: (r) => (r.rating ? <span className="text-[#f2a900]">{'★'.repeat(r.rating)}</span> : <span className="text-[#98a4b3]">—</span>), className: 'hidden md:table-cell' },
    { key: 'cv', label: 'CV', render: (r) => (r.cv_name ? <Icon name="file" className="h-4 w-4 text-accent" /> : '—'), className: 'hidden md:table-cell' },
    { key: 'stage', label: 'Stage', render: (r) => <Badge status={r.stage} /> },
    { key: 'created_at', label: 'Applied', render: (r) => <span className="text-[#66758a]">{timeAgo(r.created_at)}</span> },
  ];

  return (
    <>
      <PageHeader title="Applications" sub="Candidates who applied through the careers pages. Move them through the stages as you hire." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={stage} onChange={(v) => { setStage(v); setPage(1); }} items={[['', 'All', total], ...STAGES.map((s) => [s, cap(s), counts[s] || 0])]} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select aria-label="Role" value={job} onChange={(e) => { setQs(e.target.value ? { job: e.target.value } : {}); setPage(1); }} options={[['', 'All roles'], ['general', 'General applications'], ...jobs.map((j) => [String(j.id), j.title])]} className="sm:w-60" />
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search candidates" />
        </div>
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <>
            <Table columns={columns} rows={data?.rows} loading={loading} onRow={(r) => setOpen(r.id)}
              empty={<Empty icon="users" title="No applications here">When people apply on the careers pages, they appear here with their CV.</Empty>} />
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
          </>
        )}
      </Card>
      <Drawer open={!!open} onClose={() => setOpen(null)} title="Application" wide>
        {open && <Detail id={open} canDelete={can(user, 'settings')} onClose={() => setOpen(null)}
          onChange={(r) => (r ? setData((d) => d && { ...d, rows: d.rows.map((x) => (x.id === r.id ? { ...x, stage: r.stage, rating: r.rating } : x)) }) : reload())} />}
      </Drawer>
    </>
  );
}
