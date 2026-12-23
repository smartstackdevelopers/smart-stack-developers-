/* Screens of the marketer dashboard (/partner). Every list comes from /api/v1/partner and holds
   only the signed-in marketer's own leads, clients, projects, commission and payouts. */
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { download, post, put, upload } from '../admin/api';
import {
  Badge, Button, Card, Empty, fmtDate, fmtDateTime, Input, LoadError, Modal, PageHeader, Pager, SearchBox, Select, Spinner, Table, Tabs, TextArea, timeAgo,
  useConfirm, useLoad, useToast,
} from '../admin/ui';
import { usePartner } from './PartnerApp';

import { fileSize as size, KIND, LEAD_LABELS, LEAD_TONE, money, PROJECT_LABELS, TICKET_CATEGORIES } from './labels';

const LeadBadge = ({ s }) => <Badge tone={LEAD_TONE[s]}>{LEAD_LABELS[s] || s}</Badge>;
const rateText = (r, cur) => (r?.rate_type === 'fixed' ? `${money(r.rate, cur || 'GBP')} per project` : `${Number(r?.rate)}% of what the client pays`);
const portalLink = (l) => (l ? `/partner${l === '/' ? '' : l}` : '/partner/notifications');
const Loading = () => <div className="flex justify-center py-16 text-accent"><Spinner className="h-7 w-7" /></div>;

function Stat({ label, value, sub, icon, to }) {
  const body = (
    <div className="flex h-full items-start gap-3 rounded-xl border border-[#e3e8ef] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.04)] transition-colors hover:border-accent">
      {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eaf3fd] text-accent"><Icon name={icon} className="h-[18px] w-[18px]" /></span>}
      <span className="min-w-0"><span className="block text-[12px] font-semibold tracking-[.3px] text-[#66758a] uppercase">{label}</span><span className="mt-0.5 block text-[22px] font-bold text-[#0f1f36]">{value}</span>{sub && <span className="block text-[12px] text-[#7a8798]">{sub}</span>}</span>
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}
function Balances({ rows }) {
  if (!rows?.length) return <p className="text-[14px] text-[#66758a]">No commission yet. You earn commission when a client you introduced pays us.</p>;
  return (
    <div className="grid gap-3">
      {rows.map((b) => (
        <div key={b.currency} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[['Earned', b.earned], ['Pending approval', b.pending], ['Approved, available', b.available], ['In a payout request', b.requested], ['Paid to you', b.paid]].map(([l, v]) => (
            <div key={l} className="rounded-lg bg-[#f6f8fb] px-3 py-2.5"><p className="text-[12px] text-[#66758a]">{l}</p><p className="text-[16px] font-bold text-[#0f1f36]">{money(v, b.currency)}</p></div>
          ))}
        </div>
      ))}
    </div>
  );
}
function CopyBox({ label, value }) {
  const toast = useToast();
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-[#3b4a5e]">{label}</p>
      <div className="flex gap-2">
        <input readOnly value={value} className="w-full min-w-0 rounded-lg border border-[#d5dce6] bg-[#f6f8fb] px-3 py-2 text-[14px]" onFocus={(e) => e.target.select()} />
        <Button icon="copy" onClick={() => navigator.clipboard?.writeText(value).then(() => toast('Copied'), () => toast('Copy it by hand', 'error'))}>Copy</Button>
      </div>
    </div>
  );
}

