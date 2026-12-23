/* Clients: details, their projects and updates, shared files, quotes, invoices and the portal link. */
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { del, download, post, put, upload } from '../api';
import { can } from '../roles';
import { Badge, Button, Card, Empty, Input, LoadError, Modal, Pager, PageHeader, SearchBox, Select, Spinner, Table, TextArea, Toggle, fmtDate, timeAgo, useConfirm, useLoad, useToast } from '../ui';
import { copy, money } from './Billing';
import { ReferralCard } from './Growth';

const BLANK = { name: '', company: '', email: '', phone: '', address: '', vat_number: '', notes: '' };
function ClientForm({ value, onChange, err }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Contact name" value={value.name} onChange={set('name')} error={err.name} />
      <Input label="Company" value={value.company} onChange={set('company')} error={err.company} />
      <Input label="Email" type="email" value={value.email} onChange={set('email')} error={err.email} />
      <Input label="Phone" value={value.phone} onChange={set('phone')} error={err.phone} />
      <TextArea className="sm:col-span-2" label="Billing address" rows={2} value={value.address} onChange={set('address')} error={err.address} max={300} />
      <Input label="Their VAT number" value={value.vat_number} onChange={set('vat_number')} error={err.vat_number} hint="If they have one" />
      <TextArea className="sm:col-span-2" label="Private notes" rows={3} value={value.notes} onChange={set('notes')} error={err.notes} max={4000} hint="Only the team sees these" />
    </div>
  );
}

