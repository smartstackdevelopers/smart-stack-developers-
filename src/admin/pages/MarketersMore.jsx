/* Admin → Marketers, part two: performance reports, marketing materials, support tickets,
   follow-up reminders, the fraud and activity log, and the programme settings. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { del, download, post, put, upload } from '../api';
import { useAuth } from '../AdminApp';
import { can } from '../roles';
import {
  Badge, Button, Card, Drawer, Empty, fmtDate, fmtDateTime, Input, LoadError, Modal, PageHeader, Pager, Select, Spinner, Table, Tabs, TextArea, timeAgo,
  Toggle, useConfirm, useLoad, useToast,
} from '../ui';
import { LEAD_LABELS, money, PROJECT_LABELS } from '../../partner/labels';

const Loading = () => <div className="flex justify-center py-16 text-accent"><Spinner className="h-7 w-7" /></div>;
const cur = (o) => Object.entries(o || {}).map(([c, v]) => money(v, c)).join(' · ') || '-';
const today = () => new Date().toISOString().slice(0, 10);

/* ---------- performance reports ---------- */
function Kpi({ label, value, sub }) {
  return <div className="rounded-xl border border-[#e3e8ef] bg-white p-4 break-inside-avoid"><p className="text-[12px] font-semibold tracking-[.3px] text-[#66758a] uppercase">{label}</p><p className="mt-1 text-[20px] font-bold text-[#0f1f36]">{value}</p>{sub && <p className="text-[12px] text-[#7a8798]">{sub}</p>}</div>;
}
const COLS = (first) => [
  { key: 'key', label: first, render: (r) => <span className="font-semibold">{r.name || r.key}</span> },
  { key: 'leads', label: 'Leads' }, { key: 'qualified', label: 'Qualified' }, { key: 'won', label: 'Won' },
  { key: 'conversion', label: 'Conversion', render: (r) => (r.conversion == null ? '-' : `${r.conversion}%`) },
  { key: 'projects', label: 'Projects' }, { key: 'revenue', label: 'Project revenue', render: (r) => cur(r.revenue) },
  ...(first === 'Service' || first === 'Country' ? [] : [{ key: 'commission', label: 'Commission', render: (r) => cur(r.commission) }, { key: 'paid', label: 'Paid', render: (r) => cur(r.paid) }]),
];
export function Reports() {
  const [f, setF] = useState({ from: `${new Date().getFullYear()}-01-01`, to: today(), period: 'month', marketer: '', country: '', service: '', lead_status: '', project_status: '', commission_status: '' });
  const [applied, setApplied] = useState(f);
  const [table, setTable] = useState('marketers');
  const qs = new URLSearchParams(Object.entries(applied).filter(([, v]) => v)).toString();
  const { data: r, error, loading, reload } = useLoad(`/partners/reports?${qs}`);
  const { data: ms } = useLoad('/partners/marketers?size=100');
  const { data: sv } = useLoad('/partners/services');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const rows = r && { marketers: r.byMarketer, countries: r.byCountry, services: r.byService, periods: r.byPeriod }[table];
  const first = { marketers: 'Marketer', countries: 'Country', services: 'Service', periods: { month: 'Month', quarter: 'Quarter', year: 'Year' }[applied.period] }[table];
  return (
    <>
      <PageHeader title="Marketer performance" sub={r ? `${fmtDate(r.from)} to ${fmtDate(r.to)}` : ''}
        actions={<div className="flex gap-2 print:hidden"><Button icon="upload" onClick={() => download(`/partners/reports.csv?${qs}&table=${table}`, `marketers-report-${table}.csv`)}>Export Excel (CSV)</Button><Button icon="file" onClick={() => window.print()}>Print / save as PDF</Button></div>} />
      <Card className="mb-5 print:hidden">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Input label="From" type="date" value={f.from} onChange={set('from')} />
          <Input label="To" type="date" value={f.to} onChange={set('to')} />
          <Select label="Group by" value={f.period} onChange={set('period')} options={[['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']]} />
          <Select label="Marketer" value={f.marketer} onChange={set('marketer')} options={[['', 'All marketers'], ...(ms?.rows || []).filter((m) => m.code).map((m) => [m.id, `${m.name} (${m.code})`])]} />
          <Select label="Country" value={f.country} onChange={set('country')} options={[['', 'All countries'], ...(ms?.countries || []).map((c) => [c.country, c.country])]} />
          <Select label="Service" value={f.service} onChange={set('service')} options={[['', 'All services'], ...(sv?.rows || []).map((s) => [s.id, s.name])]} />
          <Select label="Lead status" value={f.lead_status} onChange={set('lead_status')} options={[['', 'Any'], ...Object.entries(LEAD_LABELS)]} />
          <Select label="Project status" value={f.project_status} onChange={set('project_status')} options={[['', 'Any'], ...Object.entries(PROJECT_LABELS)]} />
          <Select label="Commission status" value={f.commission_status} onChange={set('commission_status')} options={[['', 'Any'], ['pending', 'Pending'], ['approved', 'Approved'], ['paid', 'Paid'], ['cancelled', 'Cancelled']]} />
          <div className="flex items-end"><Button variant="primary" className="w-full" onClick={() => setApplied(f)}>Show report</Button></div>
        </div>
      </Card>
      {error ? <LoadError error={error} retry={reload} /> : !r ? <Loading /> : (
        <div className={loading ? 'opacity-60' : ''}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Kpi label="Marketers" value={r.marketers.registered} sub={`${r.marketers.active} active (lead in 90 days), ${r.marketers.inactive} inactive`} />
            <Kpi label="Pending / rejected" value={`${r.marketers.pending} / ${r.marketers.rejected}`} sub="Applications" />
            <Kpi label="Leads" value={r.leads.leads} sub={`${r.leads.qualified} qualified`} />
            <Kpi label="Won" value={r.leads.won} sub={r.leads.conversion == null ? '' : `${r.leads.conversion}% conversion`} />
            <Kpi label="Projects" value={r.projects.reduce((n, p) => n + p.projects, 0)} sub={r.projects.map((p) => money(p.revenue, p.currency)).join(' · ')} />
          </div>
          {r.commissions.length > 0 && (
            <Card className="mt-5" title="Commission" pad={false}>
              <Table rows={[...r.projects.map((p) => ({ ...p, ...(r.commissions.find((c) => c.currency === p.currency) || {}) })), ...r.commissions.filter((c) => !r.projects.some((p) => p.currency === c.currency))]} rowKey="currency" columns={[
                { key: 'currency', label: 'Currency' }, { key: 'revenue', label: 'Project revenue', render: (x) => money(x.revenue, x.currency) }, { key: 'received', label: 'Client payments', render: (x) => money(x.received, x.currency) },
                { key: 'generated', label: 'Commission generated', render: (x) => money(x.generated, x.currency) }, { key: 'pending', label: 'Pending', render: (x) => money(x.pending, x.currency) },
                { key: 'approved', label: 'Approved', render: (x) => money(x.approved, x.currency) }, { key: 'paid', label: 'Paid', render: (x) => money(x.paid, x.currency) },
              ]} />
            </Card>
          )}
          <div className="mt-5 mb-3 print:hidden"><Tabs items={[['marketers', 'By marketer'], ['countries', 'By country'], ['services', 'By service'], ['periods', `By ${applied.period}`]]} value={table} onChange={setTable} /></div>
          <Card title={`By ${first.toLowerCase()}`} pad={false}><Table rows={rows} rowKey="key" columns={COLS(first)} empty={<Empty icon="chart" title="Nothing in this period" />} /></Card>
          <p className="mt-3 text-[12px] text-[#7a8798]">Leads count by registration date; projects by start date; commission by the date each line was created. Money is never added across currencies.</p>
        </div>
      )}
    </>
  );
}