/* ---------- dashboard ---------- */
export function Dashboard() {
  const { marketer } = usePartner();
  const { data: d, error, reload } = useLoad('/dashboard');
  if (error) return <LoadError error={error} retry={reload} />;
  if (!d) return <Loading />;
  return (
    <>
      <PageHeader title={`Welcome, ${marketer.name.split(' ')[0]}`} sub={`Marketer ID ${marketer.code}`} actions={<Link to="/partner/leads?new=1"><Button variant="primary" icon="plus">Register a lead</Button></Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat icon="target" label="Total leads" value={d.leads.total} to="/partner/leads" />
        <Stat icon="plus" label="New / in review" value={d.leads.new} to="/partner/leads?status=new" />
        <Stat icon="check" label="Qualified" value={d.leads.qualified} to="/partner/leads?status=qualified" />
        <Stat icon="msg" label="In discussion" value={d.leads.discussion} sub="Contacted to negotiation" to="/partner/leads?status=open" />
        <Stat icon="award" label="Won" value={d.leads.won} to="/partner/leads?status=won" />
        <Stat icon="x" label="Rejected / lost" value={d.leads.rejected} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat icon="layers" label="Active projects" value={d.projects.active} to="/partner/projects" />
        <Stat icon="check" label="Completed projects" value={d.projects.completed} to="/partner/projects" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Commission" actions={<Link to="/partner/commissions" className="text-[13px] font-semibold text-accent">Statement</Link>}><Balances rows={d.balances} /></Card>
        <Card title="Your referral link">
          <CopyBox label="Share it with businesses" value={d.referralLink} />
          <p className="mt-2 text-[12px] leading-5 text-[#7a8798]">When someone opens our website through this link and sends the contact form, the enquiry is added to your leads automatically.</p>
        </Card>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Latest leads" pad={false} actions={<Link to="/partner/leads" className="text-[13px] font-semibold text-accent">All leads</Link>}>
          {d.recent.length ? (
            <ul>{d.recent.map((l) => (
              <li key={l.id}><Link to={`/partner/leads/${l.id}`} className="flex items-center justify-between gap-3 border-b border-[#f1f4f8] px-5 py-3 last:border-0 hover:bg-[#f7faff]">
                <span className="min-w-0"><span className="block truncate text-[14px] font-semibold">{l.client_name}</span><span className="block text-[12px] text-[#7a8798]">{l.lead_no} · {timeAgo(l.updated_at)}</span></span><LeadBadge s={l.status} />
              </Link></li>))}</ul>
          ) : <Empty icon="target" title="No leads yet" action={<Link to="/partner/leads?new=1"><Button variant="primary">Register your first lead</Button></Link>}>Register the businesses you introduce to us.</Empty>}
        </Card>
        <Card title="Notifications" pad={false} actions={<Link to="/partner/notifications" className="text-[13px] font-semibold text-accent">All</Link>}>
          {d.notifications.length ? (
            <ul>{d.notifications.map((n) => (
              <li key={n.id}><Link to={portalLink(n.link)} className="block border-b border-[#f1f4f8] px-5 py-3 last:border-0 hover:bg-[#f7faff]">
                <span className={`block text-[14px] ${n.read_at ? '' : 'font-semibold'}`}>{n.title}</span><span className="block text-[12px] text-[#7a8798]">{timeAgo(n.created_at)}</span>
              </Link></li>))}</ul>
          ) : <Empty icon="clock" title="Nothing yet">Updates about your leads, commission and payouts appear here.</Empty>}
        </Card>
      </div>
    </>
  );
}

/* ---------- leads ---------- */
const BLANK_LEAD = { client_name: '', company: '', email: '', phone: '', whatsapp: '', country: '', service_id: '', budget: '', description: '', website: '', source: '', expected_close: '', notes: '' };
function NewLead({ open, onClose, onDone }) {
  const toast = useToast();
  const { data: sv } = useLoad(open ? '/services' : null);
  const [f, setF] = useState(BLANK_LEAD);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const svc = sv?.services.find((s) => String(s.id) === String(f.service_id));
  const save = async () => {
    setBusy(true); setErr({});
    try {
      const l = await post('/leads', { ...f, service_id: f.service_id ? Number(f.service_id) : null });
      toast(l.under_check ? `${l.lead_no} registered. We already know this client, so our team will check who it belongs to.` : `${l.lead_no} registered`);
      setF(BLANK_LEAD); onDone(l);
    } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Register a lead" size="max-w-2xl" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Register lead</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Client name *" value={f.client_name} onChange={set('client_name')} error={err.client_name} />
        <Input label="Company" value={f.company} onChange={set('company')} />
        <Input label="Email" type="email" value={f.email} onChange={set('email')} error={err.email} hint="Email or phone is needed" />
        <Input label="Phone" value={f.phone} onChange={set('phone')} error={err.phone} />
        <Input label="WhatsApp" value={f.whatsapp} onChange={set('whatsapp')} />
        <Input label="Country" value={f.country} onChange={set('country')} />
        <Select label="Service needed" value={f.service_id} onChange={set('service_id')} options={[['', 'Choose a service'], ...(sv?.services || []).map((s) => [s.id, s.name])]} error={err.service_id}
          hint={svc ? `Your commission: ${rateText(svc.rate)}` : undefined} />
        <Input label="Estimated budget" value={f.budget} onChange={set('budget')} placeholder="e.g. £3,000" />
        <Input label="Client website" value={f.website} onChange={set('website')} error={err.website} placeholder="https://" />
        <Input label="Expected closing date" type="date" value={f.expected_close} onChange={set('expected_close')} />
        <Input label="Lead source" value={f.source} onChange={set('source')} placeholder="e.g. LinkedIn, personal contact" className="sm:col-span-2" />
      </div>
      <div className="mt-4 grid gap-4">
        <TextArea label="Project description *" rows={4} value={f.description} onChange={set('description')} error={err.description} max={5000} />
        <TextArea label="Notes for our team" rows={2} value={f.notes} onChange={set('notes')} />
      </div>
      {sv && <p className="mt-3 text-[12px] leading-5 text-[#7a8798]">Each lead is checked against our records. A client you register stays yours for {sv.protectDays} days. You can attach files after registering.</p>}
    </Modal>
  );
}

export function Leads() {
  const nav = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [status, setStatus] = useState(params.get('status') || 'all');
  const [q, setQ] = useState('');
  const [p, setP] = useState(1);
  const [open, setOpen] = useState(params.get('new') === '1');
  const { data, error, loading, reload } = useLoad(`/leads?page=${p}&q=${encodeURIComponent(q)}${status === 'all' ? '' : `&status=${status}`}`);
  const tabs = [['all', 'All'], ['open', 'Open'], ...Object.entries(LEAD_LABELS)];
  return (
    <>
      <PageHeader title="My leads" sub="Every business you have introduced and where it stands" actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Register a lead</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs items={tabs} value={status} onChange={(v) => { setStatus(v); setP(1); }} /><SearchBox value={q} onChange={(v) => { setQ(v); setP(1); }} placeholder="Search leads" /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} onRow={(l) => nav(`/partner/leads/${l.id}`)}
            empty={<Empty icon="target" title="No leads here" action={<Button variant="primary" onClick={() => setOpen(true)}>Register a lead</Button>} />}
            columns={[
              { key: 'lead_no', label: 'Lead', render: (l) => <span className="font-mono text-[13px]">{l.lead_no}</span> },
              { key: 'client_name', label: 'Client', render: (l) => <span><span className="block font-semibold">{l.client_name}</span><span className="block text-[12px] text-[#7a8798]">{l.company}</span></span> },
              { key: 'service', label: 'Service' },
              { key: 'status', label: 'Status', render: (l) => <LeadBadge s={l.status} /> },
              { key: 'salesperson', label: 'Our contact' },
              { key: 'created_at', label: 'Registered', render: (l) => fmtDate(l.created_at) },
            ]} />
        )}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setP} />}
      </Card>
      <NewLead open={open} onClose={() => setOpen(false)} onDone={(l) => { setOpen(false); nav(`/partner/leads/${l.id}`); }} />
    </>
  );
}