export default function Clients() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState(BLANK);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad(`/clients?${new URLSearchParams({ page, ...(q && { q }) })}`);
  const add = async () => {
    setBusy(true); setErr({});
    try { const c = await post('/clients', f); toast(`${c.name} added`); setF(BLANK); setAdding(false); nav(`/admin/clients/${c.id}`); }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const columns = [
    { key: 'name', label: 'Client', render: (c) => <div><p className="font-semibold">{c.company || c.name}</p><p className="text-[12px] text-[#66758a]">{c.company ? `${c.name} · ` : ''}{c.email}</p></div> },
    { key: 'projects', label: 'Active projects', className: 'hidden md:table-cell', render: (c) => c.active_projects || '—' },
    { key: 'open', label: 'Open', render: (c) => <div className="flex flex-wrap gap-1">{c.open_quotes > 0 && <Badge tone="amber">{c.open_quotes} quote{c.open_quotes > 1 ? 's' : ''}</Badge>}{c.unpaid_invoices > 0 && <Badge tone="blue">{c.unpaid_invoices} unpaid</Badge>}{c.portal_on && <Badge tone="green">Portal</Badge>}</div> },
    { key: 'updated', label: 'Updated', className: 'hidden lg:table-cell', render: (c) => <span className="text-[#66758a]">{timeAgo(c.updated_at)}</span> },
  ];
  return (
    <>
      <PageHeader title="Clients" sub="Companies you quote, invoice and deliver for. Turn an enquiry into a client from the enquiry itself."
        actions={<><Button icon="file" onClick={() => download('/clients/export.csv', 'clients.csv').catch((e) => toast(e.message, 'error'))}>Export CSV</Button><Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add client</Button></>} />
      <div className="mb-4 max-w-sm"><SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, company, email" /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : <Table columns={columns} rows={data?.rows} loading={loading} onRow={(c) => nav(`/admin/clients/${c.id}`)}
          empty={<Empty icon="users" title="No clients yet" action={<Button size="sm" onClick={() => setAdding(true)}>Add the first one</Button>}>Add one here, or press Make client on a won enquiry.</Empty>} />}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
      </Card>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add client" size="max-w-2xl"
        footer={<><Button onClick={() => setAdding(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={add}>Add client</Button></>}>
        <ClientForm value={f} onChange={setF} err={err} />
      </Modal>
    </>
  );
}

const PROJECT_STATUS = [['planning', 'Planning'], ['in_progress', 'In progress'], ['review', 'In review'], ['done', 'Done'], ['on_hold', 'On hold']];
const BLANK_PROJECT = { title: '', status: 'planning', progress: 0, start_date: '', due_date: '', summary: '' };
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Project({ p, files, onChange, onFile }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const save = async () => {
    setBusy('save');
    try { await put(`/clients/projects/${p.id}`, { ...edit, start_date: edit.start_date || null, due_date: edit.due_date || null }); setEdit(null); toast('Project saved'); onChange(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const addUpdate = async () => {
    setBusy('upd');
    try { await post(`/clients/projects/${p.id}/updates`, { text }); setText(''); toast('Update posted; the client sees it in the portal'); onChange(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete "${p.title}"?`, text: 'Its updates are deleted too. Shared files stay with the client.', ok: 'Delete', danger: true }))) return;
    try { await del(`/clients/projects/${p.id}`); onChange(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <li className="rounded-xl border border-[#e3e8ef] p-4">
      {edit ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input className="sm:col-span-2" label="Project" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} max={160} />
          <Select label="Status" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })} options={PROJECT_STATUS} />
          <Input label="Progress (%)" type="number" min={0} value={edit.progress} onChange={(e) => setEdit({ ...edit, progress: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
          <Input label="Start" type="date" value={edit.start_date || ''} onChange={(e) => setEdit({ ...edit, start_date: e.target.value })} />
          <Input label="Target date" type="date" value={edit.due_date || ''} onChange={(e) => setEdit({ ...edit, due_date: e.target.value })} />
          <TextArea className="sm:col-span-2" label="Summary the client sees" rows={3} value={edit.summary} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} max={3000} />
          <div className="flex gap-2 sm:col-span-2"><Button variant="primary" size="sm" loading={busy === 'save'} onClick={save}>Save</Button><Button size="sm" onClick={() => setEdit(null)}>Cancel</Button><Button size="sm" variant="danger" className="ml-auto" onClick={remove}>Delete project</Button></div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-[#0f1f36]">{p.title}</h3><Badge status={p.status}>{PROJECT_STATUS.find(([v]) => v === p.status)[1]}</Badge>
            <Button size="sm" variant="ghost" icon="edit" className="ml-auto" onClick={() => setEdit({ ...p, start_date: p.start_date?.slice(0, 10) || '', due_date: p.due_date?.slice(0, 10) || '' })}>Edit</Button>
          </div>
          <div className="mt-3 h-2 rounded-full bg-[#eef1f5]"><div className="h-2 rounded-full bg-accent" style={{ width: `${p.progress}%` }} /></div>
          <p className="mt-1.5 text-[12px] text-[#66758a]">{p.progress}%{p.start_date && ` · started ${fmtDate(p.start_date)}`}{p.due_date && ` · target ${fmtDate(p.due_date)}`}</p>
          {p.summary && <p className="mt-2 text-[14px] whitespace-pre-line text-[#3b4a5e]">{p.summary}</p>}
        </>
      )}
      <div className="mt-4 grid gap-2">
        <TextArea label="Post an update for the client" rows={2} value={text} onChange={(e) => setText(e.target.value)} max={3000} placeholder="This week we finished the booking screens…" />
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="primary" disabled={!text.trim()} loading={busy === 'upd'} onClick={addUpdate}>Post update</Button><Button size="sm" icon="upload" onClick={() => onFile(p.id)}>Share a file</Button></div>
      </div>
      {(p.updates.length > 0 || files.length > 0) && (
        <ul className="mt-4 grid gap-2 border-t border-[#eef1f5] pt-3">
          {files.map((f) => <FileRow key={`f${f.id}`} f={f} onChange={onChange} />)}
          {p.updates.map((u) => (
            <li key={u.id} className="group flex gap-2 text-[13px]">
              <span className="w-24 shrink-0 text-[#98a4b3]">{fmtDate(u.created_at)}</span>
              <span className="flex-1 whitespace-pre-line text-[#3b4a5e]">{u.text}<span className="text-[#98a4b3]"> · {u.by_name}</span></span>
              <button type="button" className="text-[#98a4b3] opacity-0 group-hover:opacity-100 hover:text-[#b0352a] focus:opacity-100" aria-label="Delete update" onClick={() => del(`/clients/updates/${u.id}`).then(onChange)}><Icon name="trash" className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function FileRow({ f, onChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const remove = async () => {
    if (!(await confirm({ title: `Remove ${f.original_name}?`, text: 'The client can no longer download it.', ok: 'Remove', danger: true }))) return;
    try { await del(`/clients/files/${f.id}`); onChange(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <li className="flex items-center gap-2 text-[13px]">
      <Icon name="file" className="h-4 w-4 shrink-0 text-accent" />
      <button type="button" className="truncate font-semibold text-accent hover:underline" onClick={() => download(`/clients/files/${f.id}`, f.original_name).catch((e) => toast(e.message, 'error'))}>{f.original_name}</button>
      <span className="shrink-0 text-[#98a4b3]">{kb(f.size)} · {fmtDate(f.created_at)}</span>
      <button type="button" className="ml-auto text-[#98a4b3] hover:text-[#b0352a]" aria-label={`Remove ${f.original_name}`} onClick={remove}><Icon name="trash" className="h-4 w-4" /></button>
    </li>
  );
}

export function ClientDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const { data: c, error, loading, reload, setData } = useLoad(`/clients/${id}`);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState({});
  const [proj, setProj] = useState(null);
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);
  const fileFor = useRef(null);
  if (error) return <LoadError error={error} retry={reload} />;
  if (loading && !c) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;

  const run = async (what, fn) => { setBusy(what); try { await fn(); } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(''); } };
  const saveClient = () => run('client', async () => { await put(`/clients/${id}`, edit); setEdit(null); setErr({}); toast('Saved'); reload(); });
  const portal = (body, msg) => run('portal', async () => { const r = await post(`/clients/${id}/portal`, body); setData((d) => ({ ...d, portal_on: !!r.portalUrl, portalUrl: r.portalUrl })); toast(msg); });
  const newLink = async () => {
    if (!(await confirm({ title: 'Make a new portal link?', text: 'The old link stops working at once. Send the new one to the client.', ok: 'New link' }))) return;
    portal({ on: true, newLink: true }, 'New link made');
  };
  const addProject = () => run('proj', async () => { await post(`/clients/${id}/projects`, { ...proj, start_date: proj.start_date || null, due_date: proj.due_date || null }); setProj(null); toast('Project added'); reload(); });
  const pickFile = (projectId) => { fileFor.current = projectId; fileRef.current?.click(); };
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { toast('Files must be under 4 MB', 'error'); return; }
    run('file', async () => { await upload(`/clients/${id}/files`, file, 'file', { project_id: fileFor.current }); toast(`${file.name} shared`); reload(); });
  };
  const removeClient = async () => {
    if (!(await confirm({ title: `Delete ${c.name}?`, text: 'Their projects, updates and shared files are deleted. Clients with quotes or invoices cannot be deleted.', ok: 'Delete client', danger: true }))) return;
    run('del', async () => { await del(`/clients/${id}`); toast('Client deleted'); nav('/admin/clients'); });
  };
  const looseFiles = c.files.filter((f) => !f.project_id || !c.projects.some((p) => p.id === f.project_id));

  return (
    <>
      <PageHeader title={c.company || c.name} sub={c.company ? `${c.name} · ${c.email}` : c.email}
        back={<Link to="/admin/clients" className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#66758a] hover:text-accent"><Icon name="left" className="h-4 w-4" />Clients</Link>}
        actions={<div className="flex flex-wrap gap-2">
          <Link to={`/admin/quotes/new?client=${c.id}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-accent bg-accent px-4 text-[14px] font-semibold text-white hover:bg-[#0969c3]"><Icon name="plus" className="h-4 w-4" />New quote</Link>
          {can(user, 'billing') && <Link to={`/admin/invoices/new?client=${c.id}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]">New invoice</Link>}
        </div>} />
      <input ref={fileRef} type="file" hidden onChange={onFile} accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,.gif,.zip" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-6">
          <Card title="Projects" actions={<Button size="sm" icon="plus" onClick={() => setProj(BLANK_PROJECT)}>Add project</Button>}>
            {proj && (
              <div className="mb-4 grid gap-3 rounded-xl bg-[#f6f8fb] p-4 sm:grid-cols-2">
                <Input className="sm:col-span-2" label="Project" value={proj.title} onChange={(e) => setProj({ ...proj, title: e.target.value })} max={160} placeholder="e.g. Booking app" />
                <Select label="Status" value={proj.status} onChange={(e) => setProj({ ...proj, status: e.target.value })} options={PROJECT_STATUS} />
                <Input label="Target date" type="date" value={proj.due_date} onChange={(e) => setProj({ ...proj, due_date: e.target.value })} />
                <TextArea className="sm:col-span-2" label="Summary the client sees" rows={2} value={proj.summary} onChange={(e) => setProj({ ...proj, summary: e.target.value })} max={3000} />
                <div className="flex gap-2 sm:col-span-2"><Button variant="primary" size="sm" loading={busy === 'proj'} disabled={!proj.title.trim()} onClick={addProject}>Add project</Button><Button size="sm" onClick={() => setProj(null)}>Cancel</Button></div>
              </div>
            )}
            {c.projects.length ? <ul className="grid gap-4">{c.projects.map((p) => <Project key={p.id} p={p} files={c.files.filter((f) => f.project_id === p.id)} onChange={reload} onFile={pickFile} />)}</ul>
              : !proj && <Empty icon="layers" title="No projects yet">Add one to share progress and files in the client portal.</Empty>}
          </Card>
          <Card title="Shared files" actions={<Button size="sm" icon="upload" loading={busy === 'file'} onClick={() => pickFile(null)}>Share a file</Button>}>
            {looseFiles.length ? <ul className="grid gap-2">{looseFiles.map((f) => <FileRow key={f.id} f={f} onChange={reload} />)}</ul> : <p className="text-[13px] text-[#98a4b3]">Files shared outside a project show here. Up to 4 MB each.</p>}
          </Card>
          <Card title="Quotes and invoices" pad={false}>
            {c.quotes.length + (c.invoices?.length || 0) ? (
              <ul className="divide-y divide-[#eef1f5]">
                {c.quotes.map((q) => <li key={`q${q.id}`}><Link to={`/admin/quotes/${q.id}`} className="flex items-center gap-3 px-5 py-3 text-[14px] hover:bg-[#f6f8fb]"><span className="w-28 font-semibold">{q.number}</span><span className="min-w-0 flex-1 truncate">{q.title}</span><span className="font-semibold">{money(q.total)}</span><Badge status={q.status} /></Link></li>)}
                {(c.invoices || []).map((i) => <li key={`i${i.id}`}><Link to={`/admin/invoices/${i.id}`} className="flex items-center gap-3 px-5 py-3 text-[14px] hover:bg-[#f6f8fb]"><span className="w-28 font-semibold">{i.number}</span><span className="min-w-0 flex-1 truncate">{i.title}</span><span className="font-semibold">{money(i.total)}</span><Badge status={i.status} /></Link></li>)}
              </ul>
            ) : <p className="px-5 py-6 text-[13px] text-[#98a4b3]">None yet.</p>}
          </Card>
        </div>
        <div className="grid content-start gap-6">
          <Card title="Client portal" actions={<Badge tone={c.portal_on ? 'green' : 'gray'}>{c.portal_on ? 'Open' : 'Closed'}</Badge>}>
            <div className="grid gap-3">
              <Toggle label="Portal open" hint="A private page where the client follows projects, downloads files and sees quotes and invoices" checked={c.portal_on} onChange={(on) => portal({ on }, on ? 'Portal opened' : 'Portal closed')} />
              {c.portalUrl && <>
                <p className="rounded-lg bg-[#f6f8fb] px-3 py-2 font-mono text-[12px] break-all text-[#3b4a5e]">{c.portalUrl}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" icon="copy" onClick={() => copy(c.portalUrl, toast)}>Copy</Button>
                  <a href={c.portalUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-[#d5dce6] px-3 text-[13px] font-semibold hover:bg-[#f3f6fa]">Open</a>
                  <Button size="sm" icon="mail" loading={busy === 'mail'} onClick={() => run('mail', async () => { await post(`/clients/${id}/portal/email`); toast(`Link emailed to ${c.email}`); })}>Email it</Button>
                  <Button size="sm" variant="ghost" onClick={newLink}>New link</Button>
                </div>
              </>}
            </div>
          </Card>
          <ReferralCard clientId={id} />
          <Card title="Details" actions={!edit && <Button size="sm" variant="ghost" icon="edit" onClick={() => { setEdit({ ...BLANK, ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, c[k] || ''])) }); setErr({}); }}>Edit</Button>}>
            {edit ? (
              <div className="grid gap-4"><ClientForm value={edit} onChange={setEdit} err={err} />
                <div className="flex gap-2"><Button variant="primary" size="sm" loading={busy === 'client'} onClick={saveClient}>Save</Button><Button size="sm" onClick={() => setEdit(null)}>Cancel</Button></div></div>
            ) : (
              <dl className="grid gap-2.5 text-[14px]">
                {[['Contact', c.name], ['Company', c.company], ['Email', c.email], ['Phone', c.phone], ['Address', c.address], ['VAT number', c.vat_number], ['Notes', c.notes]].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><dt className="text-[12px] text-[#66758a]">{k}</dt><dd className="whitespace-pre-line text-[#1d2b3f]">{v}</dd></div>
                ))}
              </dl>
            )}
          </Card>
          {c.enquiries.length > 0 && (
            <Card title="Enquiries">
              <ul className="grid gap-2 text-[13px]">{c.enquiries.map((e) => <li key={e.id} className="flex items-center gap-2"><span className="flex-1 truncate">{e.service || 'General'} · {fmtDate(e.created_at)}</span>{e.value_gbp != null && <span>£{e.value_gbp.toLocaleString('en-GB')}</span>}<Badge status={e.status} /></li>)}</ul>
            </Card>
          )}
          {can(user, 'settings') && <Button variant="danger" className="w-fit" loading={busy === 'del'} onClick={removeClient}>Delete client</Button>}
        </div>
      </div>
    </>
  );
}