/* ---------- marketing materials ---------- */
const BLANK_RES = { category: 'Company introduction', title: '', description: '', body: '', link: '', active: true, sort: 100 };
export function Resources() {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useLoad('/partners/resources');
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErr({});
    try { const r = edit.id ? await put(`/partners/resources/${edit.id}`, edit) : await post('/partners/resources', edit); toast('Saved'); setEdit({ ...r, files: edit.files || [] }); reload(); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => { if (!(await confirm({ title: `Delete ${edit.title}?`, text: 'Its files are deleted too. Marketers will no longer see it.', ok: 'Delete', danger: true }))) return; await del(`/partners/resources/${edit.id}`); setEdit(null); reload(); };
  const addFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { const f = await upload(`/partners/resources/${edit.id}/files`, file); setEdit({ ...edit, files: [...(edit.files || []), f] }); reload(); } catch (x) { toast(x.message, 'error'); }
  };
  const removeFile = async (f) => { await del(`/partners/files/${f.id}`); setEdit({ ...edit, files: edit.files.filter((x) => x.id !== f.id) }); reload(); };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e && e.target ? e.target.value : e });
  return (
    <>
      <PageHeader title="Marketing materials" sub="What approved marketers see under Marketing materials: introductions, service details, templates, brochures, banners" actions={<Button variant="primary" icon="plus" onClick={() => setEdit({ ...BLANK_RES })}>Add material</Button>} />
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} onRow={setEdit} empty={<Empty icon="file" title="No materials yet" action={<Button variant="primary" onClick={() => setEdit({ ...BLANK_RES })}>Add the first one</Button>}>For example a company introduction, an email template and the brochure PDF.</Empty>}
            columns={[
              { key: 'title', label: 'Title', render: (r) => <span className="font-semibold">{r.title}</span> }, { key: 'category', label: 'Category' },
              { key: 'files', label: 'Files', render: (r) => r.files.length || '' }, { key: 'active', label: 'Shown', render: (r) => <Badge tone={r.active ? 'green' : 'gray'}>{r.active ? 'Shown' : 'Hidden'}</Badge> },
              { key: 'updated_at', label: 'Updated', render: (r) => fmtDate(r.updated_at) },
            ]} />
        )}
      </Card>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? edit.title : 'Add material'} size="max-w-2xl"
          footer={<>{edit.id && <Button variant="danger" onClick={remove}>Delete</Button>}<Button onClick={() => setEdit(null)}>Close</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Category" value={edit.category} onChange={set('category')} options={data?.categories || []} />
            <Input label="Title" value={edit.title} onChange={set('title')} error={err.title} />
            <Input label="Short description" value={edit.description} onChange={set('description')} className="sm:col-span-2" />
            <TextArea label="Text marketers can copy" hint="For templates: write {name} where the client's name goes" rows={8} value={edit.body} onChange={set('body')} max={20000} className="sm:col-span-2" />
            <Input label="Link" value={edit.link} onChange={set('link')} error={err.link} placeholder="/success-stories or https://…" />
            <Input label="Order" type="number" value={edit.sort} onChange={set('sort')} />
            <Toggle label="Shown to marketers" checked={edit.active} onChange={set('active')} />
          </div>
          <div className="mt-5 border-t border-[#eef1f5] pt-4">
            <div className="mb-2 flex items-center justify-between"><p className="text-[13px] font-semibold text-[#3b4a5e]">Files (PDF, Word, PowerPoint, images, ZIP · 4 MB each)</p>{edit.id ? <label className="cursor-pointer text-[13px] font-semibold text-accent">Upload<input type="file" className="sr-only" onChange={addFile} /></label> : <span className="text-[12px] text-[#7a8798]">Save first to add files</span>}</div>
            <ul className="grid gap-1.5">{(edit.files || []).map((x) => <li key={x.id} className="flex items-center justify-between gap-3 text-[14px]"><button type="button" className="flex items-center gap-2 text-accent hover:underline" onClick={() => download(`/partners/files/${x.id}`, x.name)}><Icon name="file" className="h-4 w-4" />{x.name}</button><Button size="sm" variant="ghost" icon="trash" aria-label="Remove file" onClick={() => removeFile(x)} /></li>)}</ul>
          </div>
        </Modal>
      )}
    </>
  );
}