export function LeadDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data: l, error, reload } = useLoad(`/leads/${id}`);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!l) return <Loading />;
  const addNote = async () => { setBusy(true); try { await post(`/leads/${id}/notes`, { body: note }); setNote(''); reload(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const addFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { await upload(`/leads/${id}/files`, file); toast('File added'); reload(); } catch (x) { toast(x.message, 'error'); }
  };
  const info = [['Company', l.company], ['Email', l.email], ['Phone', l.phone], ['WhatsApp', l.whatsapp], ['Country', l.country], ['Service', l.service], ['Budget', l.budget], ['Website', l.website],
    ['Expected close', l.expected_close && fmtDate(l.expected_close)], ['Source', l.source], ['Our contact', l.salesperson], ['Meeting', l.meeting_at && fmtDateTime(l.meeting_at)]].filter(([, v]) => v);
  return (
    <>
      <PageHeader back={<Link to="/partner/leads" className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-accent"><Icon name="left" className="h-4 w-4" />My leads</Link>}
        title={l.client_name} sub={`${l.lead_no} · registered ${fmtDate(l.created_at)}`} actions={<LeadBadge s={l.status} />} />
      {l.under_check && <p className="mb-5 rounded-lg bg-[#fff3dc] px-4 py-3 text-[14px] text-[#8a5a00]">We already had a record of this client, so our team is checking who it belongs to. We will update the status when that is settled.</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-5">
          <Card title="Project description"><p className="text-[14px] leading-6 whitespace-pre-line">{l.description}</p>{l.notes && <p className="mt-3 border-t border-[#eef1f5] pt-3 text-[13px] leading-6 whitespace-pre-line text-[#66758a]">Your notes: {l.notes}</p>}</Card>
          <Card title="Timeline">
            <ol className="grid gap-4">
              {l.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${e.kind === 'status' ? 'bg-accent' : 'bg-[#c9d3df]'}`} />
                  <div className="min-w-0">
                    <p className="text-[14px]">{e.kind === 'status' ? <>Status changed to <strong>{e.to_label}</strong></> : e.kind === 'created' ? <strong>Lead registered</strong> : null}{e.body && <span className={`block whitespace-pre-line ${e.kind === 'status' || e.kind === 'created' ? 'text-[#66758a]' : ''}`}>{e.body}</span>}</p>
                    <p className="text-[12px] text-[#98a4b3]">{e.who} · {fmtDateTime(e.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-5 grid gap-2 border-t border-[#eef1f5] pt-4">
              <TextArea label="Add a note for our team" rows={2} value={note} onChange={(e) => setNote(e.target.value)} max={3000} />
              <div className="flex justify-end"><Button variant="primary" size="sm" loading={busy} disabled={note.trim().length < 2} onClick={addNote}>Add note</Button></div>
            </div>
          </Card>
        </div>
        <div className="grid content-start gap-5">
          <Card title="Details"><dl className="grid gap-2.5 text-[14px]">{info.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-[#66758a]">{k}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}</dl></Card>
          <Card title="Files" actions={<label className="cursor-pointer text-[13px] font-semibold text-accent">Attach<input type="file" className="sr-only" onChange={addFile} /></label>}>
            {l.files.length ? <ul className="grid gap-2">{l.files.map((f) => <li key={f.id}><button type="button" className="flex w-full items-center gap-2 text-left text-[14px] text-accent hover:underline" onClick={() => download(`/files/${f.id}`, f.name)}><Icon name="file" className="h-4 w-4 shrink-0" /><span className="truncate">{f.name}</span><span className="ml-auto text-[12px] text-[#98a4b3]">{size(f.size)}</span></button></li>)}</ul>
              : <p className="text-[13px] text-[#7a8798]">PDF, Word, Excel, PowerPoint, images, up to 4 MB each.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}

/* ---------- clients and projects ---------- */
export function Clients() {
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad('/clients');
  return (
    <>
      <PageHeader title="My clients" sub="Leads that became clients" />
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data} rowKey="lead_id" onRow={(c) => nav(`/partner/leads/${c.lead_id}`)} empty={<Empty icon="award" title="No clients yet">When a lead you registered is won, it appears here.</Empty>}
            columns={[{ key: 'client_name', label: 'Client', render: (c) => <span className="font-semibold">{c.client_name}</span> }, { key: 'company', label: 'Company' }, { key: 'country', label: 'Country' },
              { key: 'service', label: 'Service' }, { key: 'projects', label: 'Projects' }, { key: 'lead_no', label: 'Lead' }]} />
        )}
      </Card>
    </>
  );
}
export function Projects() {
  const { data, error, loading, reload } = useLoad('/projects');
  return (
    <>
      <PageHeader title="Projects" sub="Work we are delivering for the clients you introduced (view only)" />
      {error ? <LoadError error={error} retry={reload} /> : loading && !data ? <Loading /> : !data.length ? <Card><Empty icon="layers" title="No projects yet">A project starts when a client you introduced signs with us.</Empty></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="text-[12px] text-[#7a8798]">{p.project_no} · {p.client_company || p.client_name}</p><h2 className="text-[16px] font-bold text-[#0f1f36]">{p.title}</h2></div>
                <Badge status={p.status}>{PROJECT_LABELS[p.status]}</Badge>
              </div>
              <div className="mt-4"><div className="mb-1 flex justify-between text-[12px] text-[#66758a]"><span>Progress</span><span>{p.progress}%</span></div><div className="h-2 rounded-full bg-[#eef1f5]"><div className="h-2 rounded-full bg-accent" style={{ width: `${p.progress}%` }} /></div></div>
              {p.progress_note && <p className="mt-3 text-[13px] leading-5 text-[#3b4a5e]">{p.progress_note}</p>}
              <dl className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
                <div><dt className="text-[#66758a]">Service</dt><dd className="font-medium">{p.service || '-'}</dd></div>
                <div><dt className="text-[#66758a]">Dates</dt><dd className="font-medium">{p.start_date ? fmtDate(p.start_date) : '-'}{p.due_date ? ` to ${fmtDate(p.due_date)}` : ''}</dd></div>
                <div><dt className="text-[#66758a]">Your rate</dt><dd className="font-medium">{p.rate_type === 'fixed' ? money(p.rate, p.currency) : `${Number(p.rate)}%`}</dd></div>
                <div><dt className="text-[#66758a]">Commission so far</dt><dd className="font-medium">{money(p.commission, p.currency)} of {money(p.full_commission, p.currency)}</dd></div>
              </dl>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- commission and payouts ---------- */
export function Commissions() {
  const [status, setStatus] = useState('all');
  const { data, error, loading, reload } = useLoad(`/commissions${status === 'all' ? '' : `?status=${status}`}`);
  return (
    <>
      <PageHeader title="Commission statement" sub="Commission is added when a client payment is received and verified, then approved by our team"
        actions={<Button icon="upload" onClick={() => download(`/commissions.csv${status === 'all' ? '' : `?status=${status}`}`, 'commission-statement.csv')}>Download (Excel / CSV)</Button>} />
      {data && <Card className="mb-5"><Balances rows={data.balances} /></Card>}
      <div className="mb-4"><Tabs items={[['all', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['paid', 'Paid'], ['cancelled', 'Cancelled']]} value={status} onChange={setStatus} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} empty={<Empty icon="coin" title="No commission lines yet" />}
            columns={[
              { key: 'created_at', label: 'Date', render: (r) => fmtDate(r.created_at) },
              { key: 'project_no', label: 'Project', render: (r) => r.project_no ? <span><span className="block font-mono text-[13px]">{r.project_no}</span><span className="block text-[12px] text-[#7a8798]">{r.project}</span></span> : '-' },
              { key: 'kind', label: 'Type', render: (r) => KIND[r.kind] },
              { key: 'base', label: 'Client paid', render: (r) => (r.base_amount == null ? '' : money(r.base_amount, r.currency)) },
              { key: 'amount', label: 'Commission', className: 'text-right', render: (r) => <span className={`font-semibold ${Number(r.amount) < 0 ? 'text-[#b0352a]' : ''}`}>{money(r.amount, r.currency)}</span> },
              { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
              { key: 'note', label: 'Details', render: (r) => <span className="text-[12px] text-[#66758a]">{r.cancel_reason || r.note}{r.payout_no ? ` · ${r.payout_no}` : ''}</span> },
            ]} />
        )}
      </Card>
    </>
  );
}

export function Payouts() {
  const toast = useToast();
  const { marketer } = usePartner();
  const { data, error, loading, reload } = useLoad('/payouts');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ currency: '', method: marketer.payoutMethod || '', details: marketer.payoutDetails || '', note: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const ready = (data?.balances || []).filter((b) => b.available > 0);
  const ask = async () => {
    setBusy(true); setErr({});
    try { const po = await post('/payouts', f); toast(`Payout ${po.payout_no} requested`); setOpen(false); reload(); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Payouts" sub={data ? `You can ask for a payout once your approved commission reaches ${data.minPayout} in a currency` : ''}
        actions={<Button variant="primary" icon="coin" disabled={!ready.length} onClick={() => { setF((x) => ({ ...x, currency: ready[0]?.currency || '' })); setOpen(true); }}>Request a payout</Button>} />
      {data && <Card className="mb-5"><Balances rows={data.balances} /></Card>}
      <Card title="Payment history" pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} empty={<Empty icon="cart" title="No payouts yet" />}
            columns={[
              { key: 'payout_no', label: 'Payout', render: (r) => <span className="font-mono text-[13px]">{r.payout_no}</span> },
              { key: 'created_at', label: 'Requested', render: (r) => fmtDate(r.created_at) },
              { key: 'amount', label: 'Amount', render: (r) => <strong>{money(r.amount, r.currency)}</strong> },
              { key: 'method', label: 'Method' },
              { key: 'status', label: 'Status', render: (r) => <Badge status={r.status === 'requested' ? 'pending' : r.status}>{r.status}</Badge> },
              { key: 'ref', label: 'Paid', render: (r) => (r.status === 'paid' ? <span className="text-[13px]">{fmtDate(r.paid_on)} · {r.paid_method}<span className="block text-[12px] text-[#66758a]">Ref {r.reference}</span></span> : r.reject_reason ? <span className="text-[12px] text-[#b0352a]">{r.reject_reason}</span> : '') },
              { key: 'proof', label: '', render: (r) => (r.proof_file ? <Button size="sm" icon="file" onClick={() => download(`/files/${r.proof_file}`, `${r.payout_no}-proof`)}>Proof</Button> : null) },
            ]} />
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Request a payout" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={ask}>Send request</Button></>}>
        <div className="grid gap-4">
          <Select label="Currency" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} options={ready.map((b) => [b.currency, `${b.currency}: ${money(b.available, b.currency)} available`])} />
          <Select label="Payment method" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} options={[['', 'Choose'], ...(data?.methods || []).map((m) => [m, m])]} error={err.method} />
          <Input label="Where to send it" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} error={err.details} max={200}
            hint="Only what is needed to pay you, e.g. your Wise or Payoneer email, or account name and IBAN. Never a password or card number." />
          <TextArea label="Note (optional)" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <p className="text-[12px] text-[#7a8798]">The request takes all your approved commission in this currency. Our team approves it and adds the payment reference once paid.</p>
        </div>
      </Modal>
    </>
  );
}

/* ---------- marketing materials ---------- */
export function Resources() {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad('/resources');
  const [cat, setCat] = useState('all');
  const groups = useMemo(() => (data?.categories || []).map((c) => [c, data.rows.filter((r) => r.category === c)]).filter(([, l]) => l.length), [data]);
  if (error) return <LoadError error={error} retry={reload} />;
  if (loading && !data) return <Loading />;
  return (
    <>
      <PageHeader title="Marketing materials" sub="Introductions, service details, templates and files you can use with clients" />
      {!data.rows.length ? <Card><Empty icon="file" title="Nothing here yet">Our team adds materials here. Check back soon.</Empty></Card> : (
        <>
          <div className="mb-4"><Tabs items={[['all', 'All'], ...groups.map(([c, l]) => [c, c, l.length])]} value={cat} onChange={setCat} /></div>
          <div className="grid gap-6">
            {groups.filter(([c]) => cat === 'all' || c === cat).map(([c, list]) => (
              <section key={c}>
                <h2 className="mb-3 text-[15px] font-bold text-[#0f1f36]">{c}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {list.map((r) => (
                    <Card key={r.id} title={r.title} actions={r.body ? <Button size="sm" icon="copy" onClick={() => navigator.clipboard?.writeText(r.body).then(() => toast('Copied'))}>Copy text</Button> : null}>
                      {r.description && <p className="text-[13px] text-[#66758a]">{r.description}</p>}
                      {r.body && <p className="mt-2 max-h-48 overflow-y-auto rounded-lg bg-[#f6f8fb] p-3 text-[13px] leading-6 whitespace-pre-line">{r.body}</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent"><Icon name="ext" className="h-4 w-4" />Open link</a>}
                        {r.files.map((f) => <Button key={f.id} size="sm" icon="file" onClick={() => download(`/files/${f.id}`, f.name)}>{f.name}</Button>)}
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}

/* ---------- support ---------- */
export function Support() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useLoad('/tickets');
  const t = useLoad(id ? `/tickets/${id}` : null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ category: TICKET_CATEGORIES[0], subject: '', body: '' });
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const create = async () => {
    setBusy(true); setErr({});
    try { const r = await post('/tickets', f); setOpen(false); setF({ category: TICKET_CATEGORIES[0], subject: '', body: '' }); reload(); nav(`/partner/support/${r.id}`); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  const send = async () => { setBusy(true); try { await post(`/tickets/${id}/reply`, { body: reply }); setReply(''); t.reload(); reload(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const close = async () => { if (!(await confirm({ title: 'Close this ticket?', text: 'Close it if your question is answered. You can open a new ticket at any time.', ok: 'Close ticket' }))) return; await post(`/tickets/${id}/close`); t.reload(); reload(); };
  return (
    <>
      <PageHeader title="Support" sub="Questions about leads, commission, payouts or your account" actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New ticket</Button>} />
      <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        <Card pad={false}>
          {error ? <LoadError error={error} retry={reload} /> : loading && !data ? <Loading /> : !data.length ? <Empty icon="msg" title="No tickets yet" /> : (
            <ul>{data.map((x) => (
              <li key={x.id}><Link to={`/partner/support/${x.id}`} className={`block border-b border-[#f1f4f8] px-4 py-3 last:border-0 hover:bg-[#f7faff] ${String(x.id) === id ? 'bg-[#eef5fd]' : ''}`}>
                <span className="flex items-center justify-between gap-2"><span className="truncate text-[14px] font-semibold">{x.subject}</span><Badge status={x.status} /></span>
                <span className="block text-[12px] text-[#7a8798]">{x.ticket_no} · {x.category} · {timeAgo(x.updated_at)}</span>
              </Link></li>))}</ul>
          )}
        </Card>
        {id ? (t.error ? <LoadError error={t.error} /> : !t.data ? <Loading /> : (
          <Card title={`${t.data.ticket_no}: ${t.data.subject}`} actions={t.data.status !== 'closed' && <Button size="sm" onClick={close}>Close ticket</Button>}>
            <ol className="grid gap-3">
              {t.data.messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] rounded-xl px-4 py-3 ${m.mine ? 'ml-auto bg-[#eaf3fd]' : 'bg-[#f4f6fa]'}`}>
                  <p className="text-[14px] leading-6 whitespace-pre-line">{m.body}</p><p className="mt-1 text-[11px] text-[#7a8798]">{m.who} · {fmtDateTime(m.created_at)}</p>
                </li>
              ))}
            </ol>
            {t.data.status !== 'closed' ? (
              <div className="mt-4 grid gap-2 border-t border-[#eef1f5] pt-4"><TextArea label="Reply" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} /><div className="flex justify-end"><Button variant="primary" loading={busy} disabled={reply.trim().length < 2} onClick={send}>Send</Button></div></div>
            ) : <p className="mt-4 text-[13px] text-[#7a8798]">This ticket is closed.</p>}
          </Card>
        )) : <Card><Empty icon="msg" title="Choose a ticket">Or open a new one with your question.</Empty></Card>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="New support ticket" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={create}>Send</Button></>}>
        <div className="grid gap-4">
          <Select label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={TICKET_CATEGORIES} />
          <Input label="Subject" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} error={err.subject} max={150} />
          <TextArea label="Your question" rows={5} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} error={err.body} max={5000} />
        </div>
      </Modal>
    </>
  );
}

/* ---------- notifications ---------- */
export function Notifications() {
  const { refresh } = usePartner();
  const { data, error, loading, reload } = useLoad('/notifications');
  const readAll = async () => { await post('/notifications/read'); reload(); refresh(); };
  return (
    <>
      <PageHeader title="Notifications" actions={<Button icon="check" onClick={readAll} disabled={!data?.some((n) => !n.read_at)}>Mark all as read</Button>} />
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : loading && !data ? <Loading /> : !data.length ? <Empty icon="clock" title="No notifications yet" /> : (
          <ul>{data.map((n) => (
            <li key={n.id}><Link to={portalLink(n.link)} className="flex gap-3 border-b border-[#f1f4f8] px-5 py-3.5 last:border-0 hover:bg-[#f7faff]">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-accent'}`} />
              <span className="min-w-0"><span className={`block text-[14px] ${n.read_at ? '' : 'font-semibold'}`}>{n.title}</span>{n.body && <span className="block text-[13px] whitespace-pre-line text-[#66758a]">{n.body}</span>}<span className="block text-[12px] text-[#98a4b3]">{fmtDateTime(n.created_at)}</span></span>
            </Link></li>))}</ul>
        )}
      </Card>
    </>
  );
}