/* ---------- support tickets ---------- */
export function Tickets() {
  const toast = useToast();
  const [status, setStatus] = useState('open');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useLoad(`/partners/tickets${status === 'all' ? '' : `?status=${status}`}`);
  const t = useLoad(open ? `/partners/tickets/${open}` : null);
  const send = async () => { setBusy(true); try { await post(`/partners/tickets/${open}/reply`, { body: reply }); setReply(''); toast('Reply sent. The marketer is told.'); t.reload(); reload(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const setSt = async (s) => { try { await post(`/partners/tickets/${open}/status`, { status: s }); t.reload(); reload(); } catch (x) { toast(x.message, 'error'); } };
  return (
    <>
      <PageHeader title="Marketer support" sub="Questions from marketers. Replies reach them in their dashboard and by email." />
      <div className="mb-4"><Tabs items={[['open', 'Waiting for us'], ['answered', 'Answered'], ['closed', 'Closed'], ['all', 'All']]} value={status} onChange={setStatus} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data} onRow={(x) => setOpen(x.id)} empty={<Empty icon="msg" title="No tickets here" />} columns={[
            { key: 'ticket_no', label: 'Ticket', render: (x) => <span className="font-mono text-[13px]">{x.ticket_no}</span> },
            { key: 'subject', label: 'Subject', render: (x) => <span className="font-semibold">{x.subject}</span> }, { key: 'category', label: 'Category' },
            { key: 'marketer', label: 'Marketer', render: (x) => `${x.marketer} (${x.marketer_code})` },
            { key: 'status', label: 'Status', render: (x) => <Badge status={x.status} /> }, { key: 'messages', label: 'Messages' },
            { key: 'updated_at', label: 'Last activity', render: (x) => timeAgo(x.updated_at) },
          ]} />
        )}
      </Card>
      {open && (
        <Drawer open onClose={() => setOpen(null)} title={t.data ? `${t.data.ticket_no}: ${t.data.subject}` : 'Ticket'}
          footer={t.data && <Select value={t.data.status} onChange={(e) => setSt(e.target.value)} options={[['open', 'Open'], ['answered', 'Answered'], ['closed', 'Closed']]} />}>
          {!t.data ? <Loading /> : (
            <>
              <p className="mb-4 text-[13px] text-[#66758a]">{t.data.category} · {t.data.marketer} ({t.data.marketer_code}) · {t.data.marketer_email}</p>
              <ol className="grid gap-3">{t.data.messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] rounded-xl px-4 py-3 ${m.user_id ? 'ml-auto bg-[#eaf3fd]' : 'bg-[#f4f6fa]'}`}><p className="text-[14px] leading-6 whitespace-pre-line">{m.body}</p><p className="mt-1 text-[11px] text-[#7a8798]">{m.user_name || t.data.marketer} · {fmtDateTime(m.created_at)}</p></li>
              ))}</ol>
              {t.data.status !== 'closed' && <div className="mt-4 grid gap-2"><TextArea label="Reply" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} max={5000} /><div className="flex justify-end"><Button variant="primary" loading={busy} disabled={reply.trim().length < 2} onClick={send}>Send reply</Button></div></div>}
            </>
          )}
        </Drawer>
      )}
    </>
  );
}

/* ---------- follow-up automation ---------- */
export function Automation() {
  const toast = useToast();
  const finance = can(useAuth().user, 'partner_finance');
  const { data: d, error, reload } = useLoad('/partners/automation');
  const [busy, setBusy] = useState(false);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!d) return <Loading />;
  const run = async () => { setBusy(true); try { const r = await post('/partners/automation/run'); toast(r.sent ? 'Reminder email sent' : r.empty ? 'Nothing to remind about today' : 'Could not send: check Settings → Email sending', r.sent || r.empty ? 'ok' : 'error'); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const List = ({ title, rows, render, empty }) => (
    <Card title={`${title} (${rows.length})`} pad={false}>
      {rows.length ? <ul>{rows.map((x) => <li key={x.id} className="border-b border-[#f1f4f8] px-5 py-2.5 text-[14px] last:border-0">{render(x)}</li>)}</ul> : <p className="px-5 py-6 text-center text-[13px] text-[#98a4b3]">{empty}</p>}
    </Card>
  );
  return (
    <>
      <PageHeader title="Follow-up automation" sub="What the reminders cover today. Marketers are notified in their dashboard (and by email) on every status change, meeting, conversion, commission approval and payout."
        actions={finance && <Button icon="mail" loading={busy} onClick={run}>Send the staff reminder now</Button>} />
      <div className="mb-5 grid gap-3 md:grid-cols-3">
        {[['Staff reminder email', d.settings.staffReminders ? 'On: once a day, at the morning digest hour (UK time)' : 'Off'], ['Emails to marketers', d.settings.emailMarketers ? 'On: important updates also go by email' : 'Off: dashboard notifications only'],
          ['Waiting', `${d.counts.applications} applications · ${d.counts.commissions} commission lines · ${d.counts.payouts} payouts`]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[#e3e8ef] bg-white p-4"><p className="text-[12px] font-semibold tracking-[.3px] text-[#66758a] uppercase">{k}</p><p className="mt-1 text-[14px] font-medium">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <List title="Leads waiting for review over a day" rows={d.review} empty="None" render={(l) => <Link to="/admin/marketers/leads?status=new" className="hover:text-accent">{l.lead_no} · {l.client_name} <span className="text-[12px] text-[#7a8798]">({l.marketer || 'no marketer'}, {timeAgo(l.created_at)})</span></Link>} />
        <List title="Follow-ups due" rows={d.followups} empty="None due" render={(l) => <Link to="/admin/marketers/leads?due=1" className="hover:text-accent">{l.lead_no} · {l.client_name} <span className="text-[12px] text-[#7a8798]">due {fmtDate(l.follow_up_on)}{l.assigned_name ? ` · ${l.assigned_name}` : ''}</span></Link>} />
        <List title="Client meetings in the next 2 days" rows={d.meetings} empty="No meetings booked" render={(l) => <span>{l.lead_no} · {l.client_name} <span className="text-[12px] text-[#7a8798]">{fmtDateTime(l.meeting_at)}{l.assigned_name ? ` · ${l.assigned_name}` : ''}</span></span>} />
        <List title="Tickets waiting for a reply" rows={d.tickets} empty="None" render={(x) => <Link to="/admin/marketers/tickets" className="hover:text-accent">{x.ticket_no} · {x.subject} <span className="text-[12px] text-[#7a8798]">({x.marketer})</span></Link>} />
      </div>
      <p className="mt-4 text-[13px] text-[#7a8798]">Switch the reminders on or off in <Link to="/admin/marketers/settings" className="font-semibold text-accent">Programme settings</Link>. Emails go out through the account in Settings → Email sending.</p>
    </>
  );
}

/* ---------- fraud and activity log ---------- */
export function Fraud() {
  const toast = useToast();
  const [flag, setFlag] = useState('1');
  const [p, setP] = useState(1);
  const { data, error, loading, reload } = useLoad(`/partners/activity?page=${p}${flag === '1' ? '&flag=1' : ''}`);
  const reviewed = async (a) => { try { await post(`/partners/activity/${a.id}/reviewed`); reload(); } catch (x) { toast(x.message, 'error'); } };
  return (
    <>
      <PageHeader title="Fraud and audit log" sub="Flagged: duplicate leads, self-referrals, many applications from one connection, accounts locked by wrong passwords. Every staff change to marketers and money is logged." />
      <div className="mb-4"><Tabs items={[['1', 'Flagged, not reviewed'], ['all', 'All marketer activity']]} value={flag} onChange={(v) => { setFlag(v); setP(1); }} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} empty={<Empty icon="shield" title={flag === '1' ? 'Nothing flagged' : 'No activity yet'} />} columns={[
            { key: 'created_at', label: 'When', render: (a) => fmtDateTime(a.created_at) },
            { key: 'marketer', label: 'Marketer', render: (a) => (a.marketer ? `${a.marketer}${a.marketer_code ? ` (${a.marketer_code})` : ''}` : '-') },
            { key: 'action', label: 'Event', render: (a) => <span className={a.flag ? 'font-semibold text-[#b0352a]' : ''}>{a.action.replace(/_/g, ' ')}</span> },
            { key: 'summary', label: 'Details', render: (a) => <span className="text-[13px]">{a.summary}</span> },
            { key: 'ip', label: 'IP', render: (a) => <span className="font-mono text-[12px]">{a.ip}</span> },
            { key: 'act', label: '', render: (a) => (a.flag ? (a.reviewed ? <Badge tone="green">Reviewed</Badge> : <Button size="sm" onClick={() => reviewed(a)}>Mark reviewed</Button>) : null) },
          ]} />
        )}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setP} />}
      </Card>
      {data?.staff?.length > 0 && (
        <Card title="Latest staff actions" className="mt-5" pad={false}>
          <ul>{data.staff.map((a, i) => <li key={i} className="border-b border-[#f1f4f8] px-5 py-2.5 text-[13px] last:border-0"><strong>{a.user_name}</strong> · {a.action} · {a.summary} <span className="text-[#98a4b3]">· {fmtDateTime(a.created_at)}</span></li>)}</ul>
          <p className="px-5 py-3 text-[12px] text-[#7a8798]">The full log is in Administration → <Link to="/admin/audit" className="font-semibold text-accent">Activity log</Link>.</p>
        </Card>
      )}
    </>
  );
}

/* ---------- programme settings ---------- */
export function ProgrammeSettings() {
  const toast = useToast();
  const { data, error, reload } = useLoad('/settings');
  const [f, setF] = useState(null);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF({ ...data.partners, methods: (data.partners.methods || []).join('\n') }); }, [data]);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!f) return <Loading />;
  const set = (k) => (e) => setF({ ...f, [k]: e && e.target ? e.target.value : e });
  const save = async () => {
    setBusy(true); setErr({});
    try {
      const r = await put('/settings/partners', { ...f, defaultRate: Number(f.defaultRate), minPayout: Number(f.minPayout), protectDays: Number(f.protectDays), methods: f.methods.split('\n').map((x) => x.trim()).filter(Boolean) });
      setF({ ...r.partners, methods: r.partners.methods.join('\n') }); toast('Programme settings saved');
    } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Programme settings" sub="Rules for the marketer programme" actions={<Button variant="primary" loading={busy} onClick={save}>Save</Button>} />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Applications and leads">
          <div className="grid gap-4">
            <Toggle label="Taking new applications" hint="When off, the Partner Programme page says applications are closed" checked={f.open} onChange={set('open')} />
            <Input label="Lead protection (days)" type="number" value={f.protectDays} onChange={set('protectDays')} error={err.protectDays} hint="How long a registered client stays with the marketer who registered it first" />
            <Input label="Send new applications, leads, tickets and payout requests to" type="email" value={f.notifyEmail} onChange={set('notifyEmail')} error={err.notifyEmail} hint="Empty = the bookings email, or the company email" />
          </div>
        </Card>
        <Card title="Commission and payouts">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Default commission" value={f.defaultType} onChange={set('defaultType')} options={[['percent', 'Percentage of payments'], ['fixed', 'Fixed amount per project']]} />
            <Input label={f.defaultType === 'percent' ? 'Default rate %' : 'Default amount'} type="number" value={f.defaultRate} onChange={set('defaultRate')} error={err.defaultRate} />
            <Input label="Minimum payout" type="number" value={f.minPayout} onChange={set('minPayout')} error={err.minPayout} hint="In the currency of the request" />
            <TextArea label="Payment methods offered" hint="One per line" rows={3} value={f.methods} onChange={set('methods')} error={err.methods} />
          </div>
          <p className="mt-3 text-[12px] text-[#7a8798]">Rates per service and campaigns are set in Services and commission rules; a marketer's own rate in their profile.</p>
        </Card>
        <Card title="Notifications">
          <div className="grid gap-4">
            <Toggle label="Email marketers about important updates" hint="Approval, status changes, meetings, conversions, commission and payouts. They always see them in the dashboard." checked={f.emailMarketers} onChange={set('emailMarketers')} />
            <Toggle label="Daily reminder email to the team" hint="Applications, leads waiting, follow-ups, meetings, commission and payouts to handle. Not sent when there is nothing to do." checked={f.staffReminders} onChange={set('staffReminders')} />
          </div>
        </Card>
        <Card title="Programme terms">
          <TextArea label="Shown on the application form; applicants must accept them" rows={10} value={f.terms} onChange={set('terms')} error={err.terms} max={20000} />
        </Card>
      </div>
    </>
  );
}