/* ---------- profile ---------- */
export function Profile() {
  const { marketer, setMarketer } = usePartner();
  const toast = useToast();
  const { data: sv } = useLoad('/services');
  const [f, setF] = useState({ phone: marketer.phone, whatsapp: marketer.whatsapp, city: marketer.city, address: marketer.address, social: (marketer.social || []).join('\n'), portfolio: marketer.portfolio, payout_method: marketer.payoutMethod, payout_details: marketer.payoutDetails });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setBusy('p'); setErr({});
    try { const r = await put('/profile', { ...f, social: f.social.split('\n').map((x) => x.trim()).filter(Boolean) }); setMarketer(r.marketer); toast('Profile saved'); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(''); }
  };
  const change = async () => {
    setBusy('w'); setErr({});
    try { await post('/password', pw); setPw({ current: '', next: '' }); toast('Password changed'); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(''); }
  };
  return (
    <>
      <PageHeader title="My profile" sub={`${marketer.name} · ${marketer.email}`} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Contact and payment details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Mobile number" value={f.phone} onChange={set('phone')} error={err.phone} />
            <Input label="WhatsApp number" value={f.whatsapp} onChange={set('whatsapp')} />
            <Input label="City" value={f.city} onChange={set('city')} />
            <Input label="Address" value={f.address} onChange={set('address')} />
            <TextArea label="Social media profiles" hint="One link per line" rows={3} value={f.social} onChange={set('social')} className="sm:col-span-2" />
            <Input label="Portfolio or website" value={f.portfolio} onChange={set('portfolio')} className="sm:col-span-2" />
            <Select label="Preferred payment method" value={f.payout_method} onChange={set('payout_method')} error={err.payout_method} options={[['', 'Choose'], ...(sv?.methods || []).map((m) => [m, m])]} />
            <Input label="Payment details" value={f.payout_details} onChange={set('payout_details')} error={err.payout_details} max={200} hint="Your Wise or Payoneer email, or account name and IBAN. Never a password or card number." />
          </div>
          <div className="mt-5 flex justify-end"><Button variant="primary" loading={busy === 'p'} onClick={save}>Save profile</Button></div>
        </Card>
        <div className="grid content-start gap-5">
          <Card title="Your marketer ID">
            <p className="text-[26px] font-bold tracking-[1px] text-[#0f1f36]">{marketer.code}</p>
            <div className="mt-3"><CopyBox label="Referral link" value={marketer.referralLink} /></div>
            <p className="mt-3 text-[12px] text-[#7a8798]">Name, email and country can be changed by our team: open a support ticket.</p>
          </Card>
          <Card title="Your commission rates">
            {!sv ? <Spinner /> : <ul className="grid gap-2 text-[13px]">{sv.services.map((s) => <li key={s.id} className="flex justify-between gap-3"><span>{s.name}</span><span className="text-right font-semibold">{s.rate.rate_type === 'fixed' ? `${s.rate.rate} per project` : `${s.rate.rate}%`}{s.rate.source.startsWith('Campaign') && <span className="block text-[11px] font-normal text-[#1b7a43]">{s.rate.source}</span>}</span></li>)}</ul>}
          </Card>
          <Card title="Change password">
            <div className="grid gap-3">
              <Input label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} error={err.current} />
              <Input label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={err.next} hint="At least 12 characters" />
              <Button loading={busy === 'w'} disabled={!pw.current || !pw.next} onClick={change}>Change password</Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
