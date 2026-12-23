/* Admin → Marketers: the commission-based marketer programme. Applications, marketers, their
   leads, services and commission rules, projects with client payments, commission and payouts.
   Money screens (projects, commission, payouts) are for Super Admin and Admin only. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon';
import { del, download, post, put, upload } from '../api';
import { useAuth } from '../AdminApp';
import { can } from '../roles';
import {
  Badge, Button, Card, Drawer, Empty, fmtDate, fmtDateTime, HBars, Input, LoadError, Modal, PageHeader, Pager, SearchBox, Select, Spinner, Table, Tabs,
  TextArea, timeAgo, Toggle, useConfirm, useLoad, useToast,
} from '../ui';
import {
  CURRENCIES, fileSize, KIND, LEAD_LABELS, LEAD_TONE, MARKETER_LABELS, MARKETER_TONE, money, PROJECT_LABELS, rateLabel,
} from '../../partner/labels';

export const useFinance = () => can(useAuth().user, 'partner_finance');
const LeadBadge = ({ s }) => <Badge tone={LEAD_TONE[s]}>{LEAD_LABELS[s] || s}</Badge>;
const MBadge = ({ s }) => <Badge tone={MARKETER_TONE[s]}>{MARKETER_LABELS[s] || s}</Badge>;
const Loading = () => <div className="flex justify-center py-16 text-accent"><Spinner className="h-7 w-7" /></div>;
const Row = ({ k, children }) => (children || children === 0 ? <div className="flex justify-between gap-4 py-1.5 text-[14px]"><dt className="shrink-0 text-[#66758a]">{k}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{children}</dd></div> : null);
const Section = ({ title, children, actions }) => (
  <section className="mt-6 first:mt-0">
    <div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-[13px] font-bold tracking-[.4px] text-[#3b4a5e] uppercase">{title}</h3>{actions}</div>
    {children}
  </section>
);
const toIso = (v) => (v ? new Date(v).toISOString() : null);
const toLocal = (v) => { if (!v) return ''; const d = new Date(v); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
function useTeam() {
  const { data } = useLoad('/team');
  return (data || []).filter((u) => ['super_admin', 'admin', 'sales'].includes(u.role));
}
function Stat({ label, value, sub, to, tone }) {
  const body = (
    <div className={`h-full rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.04)] transition-colors hover:border-accent ${tone === 'warn' && value ? 'border-[#f2c56b]' : 'border-[#e3e8ef]'}`}>
      <p className="text-[12px] font-semibold tracking-[.3px] text-[#66758a] uppercase">{label}</p><p className="mt-1 text-[24px] font-bold text-[#0f1f36]">{value}</p>{sub && <p className="text-[12px] text-[#7a8798]">{sub}</p>}
    </div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}
// a reason box for decisions the marketer is told about
function ReasonModal({ ask, onClose }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (!ask) return null;
  const go = async () => { setBusy(true); try { await ask.run(text); setText(''); onClose(); } catch { /* the runner shows the error */ } finally { setBusy(false); } };
  return (
    <Modal open onClose={onClose} title={ask.title} footer={<><Button onClick={onClose}>Cancel</Button><Button variant={ask.danger ? 'danger' : 'primary'} loading={busy} disabled={text.trim().length < (ask.min ?? 5)} onClick={go}>{ask.ok}</Button></>}>
      {ask.text && <p className="mb-3 text-[14px] leading-6 text-[#3b4a5e]">{ask.text}</p>}
      <TextArea label={ask.label || 'Reason'} rows={4} value={text} onChange={(e) => setText(e.target.value)} max={2000} autoFocus />
    </Modal>
  );
}

/* ---------- overview ---------- */
export function Overview() {
  const finance = useFinance();
  const { data: d, error, reload } = useLoad('/partners/overview');
  if (error) return <LoadError error={error} retry={reload} />;
  if (!d) return <Loading />;
  const m = d.marketers; const t = d.todo;
  const todo = [
    ['Applications to review', t.applications, '/admin/marketers/applications'], ['Leads waiting for review', t.review, '/admin/marketers/leads?status=new'],
    ['Possible duplicate leads', t.duplicates, '/admin/marketers/leads?duplicates=1'], ['Follow-ups due', t.followups, '/admin/marketers/leads?due=1'],
    ['Meetings in the next 2 days', t.meetings, '/admin/marketers/automation'], ['Open support tickets', t.tickets, '/admin/marketers/tickets'],
    ...(finance ? [['Commission to approve', t.commissions, '/admin/marketers/commissions'], ['Open payout requests', t.payouts, '/admin/marketers/payouts'], ['Suspicious activity to check', t.flags, '/admin/marketers/fraud']] : []),
  ];
  const maxMonth = Math.max(1, ...d.months.map((x) => x.leads));
  return (
    <>
      <PageHeader title="Marketers" sub="Commission-based marketer programme" actions={<a href="/partners" target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="ext" className="h-4 w-4" />Public programme page</a>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Approved marketers" value={m.approved || 0} to="/admin/marketers/all" />
        <Stat label="Applications waiting" value={(m.pending || 0) + (m.info_requested || 0)} tone="warn" to="/admin/marketers/applications" />
        <Stat label="Leads" value={Object.values(d.leads).reduce((a, b) => a + b, 0)} sub={`${d.leads.won || 0} won`} to="/admin/marketers/leads" />
        <Stat label="Suspended / rejected" value={`${m.suspended || 0} / ${m.rejected || 0}`} to="/admin/marketers/all" />
      </div>
      {finance && d.money?.length > 0 && (
        <Card title="Money" className="mt-5" pad={false}>
          <Table rows={d.money} rowKey="currency" columns={[
            { key: 'currency', label: 'Currency' }, { key: 'contracts', label: 'Project value', render: (r) => money(r.contracts, r.currency) },
            { key: 'received', label: 'Client payments verified', render: (r) => money(r.received, r.currency) }, { key: 'pending', label: 'Commission pending', render: (r) => money(r.pending, r.currency) },
            { key: 'approved', label: 'Approved, unpaid', render: (r) => money(r.approved, r.currency) }, { key: 'paid', label: 'Paid out', render: (r) => money(r.paid, r.currency) },
          ]} />
        </Card>
      )}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Leads and wins, last 12 months">
          <ul className="grid gap-2">
            {d.months.map((x) => (
              <li key={x.month} className="grid grid-cols-[64px_minmax(0,1fr)_64px] items-center gap-3 text-[13px]">
                <span className="text-[#66758a]">{x.month}</span>
                <span className="relative h-3 rounded-full bg-[#eef1f5]"><span className="absolute inset-y-0 left-0 rounded-full bg-[#9cc6f2]" style={{ width: `${(x.leads / maxMonth) * 100}%` }} /><span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${(x.won / maxMonth) * 100}%` }} /></span>
                <span className="text-right font-semibold">{x.leads} / {x.won}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-[#7a8798]">Light bar: leads registered. Dark bar: projects started.</p>
        </Card>
        <Card title="To do" pad={false}>
          <ul>{todo.map(([l, n, to]) => (
            <li key={l}><Link to={to} className="flex items-center justify-between gap-3 border-b border-[#f1f4f8] px-5 py-2.5 text-[14px] last:border-0 hover:bg-[#f7faff]"><span>{l}</span><span className={`rounded-full px-2 text-[12px] font-bold ${n ? 'bg-[#fff3dc] text-[#8a5a00]' : 'bg-[#eef1f5] text-[#98a4b3]'}`}>{n || 0}</span></Link></li>
          ))}</ul>
        </Card>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Leads by status"><HBars items={Object.entries(LEAD_LABELS).map(([k, l]) => ({ label: l, n: d.leads[k] || 0 })).filter((x) => x.n)} /></Card>
        <Card title="Top marketers" pad={false}>
          <Table rows={d.top} empty={<Empty icon="users" title="No approved marketers yet" />} columns={[
            { key: 'name', label: 'Marketer', render: (r) => <span><span className="block font-semibold">{r.name}</span><span className="text-[12px] text-[#7a8798]">{r.code} · {r.country}</span></span> },
            { key: 'leads', label: 'Leads' }, { key: 'won', label: 'Won' },
          ]} />
        </Card>
      </div>
    </>
  );
}

/* ---------- applications and marketers ---------- */
export function MarketersList({ mode }) {
  const apps = mode === 'applications';
  const [status, setStatus] = useState(apps ? 'applications' : 'all');
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const [p, setP] = useState(1);
  const [open, setOpen] = useState(null);
  const path = `/partners/marketers?page=${p}&q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}${status === 'all' ? '' : `&status=${status}`}`;
  const { data, error, loading, reload } = useLoad(path);
  const tabs = apps ? [['applications', 'Waiting'], ['pending', 'Pending review'], ['info_requested', 'Info requested'], ['rejected', 'Rejected']]
    : [['all', 'All'], ['approved', 'Approved'], ['suspended', 'Suspended'], ['pending', 'Pending'], ['rejected', 'Rejected']];
  return (
    <>
      <PageHeader title={apps ? 'Marketer applications' : 'All marketers'} sub={apps ? 'Approve, reject or ask for more information. Only approved marketers can use the dashboard.' : 'Everyone who applied to the programme'}
        actions={<Button icon="upload" onClick={() => download('/partners/marketers.csv', 'marketers.csv')}>Export CSV</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs items={tabs} value={status} onChange={(v) => { setStatus(v); setP(1); }} />
        <div className="flex flex-wrap gap-2">
          {data?.countries?.length > 1 && <Select value={country} onChange={(e) => { setCountry(e.target.value); setP(1); }} options={[['', 'All countries'], ...data.countries.map((c) => [c.country, `${c.country} (${c.n})`])]} />}
          <SearchBox value={q} onChange={(v) => { setQ(v); setP(1); }} placeholder="Name, email, ID" />
        </div>
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} onRow={(r) => setOpen(r.id)} empty={<Empty icon="users" title={apps ? 'No applications waiting' : 'No marketers yet'}>{apps ? 'New applications from the Partner Programme page appear here.' : ''}</Empty>}
            columns={[
              { key: 'app_no', label: 'Application', render: (r) => <span><span className="block font-mono text-[13px]">{r.app_no}</span>{r.code && <span className="text-[12px] font-semibold text-accent">{r.code}</span>}</span> },
              { key: 'name', label: 'Name', render: (r) => <span><span className="block font-semibold">{r.name}</span><span className="text-[12px] text-[#7a8798]">{r.email}</span></span> },
              { key: 'country', label: 'Location', render: (r) => `${r.city ? `${r.city}, ` : ''}${r.country}` },
              { key: 'status', label: 'Status', render: (r) => <MBadge s={r.status} /> },
              { key: 'leads', label: 'Leads / won', render: (r) => `${r.leads} / ${r.won}` },
              { key: 'created_at', label: 'Applied', render: (r) => fmtDate(r.created_at) },
            ]} />
        )}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setP} />}
      </Card>
      {open && <MarketerDrawer id={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}

function MarketerDrawer({ id, onClose, onChanged }) {
  const toast = useToast();
  const finance = useFinance();
  const { data: m, error, reload } = useLoad(`/partners/marketers/${id}`);
  const [ask, setAsk] = useState(null);
  const [notes, setNotes] = useState(null);
  const [rate, setRate] = useState(null);
  const [busy, setBusy] = useState('');
  const decide = async (action, note = '') => {
    setBusy(action);
    try { const r = await post(`/partners/marketers/${id}/decision`, { action, note }); toast(action === 'approve' ? `Approved. Marketer ID ${r.code}` : 'Saved'); reload(); onChanged(); } catch (x) { toast(x.message, 'error'); throw x; } finally { setBusy(''); }
  };
  const saveNotes = async () => { try { await put(`/partners/marketers/${id}`, { admin_notes: notes }); toast('Notes saved'); setNotes(null); reload(); } catch (x) { toast(x.message, 'error'); } };
  const saveRate = async () => { try { await put(`/partners/marketers/${id}/rate`, rate); toast('Rate saved'); setRate(null); reload(); } catch (x) { toast(x.message, 'error'); } };
  const reason = (action, title, ok, text, danger) => setAsk({ title, ok, text, danger, run: (n) => decide(action, n) });
  const footer = m && (
    <>
      {['pending', 'info_requested'].includes(m.status) && <>
        <Button variant="danger" onClick={() => reason('reject', 'Reject this application', 'Reject', 'The applicant receives this reason by email.', true)}>Reject</Button>
        {m.status === 'pending' && <Button onClick={() => reason('request_info', 'Ask for more information', 'Send request', 'Say exactly what is missing. The applicant receives it by email and can update the application.')}>Request info</Button>}
        <Button variant="primary" loading={busy === 'approve'} onClick={() => decide('approve').catch(() => {})}>Approve</Button>
      </>}
      {finance && m.status === 'approved' && <Button variant="danger" onClick={() => reason('suspend', 'Suspend this marketer', 'Suspend', 'They are signed out at once and cannot sign in until reactivated.', true)}>Suspend</Button>}
      {finance && m.status === 'suspended' && <Button variant="primary" loading={busy === 'reactivate'} onClick={() => decide('reactivate').catch(() => {})}>Reactivate</Button>}
    </>
  );
  return (
    <Drawer open onClose={onClose} title={m ? `${m.name} · ${m.appNo}` : 'Marketer'} wide footer={footer}>
      {error ? <LoadError error={error} retry={reload} /> : !m ? <Loading /> : (
        <>
          <div className="flex flex-wrap items-center gap-3"><MBadge s={m.status} />{m.code && <span className="rounded-lg bg-[#eaf3fd] px-2.5 py-1 font-mono text-[13px] font-bold text-accent">{m.code}</span>}<span className="text-[13px] text-[#66758a]">Applied {fmtDate(m.createdAt)}{m.lastLoginAt ? ` · last sign-in ${timeAgo(m.lastLoginAt)}` : ''}</span></div>
          {m.reviewNote && <p className="mt-3 rounded-lg bg-[#f4f6fa] px-3 py-2 text-[13px]"><strong>Last decision note:</strong> {m.reviewNote}{m.reviewer ? ` (${m.reviewer}, ${fmtDate(m.reviewedAt)})` : ''}</p>}
          <Section title="Contact">
            <dl>
              <Row k="Email"><a href={`mailto:${m.email}`} className="text-accent">{m.email}</a></Row><Row k="Mobile">{m.phone}</Row><Row k="WhatsApp">{m.whatsapp}</Row>
              <Row k="Location">{[m.address, m.city, m.country].filter(Boolean).join(', ')}</Row><Row k="Referral link">{m.referralLink}</Row>
              <Row k="Terms accepted">{m.termsAt && fmtDateTime(m.termsAt)}</Row><Row k="Applied from">{m.signupIp}</Row>
            </dl>
          </Section>
          <Section title="Application">
            <dl>
              <Row k="Skills">{(m.skills || []).join(', ')}</Row><Row k="Channels">{(m.channels || []).join(', ')}</Row>
              <Row k="Portfolio">{m.portfolio && <a href={m.portfolio} target="_blank" rel="noopener noreferrer nofollow" className="text-accent">{m.portfolio}</a>}</Row>
              <Row k="Social profiles">{(m.social || []).length > 0 && <span className="grid">{m.social.map((s) => <a key={s} href={s} target="_blank" rel="noopener noreferrer nofollow" className="text-accent">{s}</a>)}</span>}</Row>
            </dl>
            {[['Marketing experience', m.experience], ['Sales experience', m.salesExperience], ['Introduction', m.intro]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="mt-3"><p className="text-[12px] font-semibold text-[#66758a]">{k}</p><p className="text-[14px] leading-6 whitespace-pre-line">{v}</p></div>
            ))}
          </Section>
          {finance && m.balances && (
            <Section title="Commission">
              {m.balances.length ? m.balances.map((b) => <p key={b.currency} className="text-[14px]">{b.currency}: earned <strong>{money(b.earned, b.currency)}</strong>, pending {money(b.pending, b.currency)}, available {money(b.available, b.currency)}, requested {money(b.requested, b.currency)}, paid {money(b.paid, b.currency)}</p>) : <p className="text-[13px] text-[#7a8798]">No commission yet.</p>}
              <div className="mt-3 rounded-lg border border-[#e3e8ef] p-3">
                {rate ? (
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <Select label="Own commission rate" value={rate.rate_type} onChange={(e) => setRate({ ...rate, rate_type: e.target.value })} options={[['', 'Standard (service or default)'], ['percent', 'Percentage'], ['fixed', 'Fixed amount per project']]} />
                    {rate.rate_type ? <Input label={rate.rate_type === 'percent' ? 'Rate %' : 'Amount'} value={rate.rate} onChange={(e) => setRate({ ...rate, rate: e.target.value })} /> : <span />}
                    <div className="flex gap-2"><Button onClick={() => setRate(null)}>Cancel</Button><Button variant="primary" onClick={saveRate}>Save</Button></div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 text-[14px]"><span>Own rate: <strong>{m.rateType ? rateLabel(m.rateType, m.rate) : 'standard'}</strong> <span className="text-[12px] text-[#7a8798]">(default {rateLabel(m.defaultRate.rate_type, m.defaultRate.rate)}; a running service campaign wins)</span></span><Button size="sm" onClick={() => setRate({ rate_type: m.rateType || '', rate: m.rate ?? '' })}>Change</Button></div>
                )}
              </div>
            </Section>
          )}
          <Section title="Internal notes" actions={notes === null && <Button size="sm" onClick={() => setNotes(m.adminNotes || '')}>Edit</Button>}>
            {notes === null ? <p className="text-[14px] whitespace-pre-line text-[#3b4a5e]">{m.adminNotes || <span className="text-[#98a4b3]">None. Only staff see these.</span>}</p> : (
              <div className="grid gap-2"><TextArea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} max={5000} /><div className="flex justify-end gap-2"><Button size="sm" onClick={() => setNotes(null)}>Cancel</Button><Button size="sm" variant="primary" onClick={saveNotes}>Save notes</Button></div></div>
            )}
          </Section>
          <Section title={`Leads (${m.leads.length})`} actions={m.leads.length > 0 && <Link to={`/admin/marketers/leads?marketer=${m.id}`} className="text-[13px] font-semibold text-accent">Open all</Link>}>
            {m.leads.length ? <ul className="grid gap-1.5">{m.leads.map((l) => <li key={l.id} className="flex items-center justify-between gap-3 text-[14px]"><span><span className="font-mono text-[12px] text-[#66758a]">{l.lead_no}</span> {l.client_name}{l.company ? `, ${l.company}` : ''}</span><LeadBadge s={l.status} /></li>)}</ul> : <p className="text-[13px] text-[#7a8798]">No leads yet.</p>}
          </Section>
          <Section title="Activity">
            <ul className="grid gap-1.5">{m.activity.map((a, i) => <li key={i} className={`text-[13px] ${a.flag ? 'font-semibold text-[#b0352a]' : 'text-[#3b4a5e]'}`}>{a.flag && <Icon name="shield" className="mr-1 inline h-3.5 w-3.5" />}{a.summary} <span className="font-normal text-[#98a4b3]">· {fmtDateTime(a.created_at)}{a.ip ? ` · ${a.ip}` : ''}</span></li>)}</ul>
          </Section>
        </>
      )}
      <ReasonModal ask={ask} onClose={() => setAsk(null)} />
    </Drawer>
  );
}

/* ---------- leads ---------- */
export function Leads() {
  const params = new URLSearchParams(window.location.search);
  const finance = useFinance();
  const [status, setStatus] = useState(params.get('duplicates') ? 'dup' : params.get('due') ? 'due' : params.get('status') || 'all');
  const [marketer] = useState(params.get('marketer') || '');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const [p, setP] = useState(1);
  const [open, setOpen] = useState(null);
  const filter = status === 'dup' ? '&duplicates=1' : status === 'due' ? '&due=1' : status === 'all' ? '' : `&status=${status}`;
  const qs = `q=${encodeURIComponent(q)}${filter}${marketer ? `&marketer=${marketer}` : ''}${mine ? '&assigned=me' : ''}`;
  const { data, error, loading, reload } = useLoad(`/partners/leads?page=${p}&${qs}`);
  const c = data?.counts || {};
  const tabs = [['all', 'All'], ['open', 'Open'], ['dup', 'Duplicates to check'], ['due', 'Follow-ups due'], ...Object.entries(LEAD_LABELS).map(([k, l]) => [k, l, c[k] || 0])];
  return (
    <>
      <PageHeader title="Marketer leads" sub={marketer ? 'Leads of one marketer' : 'Every lead registered by marketers, or sent through a referral link'}
        actions={<><Toggle label="Only mine" checked={mine} onChange={(v) => { setMine(v); setP(1); }} /><Button icon="upload" onClick={() => download(`/partners/leads.csv?${qs}`, 'marketer-leads.csv')}>Export CSV</Button></>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs items={tabs} value={status} onChange={(v) => { setStatus(v); setP(1); }} /><SearchBox value={q} onChange={(v) => { setQ(v); setP(1); }} placeholder="Client, company, lead no." /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} onRow={(l) => setOpen(l.id)} empty={<Empty icon="target" title="No leads here" />}
            columns={[
              { key: 'lead_no', label: 'Lead', render: (l) => <span className="font-mono text-[13px]">{l.lead_no}</span> },
              { key: 'client_name', label: 'Client', render: (l) => <span><span className="block font-semibold">{l.client_name}{l.duplicate_of && <Badge tone="amber">duplicate?</Badge>}</span><span className="text-[12px] text-[#7a8798]">{l.company}{l.country ? ` · ${l.country}` : ''}</span></span> },
              { key: 'marketer', label: 'Marketer', render: (l) => (l.marketer ? <span><span className="block">{l.marketer}</span><span className="text-[12px] text-accent">{l.marketer_code}</span></span> : '-') },
              { key: 'service', label: 'Service' },
              { key: 'status', label: 'Status', render: (l) => <LeadBadge s={l.status} /> },
              { key: 'assigned_name', label: 'Sales' },
              { key: 'follow_up_on', label: 'Follow-up', render: (l) => (l.follow_up_on ? <span className={l.follow_up_on <= new Date().toISOString().slice(0, 10) ? 'font-semibold text-[#b0352a]' : ''}>{fmtDate(l.follow_up_on)}</span> : '') },
              { key: 'created_at', label: 'Registered', render: (l) => fmtDate(l.created_at) },
            ]} />
        )}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setP} />}
      </Card>
      {open && <LeadDrawer id={open} finance={finance} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}

const LEAD_FORM = (l) => ({
  client_name: l.client_name, company: l.company, email: l.email, phone: l.phone, whatsapp: l.whatsapp, country: l.country, service_id: l.service_id || '', budget: l.budget,
  website: l.website, expected_close: l.expected_close || '', assigned_to: l.assigned_to || '', follow_up_on: l.follow_up_on || '', meeting_at: toLocal(l.meeting_at),
});
function LeadDrawer({ id, finance, onClose, onChanged }) {
  const toast = useToast();
  const team = useTeam();
  const { data: sv } = useLoad('/partners/services');
  const { data: l, error, reload } = useLoad(`/partners/leads/${id}`);
  const [f, setF] = useState(null);
  const [st, setSt] = useState({ status: '', note: '' });
  const [note, setNote] = useState({ body: '', internal: true });
  const [ask, setAsk] = useState(null);
  const [owner, setOwner] = useState(null);
  const [project, setProject] = useState(false);
  const [busy, setBusy] = useState('');
  const { data: approved } = useLoad(owner ? '/partners/marketers?status=approved&size=100' : null);
  const changed = () => { reload(); onChanged(); };
  const run = async (key, fn, ok) => { setBusy(key); try { await fn(); if (ok) toast(ok); changed(); return true; } catch (x) { toast(x.message, 'error'); throw x; } finally { setBusy(''); } };
  if (error) return <Drawer open onClose={onClose} title="Lead"><LoadError error={error} retry={reload} /></Drawer>;
  if (!l) return <Drawer open onClose={onClose} title="Lead"><Loading /></Drawer>;
  const form = f || LEAD_FORM(l);
  const set = (k) => (e) => setF({ ...form, [k]: e.target.value });
  const save = () => run('save', () => put(`/partners/leads/${id}`, { ...form, service_id: form.service_id ? Number(form.service_id) : null, assigned_to: form.assigned_to ? Number(form.assigned_to) : null, meeting_at: toIso(form.meeting_at) }), 'Lead saved').then(() => setF(null)).catch(() => {});
  const setStatus = () => run('status', () => post(`/partners/leads/${id}/status`, st), 'Status changed. The marketer is told.').then(() => setSt({ status: '', note: '' })).catch(() => {});
  const addNote = () => run('note', () => post(`/partners/leads/${id}/notes`, note), note.internal ? 'Internal note added' : 'Message sent to the marketer').then(() => setNote({ body: '', internal: true })).catch(() => {});
  const addFile = async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) await run('file', () => upload(`/partners/leads/${id}/files`, file), 'File added').catch(() => {}); };
  const dup = l.duplicates;
  const hasDup = l.duplicate_of || dup.leads.length || dup.client || dup.enquiry;
  return (
    <Drawer open onClose={onClose} wide title={`${l.lead_no} · ${l.client_name}`}
      footer={<>
        {!l.client_id && <Button icon="award" loading={busy === 'conv'} onClick={() => run('conv', () => post(`/partners/leads/${id}/convert`), 'Added to Clients').catch(() => {})}>Add to Clients</Button>}
        {l.client_id && <Link to={`/admin/clients/${l.client_id}`}><Button icon="award">Open client</Button></Link>}
        {finance && l.status === 'won' && !l.project && l.marketer_id && <Button variant="primary" icon="plus" onClick={() => setProject(true)}>Start project</Button>}
        {l.project && <Link to={`/admin/marketers/projects?open=${l.project.id}`}><Button icon="layers">{l.project.project_no}</Button></Link>}
      </>}>
      <div className="flex flex-wrap items-center gap-3"><LeadBadge s={l.status} /><span className="text-[13px] text-[#66758a]">by {l.marketer ? <strong>{l.marketer} ({l.marketer_code})</strong> : 'no marketer'} · {fmtDateTime(l.created_at)}{l.source ? ` · ${l.source}` : ''}</span></div>
      {hasDup && (
        <div className="mt-4 rounded-lg border border-[#f2c56b] bg-[#fff8e8] p-4 text-[14px]">
          <p className="font-semibold text-[#8a5a00]"><Icon name="shield" className="mr-1 inline h-4 w-4" />Possible duplicate{l.duplicate_note ? `: ${l.duplicate_note}` : ''}</p>
          <ul className="mt-2 grid gap-1 text-[13px]">
            {dup.leads.map((x) => <li key={x.id}>{x.lead_no} · {x.client_name} · <LeadBadge s={x.status} /> · registered {fmtDate(x.created_at)} by {x.marketer ? `${x.marketer.name} (${x.marketer.code})` : 'no marketer'}</li>)}
            {dup.client && <li>Already a client: {dup.client.company || dup.client.name}</li>}
            {dup.enquiry && <li>Contacted us directly on {fmtDate(dup.enquiry.created_at)}</li>}
          </ul>
          {l.duplicate_of && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setAsk({ title: 'Keep the lead with this marketer', ok: 'Keep', min: 3, label: 'Why (internal)', run: (n) => run('keep', () => post(`/partners/leads/${id}/keep`, { note: n }), 'Kept with this marketer') })}>Keep with this marketer</Button>
              <Button size="sm" variant="danger" onClick={() => setAsk({ title: 'Reject as a duplicate', ok: 'Reject', danger: true, text: 'The marketer sees this reason.', run: (n) => run('rej', () => post(`/partners/leads/${id}/status`, { status: 'rejected', note: n }), 'Lead rejected') })}>Reject as duplicate</Button>
              {finance && <Button size="sm" onClick={() => setOwner({ marketer_id: '', reason: '' })}>Give it to another marketer</Button>}
            </div>
          )}
        </div>
      )}

      <Section title="Status">
        <div className="grid gap-2 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-end">
          <Select value={st.status} onChange={(e) => setSt({ ...st, status: e.target.value })} options={[['', 'Change status to…'], ...Object.entries(LEAD_LABELS).filter(([k]) => k !== l.status)]} />
          <Input value={st.note} onChange={(e) => setSt({ ...st, note: e.target.value })} placeholder={['rejected', 'lost'].includes(st.status) ? 'Reason (the marketer sees it)' : 'Note for the marketer (optional)'} />
          <Button variant="primary" loading={busy === 'status'} disabled={!st.status} onClick={setStatus}>Change</Button>
        </div>
      </Section>

      <Section title="Lead and follow-up" actions={f && <div className="flex gap-2"><Button size="sm" onClick={() => setF(null)}>Undo</Button><Button size="sm" variant="primary" loading={busy === 'save'} onClick={save}>Save</Button></div>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Salesperson" value={form.assigned_to} onChange={set('assigned_to')} options={[['', 'Not assigned'], ...team.map((u) => [u.id, u.name])]} />
          <Input label="Follow-up on" type="date" value={form.follow_up_on} onChange={set('follow_up_on')} />
          <Input label="Client meeting" type="datetime-local" value={form.meeting_at} onChange={set('meeting_at')} hint="The marketer is told, and reminded the day before" />
          <Input label="Expected closing" type="date" value={form.expected_close} onChange={set('expected_close')} />
          <Input label="Client name" value={form.client_name} onChange={set('client_name')} />
          <Input label="Company" value={form.company} onChange={set('company')} />
          <Input label="Email" value={form.email} onChange={set('email')} />
          <Input label="Phone" value={form.phone} onChange={set('phone')} />
          <Input label="WhatsApp" value={form.whatsapp} onChange={set('whatsapp')} />
          <Input label="Country" value={form.country} onChange={set('country')} />
          <Select label="Service" value={form.service_id} onChange={set('service_id')} options={[['', 'Not set'], ...(sv?.rows || []).map((s) => [s.id, s.name])]} />
          <Input label="Budget" value={form.budget} onChange={set('budget')} />
          <Input label="Website" value={form.website} onChange={set('website')} className="sm:col-span-2" />
        </div>
        <div className="mt-3"><p className="text-[12px] font-semibold text-[#66758a]">Project description</p><p className="text-[14px] leading-6 whitespace-pre-line">{l.description}</p>{l.notes && <p className="mt-2 text-[13px] whitespace-pre-line text-[#66758a]">Marketer's notes: {l.notes}</p>}</div>
      </Section>

      <Section title="Timeline">
        <ol className="grid gap-3">
          {l.events.map((e) => (
            <li key={e.id} className={`rounded-lg px-3 py-2 text-[14px] ${e.internal ? 'bg-[#fff8e8]' : 'bg-[#f6f8fb]'}`}>
              {e.kind === 'status' && <p>Status: {LEAD_LABELS[e.from_status] || '-'} → <strong>{LEAD_LABELS[e.to_status]}</strong></p>}
              {e.body && <p className="whitespace-pre-line">{e.body}</p>}
              <p className="text-[11px] text-[#7a8798]">{e.user_name || e.marketer_name || 'System'} · {fmtDateTime(e.created_at)}{e.internal ? ' · internal' : ''}</p>
            </li>
          ))}
        </ol>
        <div className="mt-3 grid gap-2">
          <TextArea rows={2} value={note.body} onChange={(e) => setNote({ ...note, body: e.target.value })} placeholder={note.internal ? 'Internal note (only staff see it)' : 'Message the marketer sees'} max={3000} />
          <div className="flex items-center justify-between gap-3"><Toggle label="Internal only" checked={note.internal} onChange={(v) => setNote({ ...note, internal: v })} /><Button size="sm" variant="primary" loading={busy === 'note'} disabled={note.body.trim().length < 2} onClick={addNote}>Add</Button></div>
        </div>
      </Section>

      <Section title="Files" actions={<label className="cursor-pointer text-[13px] font-semibold text-accent">Attach<input type="file" className="sr-only" onChange={addFile} /></label>}>
        {l.files.length ? <ul className="grid gap-1.5">{l.files.map((x) => <li key={x.id}><button type="button" onClick={() => download(`/partners/files/${x.id}`, x.name)} className="flex items-center gap-2 text-[14px] text-accent hover:underline"><Icon name="file" className="h-4 w-4" />{x.name} <span className="text-[12px] text-[#98a4b3]">{fileSize(x.size)}</span></button></li>)}</ul> : <p className="text-[13px] text-[#7a8798]">No files.</p>}
      </Section>

      <ReasonModal ask={ask} onClose={() => setAsk(null)} />
      {owner && (
        <Modal open onClose={() => setOwner(null)} title="Change who owns this lead" footer={<><Button onClick={() => setOwner(null)}>Cancel</Button><Button variant="primary" disabled={owner.reason.trim().length < 5} onClick={() => run('own', () => post(`/partners/leads/${id}/owner`, { marketer_id: owner.marketer_id ? Number(owner.marketer_id) : null, reason: owner.reason }), 'Owner changed').then(() => setOwner(null)).catch(() => {})}>Save</Button></>}>
          <div className="grid gap-3">
            <Select label="New owner" value={owner.marketer_id} onChange={(e) => setOwner({ ...owner, marketer_id: e.target.value })} options={[['', 'No marketer (our own lead)'], ...(approved?.rows || []).map((x) => [x.id, `${x.name} (${x.code})`])]} />
            <TextArea label="Reason (both marketers see it)" rows={3} value={owner.reason} onChange={(e) => setOwner({ ...owner, reason: e.target.value })} />
          </div>
        </Modal>
      )}
      {project && <NewProject lead={l} onClose={() => setProject(false)} onDone={() => { setProject(false); changed(); }} />}
    </Drawer>
  );
}

/* ---------- services and commission rules ---------- */
export function Services() {
  const toast = useToast();
  const confirm = useConfirm();
  const finance = useFinance();
  const { data, error, loading, reload } = useLoad('/partners/services');
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErr({});
    try { if (edit.id) await put(`/partners/services/${edit.id}`, edit); else await post('/partners/services', edit); toast('Service saved'); setEdit(null); reload(); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (s) => {
    if (!(await confirm({ title: `Delete ${s.name}?`, text: 'Only services without leads or projects can be deleted. Otherwise switch it off.', ok: 'Delete', danger: true }))) return;
    try { await del(`/partners/services/${s.id}`); toast('Deleted'); setEdit(null); reload(); } catch (x) { toast(x.message, 'error'); }
  };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target ? e.target.value : e });
  const open = (s) => setEdit(s ? { ...s, rate_type: s.rate_type || '', rate: s.rate ?? '', campaign_type: s.campaign_type || '', campaign_rate: s.campaign_rate ?? '', campaign_from: s.campaign_from || '', campaign_until: s.campaign_until || '' }
    : { name: '', description: '', active: true, sort: 100, rate_type: '', rate: '', campaign_name: '', campaign_type: '', campaign_rate: '', campaign_from: '', campaign_until: '' });
  return (
    <>
      <PageHeader title="Services and commission rules" sub={data ? `Default rate: ${rateLabel(data.defaults.rate_type, data.defaults.rate)}. Order of rates: running campaign, then the marketer's own rate, then the service rate, then the default. The rate is fixed on each project when it starts.` : ''}
        actions={finance && <Button variant="primary" icon="plus" onClick={() => open(null)}>Add service</Button>} />
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data?.rows} onRow={finance ? open : undefined} columns={[
            { key: 'name', label: 'Service', render: (s) => <span className="font-semibold">{s.name}</span> },
            { key: 'active', label: 'Status', render: (s) => <Badge tone={s.active ? 'green' : 'gray'}>{s.active ? 'Active' : 'Off'}</Badge> },
            { key: 'rate', label: 'Service rate', render: (s) => (s.rate_type ? rateLabel(s.rate_type, s.rate) : <span className="text-[#98a4b3]">default</span>) },
            { key: 'campaign', label: 'Campaign', render: (s) => (s.campaign_type ? <span><span className="block">{s.campaign_name || 'Campaign'}: {rateLabel(s.campaign_type, s.campaign_rate)}</span><span className="text-[12px] text-[#7a8798]">{s.campaign_from ? fmtDate(s.campaign_from) : 'now'} to {s.campaign_until ? fmtDate(s.campaign_until) : 'no end'}</span></span> : '') },
            { key: 'effective', label: 'Applies today', render: (s) => <span className="font-semibold">{rateLabel(s.effective.rate_type, s.effective.rate)}</span> },
            { key: 'leads', label: 'Leads / projects', render: (s) => `${s.leads} / ${s.projects}` },
          ]} />
        )}
      </Card>
      {!finance && <p className="mt-3 text-[13px] text-[#7a8798]">Only an Admin can change services and commission rates.</p>}
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? edit.name : 'Add service'} size="max-w-2xl"
          footer={<>{edit.id && <Button variant="danger" onClick={() => remove(edit)}>Delete</Button>}<Button onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={edit.name} onChange={set('name')} error={err.name} className="sm:col-span-2" />
            <TextArea label="Description for marketers" rows={2} value={edit.description} onChange={set('description')} className="sm:col-span-2" />
            <Toggle label="Active" hint="Marketers can choose it for new leads" checked={edit.active} onChange={set('active')} />
            <Input label="Order" type="number" value={edit.sort} onChange={set('sort')} />
            <Select label="Service commission" value={edit.rate_type} onChange={set('rate_type')} options={[['', 'Use the default rate'], ['percent', 'Percentage of payments'], ['fixed', 'Fixed amount per project']]} />
            {edit.rate_type ? <Input label={edit.rate_type === 'percent' ? 'Rate %' : 'Amount (project currency)'} value={edit.rate} onChange={set('rate')} error={err.rate} /> : <span />}
            <p className="text-[13px] font-semibold text-[#3b4a5e] sm:col-span-2">Campaign (optional, a higher rate for a time)</p>
            <Input label="Campaign name" value={edit.campaign_name} onChange={set('campaign_name')} />
            <Select label="Campaign commission" value={edit.campaign_type} onChange={set('campaign_type')} options={[['', 'No campaign'], ['percent', 'Percentage'], ['fixed', 'Fixed amount']]} />
            {edit.campaign_type && <>
              <Input label={edit.campaign_type === 'percent' ? 'Campaign rate %' : 'Campaign amount'} value={edit.campaign_rate} onChange={set('campaign_rate')} error={err.campaign_rate} />
              <span />
              <Input label="From" type="date" value={edit.campaign_from} onChange={set('campaign_from')} />
              <Input label="Until" type="date" value={edit.campaign_until} onChange={set('campaign_until')} error={err.campaign_until} />
            </>}
          </div>
        </Modal>
      )}
    </>
  );
}

/* ---------- projects and client payments ---------- */
export function NewProject({ lead, onClose, onDone }) {
  const toast = useToast();
  const team = useTeam();
  const { data: sv } = useLoad('/partners/services');
  const { data: won } = useLoad(lead ? null : '/partners/leads?status=won&size=100');
  const [f, setF] = useState({ lead_id: lead?.id || '', title: lead ? `${lead.service ? `${lead.service} for ` : ''}${lead.company || lead.client_name}` : '', contract_value: '', currency: 'GBP', service_id: lead?.service_id || '', salesperson_id: lead?.assigned_to || '', start_date: new Date().toISOString().slice(0, 10), due_date: '', status: 'approved' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr({});
    try {
      const p = await post('/partners/projects', { ...f, lead_id: Number(f.lead_id), service_id: f.service_id ? Number(f.service_id) : null, salesperson_id: f.salesperson_id ? Number(f.salesperson_id) : null, due_date: f.due_date || null });
      toast(`${p.project_no} started. Commission rate fixed at ${rateLabel(p.rate_type, p.rate, p.currency)} (${p.rate_source}).`); onDone(p);
    } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Start a project" size="max-w-2xl" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Start project</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {lead ? <p className="text-[14px] sm:col-span-2">Lead <strong>{lead.lead_no}</strong> · {lead.client_name} · marketer {lead.marketer} ({lead.marketer_code})</p>
          : <Select label="Won lead" value={f.lead_id} onChange={set('lead_id')} error={err.lead_id} className="sm:col-span-2" options={[['', 'Choose a won lead'], ...(won?.rows || []).filter((x) => x.marketer).map((x) => [x.id, `${x.lead_no} · ${x.client_name} · ${x.marketer_code}`])]} />}
        <Input label="Project title" value={f.title} onChange={set('title')} error={err.title} className="sm:col-span-2" />
        <Input label="Contract value" value={f.contract_value} onChange={set('contract_value')} error={err.contract_value} placeholder="2000" />
        <Select label="Currency" value={f.currency} onChange={set('currency')} options={CURRENCIES} />
        <Select label="Service" value={f.service_id} onChange={set('service_id')} options={[['', 'As on the lead'], ...(sv?.rows || []).map((s) => [s.id, s.name])]} />
        <Select label="Salesperson" value={f.salesperson_id} onChange={set('salesperson_id')} options={[['', 'Not set'], ...team.map((u) => [u.id, u.name])]} error={err.salesperson_id} />
        <Input label="Start date" type="date" value={f.start_date} onChange={set('start_date')} />
        <Input label="Due date" type="date" value={f.due_date} onChange={set('due_date')} error={err.due_date} />
        <Select label="Status" value={f.status} onChange={set('status')} options={Object.entries(PROJECT_LABELS)} />
      </div>
      <p className="mt-3 text-[12px] leading-5 text-[#7a8798]">The commission rate in force today is copied onto the project. Commission is created only when you record a client payment and verify it.</p>
    </Modal>
  );
}

export function Projects() {
  const params = new URLSearchParams(window.location.search);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(Number(params.get('open')) || null);
  const [create, setCreate] = useState(false);
  const { data, error, loading, reload } = useLoad(`/partners/projects?q=${encodeURIComponent(q)}${status === 'all' ? '' : `&status=${status}`}`);
  return (
    <>
      <PageHeader title="Marketer projects" sub="Projects from marketers' leads, with client payments and the commission they create" actions={<Button variant="primary" icon="plus" onClick={() => setCreate(true)}>Start project</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Tabs items={[['all', 'All'], ...Object.entries(PROJECT_LABELS)]} value={status} onChange={setStatus} /><SearchBox value={q} onChange={setQ} placeholder="Project, client" /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data} onRow={(r) => setOpen(r.id)} empty={<Empty icon="layers" title="No projects yet">Start one from a won lead.</Empty>}
            columns={[
              { key: 'project_no', label: 'Project', render: (r) => <span><span className="block font-mono text-[13px]">{r.project_no}</span><span className="text-[12px] text-[#7a8798]">{r.lead_no}</span></span> },
              { key: 'title', label: 'Title / client', render: (r) => <span><span className="block font-semibold">{r.title}</span><span className="text-[12px] text-[#7a8798]">{r.client_company || r.client_name}</span></span> },
              { key: 'marketer', label: 'Marketer', render: (r) => <span><span className="block">{r.marketer}</span><span className="text-[12px] text-accent">{r.marketer_code}</span></span> },
              { key: 'value', label: 'Value / received', render: (r) => <span><span className="block">{money(r.contract_value, r.currency)}</span><span className="text-[12px] text-[#7a8798]">{money(r.received, r.currency)} received{r.unverified ? ` · ${r.unverified} to verify` : ''}</span></span> },
              { key: 'commission', label: 'Commission', render: (r) => <span><span className="block">{money(r.commission, r.currency)}</span><span className="text-[12px] text-[#7a8798]">{rateLabel(r.rate_type, r.rate, r.currency)}</span></span> },
              { key: 'status', label: 'Status', render: (r) => <Badge status={r.status}>{PROJECT_LABELS[r.status]}</Badge> },
            ]} />
        )}
      </Card>
      {open && <ProjectDrawer id={open} onClose={() => setOpen(null)} onChanged={reload} />}
      {create && <NewProject onClose={() => setCreate(false)} onDone={(p) => { setCreate(false); reload(); setOpen(p.id); }} />}
    </>
  );
}

function ProjectDrawer({ id, onClose, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const team = useTeam();
  const { data: p, error, reload } = useLoad(`/partners/projects/${id}`);
  const [f, setF] = useState(null);
  const [pay, setPay] = useState({ amount: '', refund: false, received_on: new Date().toISOString().slice(0, 10), method: 'Bank transfer', reference: '', note: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');
  if (error) return <Drawer open onClose={onClose} title="Project"><LoadError error={error} retry={reload} /></Drawer>;
  if (!p) return <Drawer open onClose={onClose} title="Project"><Loading /></Drawer>;
  const form = f || { title: p.title, salesperson_id: p.salesperson_id || '', start_date: p.start_date || '', due_date: p.due_date || '', status: p.status, progress: p.progress, progress_note: p.progress_note, internal_notes: p.internal_notes, contract_value: String(p.contract_value), rate_type: p.rate_type, rate: String(p.rate) };
  const set = (k) => (e) => setF({ ...form, [k]: e.target.value });
  const verified = p.payments.some((y) => y.verified);
  const changed = () => { reload(); onChanged(); };
  const save = async () => {
    setBusy('save'); setErr({});
    try { await put(`/partners/projects/${id}`, { ...form, salesperson_id: form.salesperson_id ? Number(form.salesperson_id) : null, progress: Math.min(100, Math.max(0, Math.round(Number(form.progress) || 0))), start_date: form.start_date || null, due_date: form.due_date || null }); toast('Project saved'); setF(null); changed(); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(''); }
  };
  const addPay = async () => {
    setBusy('pay'); setErr({});
    try { await post(`/partners/projects/${id}/payments`, pay); toast(`${pay.refund ? 'Refund' : 'Payment'} recorded. Verify it once the money is confirmed.`); setPay({ ...pay, amount: '', reference: '', note: '', refund: false }); changed(); } catch (x) { setErr(x.fields || {}); toast(x.message, 'error'); } finally { setBusy(''); }
  };
  const verify = async (y) => {
    if (!(await confirm({ title: 'Verify this payment?', text: `Confirm that ${money(Math.abs(y.amount), p.currency)} ${Number(y.amount) < 0 ? 'was refunded to' : 'has arrived from'} the client. This creates the marketer's commission line and cannot be undone.`, ok: 'Verify payment' }))) return;
    setBusy(`v${y.id}`);
    try { const r = await post(`/partners/payments/${y.id}/verify`); toast(`Verified. Commission ${money(r.commission.amount, r.commission.currency)} (${r.commission.status}).`); changed(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(''); }
  };
  const remove = async (y) => { if (await confirm({ title: 'Remove this payment?', text: 'It is not verified yet, so no commission was made from it.', ok: 'Remove', danger: true })) { try { await del(`/partners/payments/${y.id}`); changed(); } catch (x) { toast(x.message, 'error'); } } };
  const addFile = async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { await upload(`/partners/projects/${id}/files`, file); toast('Contract added'); reload(); } catch (x) { toast(x.message, 'error'); } };
  return (
    <Drawer open onClose={onClose} wide title={`${p.project_no} · ${p.title}`} footer={f && <><Button onClick={() => setF(null)}>Undo</Button><Button variant="primary" loading={busy === 'save'} onClick={save}>Save project</Button></>}>
      <div className="flex flex-wrap items-center gap-3"><Badge status={p.status}>{PROJECT_LABELS[p.status]}</Badge><span className="text-[13px] text-[#66758a]">{p.client_company || p.client_name} · lead {p.lead_no} · marketer <strong>{p.marketer} ({p.marketer_code})</strong></span></div>
      <Section title="Project">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Title" value={form.title} onChange={set('title')} error={err.title} className="sm:col-span-2" />
          <Select label="Status" value={form.status} onChange={set('status')} options={Object.entries(PROJECT_LABELS)} />
          <Select label="Salesperson" value={form.salesperson_id} onChange={set('salesperson_id')} options={[['', 'Not set'], ...team.map((u) => [u.id, u.name])]} />
          <Input label="Start date" type="date" value={form.start_date} onChange={set('start_date')} />
          <Input label="Due date" type="date" value={form.due_date} onChange={set('due_date')} />
          <Input label={`Contract value (${p.currency})`} value={form.contract_value} onChange={set('contract_value')} error={err.contract_value} disabled={verified} hint={verified ? 'Locked after the first verified payment. Use a commission adjustment if needed.' : undefined} />
          <div className="grid grid-cols-2 gap-2">
            <Select label="Commission" value={form.rate_type} onChange={set('rate_type')} options={[['percent', '%'], ['fixed', 'Fixed']]} disabled={verified} />
            <Input label="Rate" value={form.rate} onChange={set('rate')} error={err.rate} disabled={verified} />
          </div>
          <Input label="Progress % (0 to 100)" type="number" value={form.progress} onChange={set('progress')} />
          <Input label="Progress note (the marketer sees it)" value={form.progress_note} onChange={set('progress_note')} />
          <TextArea label="Internal notes" rows={2} value={form.internal_notes} onChange={set('internal_notes')} className="sm:col-span-2" />
        </div>
        <p className="mt-2 text-[12px] text-[#7a8798]">Rate came from: {p.rate_source}. Full commission: {money(p.rate_type === 'fixed' ? p.rate : (p.contract_value * p.rate) / 100, p.currency)}.</p>
      </Section>

      <Section title="Client payments">
        {p.payments.length ? (
          <ul className="grid gap-2">
            {p.payments.map((y) => (
              <li key={y.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e3e8ef] px-3 py-2 text-[14px]">
                <span><strong className={Number(y.amount) < 0 ? 'text-[#b0352a]' : ''}>{money(y.amount, p.currency)}</strong> {Number(y.amount) < 0 ? 'refund' : ''} on {fmtDate(y.received_on)} · {y.method}{y.reference ? ` · ${y.reference}` : ''}
                  <span className="block text-[12px] text-[#7a8798]">{y.verified ? `Verified by ${y.verified_name || 'staff'} ${fmtDateTime(y.verified_at)}` : `Recorded by ${y.created_name || 'staff'}, not verified`}</span></span>
                {y.verified ? <Badge tone="green">Verified</Badge> : <span className="flex gap-2"><Button size="sm" variant="danger" onClick={() => remove(y)}>Remove</Button><Button size="sm" variant="primary" loading={busy === `v${y.id}`} onClick={() => verify(y)}>Verify</Button></span>}
              </li>
            ))}
          </ul>
        ) : <p className="text-[13px] text-[#7a8798]">No payments recorded.</p>}
        <div className="mt-3 grid gap-2 rounded-lg bg-[#f6f8fb] p-3 sm:grid-cols-3">
          <Input label="Amount" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} error={err.amount} />
          <Input label="Received on" type="date" value={pay.received_on} onChange={(e) => setPay({ ...pay, received_on: e.target.value })} error={err.received_on} />
          <Input label="Method" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} />
          <Input label="Reference / invoice no." value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
          <Input label="Note" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
          <div className="flex items-end justify-between gap-2"><Toggle label="Refund" checked={pay.refund} onChange={(v) => setPay({ ...pay, refund: v })} /><Button variant="primary" loading={busy === 'pay'} disabled={!pay.amount} onClick={addPay}>Record</Button></div>
        </div>
      </Section>

      <Section title="Commission lines">
        {p.commissions.length ? <ul className="grid gap-1.5">{p.commissions.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 text-[14px]"><span>{fmtDate(c.created_at)} · {KIND[c.kind]} · <strong>{money(c.amount, c.currency)}</strong>{c.payout_no ? ` · ${c.payout_no}` : ''}<span className="block text-[12px] text-[#7a8798]">{c.cancel_reason || c.note}</span></span><Badge status={c.status} /></li>)}</ul> : <p className="text-[13px] text-[#7a8798]">None yet. Commission appears when a payment is verified.</p>}
      </Section>

      <Section title="Contract and files" actions={<label className="cursor-pointer text-[13px] font-semibold text-accent">Attach<input type="file" className="sr-only" onChange={addFile} /></label>}>
        {p.files.length ? <ul className="grid gap-1.5">{p.files.map((x) => <li key={x.id}><button type="button" onClick={() => download(`/partners/files/${x.id}`, x.name)} className="flex items-center gap-2 text-[14px] text-accent hover:underline"><Icon name="file" className="h-4 w-4" />{x.name}</button></li>)}</ul> : <p className="text-[13px] text-[#7a8798]">No contract attached. Marketers never see these files.</p>}
      </Section>
    </Drawer>
  );
}

/* ---------- commission ---------- */
export function Commissions() {
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const [p, setP] = useState(1);
  const [pick, setPick] = useState([]);
  const [ask, setAsk] = useState(null);
  const [adj, setAdj] = useState(null);
  const { data, error, loading, reload } = useLoad(`/partners/commissions?page=${p}${status === 'all' ? '' : `&status=${status}`}`);
  const { data: ms } = useLoad(adj ? '/partners/marketers?status=approved&size=100' : null);
  const approve = async (ids) => { try { const r = await post('/partners/commissions/approve', { ids }); toast(`${r.approved} line(s) approved. The marketers are told.`); setPick([]); reload(); } catch (x) { toast(x.message, 'error'); } };
  const cancel = (c) => setAsk({ title: `Cancel ${money(c.amount, c.currency)} for ${c.marketer}`, ok: 'Cancel commission', danger: true, text: 'The marketer is told the reason. This is recorded in the log.', run: async (reason) => { try { await post(`/partners/commissions/${c.id}/cancel`, { reason }); toast('Cancelled'); reload(); } catch (x) { toast(x.message, 'error'); throw x; } } });
  const saveAdj = async () => { try { await post('/partners/commissions/adjust', { ...adj, marketer_id: Number(adj.marketer_id) }); toast('Adjustment added'); setAdj(null); reload(); } catch (x) { toast(x.message, 'error'); } };
  const rows = data?.rows;
  const pendingIds = (rows || []).filter((c) => c.status === 'pending').map((c) => c.id);
  return (
    <>
      <PageHeader title="Commission" sub="Created only from verified client payments. Approve lines to make them available for payout."
        actions={<><Button icon="plus" onClick={() => setAdj({ marketer_id: '', currency: 'GBP', amount: '', reason: '' })}>Adjustment</Button><Button icon="upload" onClick={() => download(`/partners/commissions.csv${status === 'all' ? '' : `?status=${status}`}`, 'commissions.csv')}>Export CSV</Button></>} />
      {data?.sums?.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{data.sums.map((s) => <span key={s.currency + s.status} className="rounded-lg bg-white px-3 py-1.5 text-[13px] shadow-[0_1px_2px_rgba(16,24,40,.06)]">{s.status}: <strong>{money(s.total, s.currency)}</strong> ({s.n})</span>)}</div>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs items={[['pending', 'Pending'], ['unpaid', 'Approved, unpaid'], ['approved', 'Approved'], ['paid', 'Paid'], ['cancelled', 'Cancelled'], ['all', 'All']]} value={status} onChange={(v) => { setStatus(v); setP(1); setPick([]); }} />
        {pendingIds.length > 0 && <div className="flex gap-2"><Button size="sm" onClick={() => setPick(pick.length === pendingIds.length ? [] : pendingIds)}>{pick.length === pendingIds.length ? 'Clear' : 'Select all pending'}</Button><Button size="sm" variant="primary" disabled={!pick.length} onClick={() => approve(pick)}>Approve selected ({pick.length})</Button></div>}
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={rows} empty={<Empty icon="coin" title="Nothing here" />} columns={[
            { key: 'pick', label: '', render: (c) => (c.status === 'pending' ? <input type="checkbox" aria-label="Select" className="h-4 w-4 accent-[#0a76db]" checked={pick.includes(c.id)} onChange={(e) => setPick(e.target.checked ? [...pick, c.id] : pick.filter((x) => x !== c.id))} /> : null) },
            { key: 'created_at', label: 'Date', render: (c) => fmtDate(c.created_at) },
            { key: 'marketer', label: 'Marketer', render: (c) => <span><span className="block">{c.marketer}</span><span className="text-[12px] text-accent">{c.marketer_code}</span></span> },
            { key: 'project_no', label: 'Project', render: (c) => c.project_no || '-' },
            { key: 'kind', label: 'Type', render: (c) => KIND[c.kind] },
            { key: 'amount', label: 'Amount', render: (c) => <span className={`font-semibold ${Number(c.amount) < 0 ? 'text-[#b0352a]' : ''}`}>{money(c.amount, c.currency)}</span> },
            { key: 'status', label: 'Status', render: (c) => <span><Badge status={c.status} />{c.payout_no && <span className="block text-[11px] text-[#7a8798]">{c.payout_no}</span>}</span> },
            { key: 'note', label: 'Details', render: (c) => <span className="text-[12px] text-[#66758a]">{c.cancel_reason || c.note}{c.approved_name ? ` · approved by ${c.approved_name}` : ''}</span> },
            { key: 'act', label: '', render: (c) => <span className="flex gap-1.5">{c.status === 'pending' && <Button size="sm" variant="primary" onClick={() => approve([c.id])}>Approve</Button>}{['pending', 'approved'].includes(c.status) && !c.payout_id && <Button size="sm" variant="danger" onClick={() => cancel(c)}>Cancel</Button>}</span> },
          ]} />
        )}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setP} />}
      </Card>
      <ReasonModal ask={ask} onClose={() => setAsk(null)} />
      {adj && (
        <Modal open onClose={() => setAdj(null)} title="Commission adjustment" footer={<><Button onClick={() => setAdj(null)}>Cancel</Button><Button variant="primary" disabled={!adj.marketer_id || !adj.amount || adj.reason.trim().length < 5} onClick={saveAdj}>Add adjustment</Button></>}>
          <div className="grid gap-3">
            <Select label="Marketer" value={adj.marketer_id} onChange={(e) => setAdj({ ...adj, marketer_id: e.target.value })} options={[['', 'Choose'], ...(ms?.rows || []).map((m) => [m.id, `${m.name} (${m.code})`])]} />
            <div className="grid grid-cols-2 gap-3"><Select label="Currency" value={adj.currency} onChange={(e) => setAdj({ ...adj, currency: e.target.value })} options={CURRENCIES} /><Input label="Amount" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} hint="Use a minus sign to take money off" /></div>
            <TextArea label="Reason (the marketer sees it)" rows={3} value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
            <p className="text-[12px] text-[#7a8798]">Adjustments are approved straight away and recorded in the log with your name.</p>
          </div>
        </Modal>
      )}
    </>
  );
}

/* ---------- payouts ---------- */
export function Payouts() {
  const [status, setStatus] = useState('open');
  const [open, setOpen] = useState(null);
  const { data, error, loading, reload } = useLoad(`/partners/payouts${status === 'all' ? '' : `?status=${status}`}`);
  return (
    <>
      <PageHeader title="Payouts" sub="Marketers ask for their approved commission. Approve, pay outside this system, then record the payment reference." />
      <div className="mb-4"><Tabs items={[['open', 'Open'], ['requested', 'Requested'], ['approved', 'Approved, to pay'], ['paid', 'Paid'], ['rejected', 'Rejected'], ['all', 'All']]} value={status} onChange={setStatus} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table loading={loading} rows={data} onRow={(r) => setOpen(r.id)} empty={<Empty icon="cart" title="No payout requests" />} columns={[
            { key: 'payout_no', label: 'Payout', render: (r) => <span className="font-mono text-[13px]">{r.payout_no}</span> },
            { key: 'marketer', label: 'Marketer', render: (r) => <span><span className="block">{r.marketer}</span><span className="text-[12px] text-accent">{r.marketer_code}</span></span> },
            { key: 'amount', label: 'Amount', render: (r) => <strong>{money(r.amount, r.currency)}</strong> },
            { key: 'method', label: 'Method' },
            { key: 'status', label: 'Status', render: (r) => <Badge status={r.status === 'requested' ? 'pending' : r.status}>{r.status}</Badge> },
            { key: 'created_at', label: 'Requested', render: (r) => fmtDate(r.created_at) },
            { key: 'paid', label: 'Paid', render: (r) => (r.paid_on ? `${fmtDate(r.paid_on)} · ${r.reference}` : '') },
          ]} />
        )}
      </Card>
      {open && <PayoutDrawer id={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}
function PayoutDrawer({ id, onClose, onChanged }) {
  const toast = useToast();
  const { data: po, error, reload } = useLoad(`/partners/payouts/${id}`);
  const [ask, setAsk] = useState(null);
  const [paid, setPaid] = useState(null);
  const [busy, setBusy] = useState('');
  const changed = () => { reload(); onChanged(); };
  const step = async (k, fn, ok) => { setBusy(k); try { await fn(); toast(ok); changed(); return true; } catch (x) { toast(x.message, 'error'); throw x; } finally { setBusy(''); } };
  if (error) return <Drawer open onClose={onClose} title="Payout"><LoadError error={error} retry={reload} /></Drawer>;
  if (!po) return <Drawer open onClose={onClose} title="Payout"><Loading /></Drawer>;
  const addProof = async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) await step('proof', () => upload(`/partners/payouts/${id}/proof`, file), 'Proof added').catch(() => {}); };
  return (
    <Drawer open onClose={onClose} title={`${po.payout_no} · ${money(po.amount, po.currency)}`}
      footer={<>
        {['requested', 'approved'].includes(po.status) && <Button variant="danger" onClick={() => setAsk({ title: 'Reject this payout', ok: 'Reject', danger: true, text: 'The commission goes back to the marketer\'s available balance. They see this reason.', run: (reason) => step('rej', () => post(`/partners/payouts/${id}/reject`, { reason }), 'Payout rejected') })}>Reject</Button>}
        {po.status === 'requested' && <Button variant="primary" loading={busy === 'ok'} onClick={() => step('ok', () => post(`/partners/payouts/${id}/approve`), 'Approved').catch(() => {})}>Approve</Button>}
        {po.status === 'approved' && <Button variant="primary" onClick={() => setPaid({ paid_on: new Date().toISOString().slice(0, 10), paid_method: po.method, reference: '' })}>Mark as paid</Button>}
      </>}>
      <div className="flex items-center gap-3"><Badge status={po.status === 'requested' ? 'pending' : po.status}>{po.status}</Badge><span className="text-[13px] text-[#66758a]">{po.marketer} ({po.marketer_code}) · requested {fmtDateTime(po.created_at)}</span></div>
      <Section title="Where to pay">
        <dl><Row k="Method">{po.method}</Row><Row k="Details given">{po.method_details}</Row><Row k="Profile details">{po.profile_method ? `${po.profile_method}: ${po.profile_details}` : ''}</Row><Row k="Email">{po.marketer_email}</Row><Row k="Note">{po.note}</Row></dl>
        <p className="mt-2 text-[12px] text-[#7a8798]">Pay from your bank, Wise or Payoneer as usual. This system never holds money or banking passwords.</p>
      </Section>
      {po.status === 'paid' && <Section title="Payment"><dl><Row k="Paid on">{fmtDate(po.paid_on)}</Row><Row k="Method">{po.paid_method}</Row><Row k="Reference">{po.reference}</Row></dl></Section>}
      {po.reject_reason && <Section title="Rejected"><p className="text-[14px]">{po.reject_reason}</p></Section>}
      <Section title={`Commission lines (${po.lines.length})`}>
        <ul className="grid gap-1.5">{po.lines.map((c) => <li key={c.id} className="flex justify-between gap-3 text-[14px]"><span>{fmtDate(c.created_at)} · {c.project_no || KIND[c.kind]}<span className="block text-[12px] text-[#7a8798]">{c.note}</span></span><strong>{money(c.amount, c.currency)}</strong></li>)}</ul>
      </Section>
      <Section title="Proof of payment" actions={<label className="cursor-pointer text-[13px] font-semibold text-accent">Upload<input type="file" className="sr-only" onChange={addProof} /></label>}>
        {po.files.length ? <ul className="grid gap-1.5">{po.files.map((x) => <li key={x.id}><button type="button" onClick={() => download(`/partners/files/${x.id}`, x.name)} className="flex items-center gap-2 text-[14px] text-accent hover:underline"><Icon name="file" className="h-4 w-4" />{x.name}</button></li>)}</ul> : <p className="text-[13px] text-[#7a8798]">A screenshot or PDF of the transfer. The marketer can download it.</p>}
      </Section>
      <ReasonModal ask={ask} onClose={() => setAsk(null)} />
      {paid && (
        <Modal open onClose={() => setPaid(null)} title="Record the payment" footer={<><Button onClick={() => setPaid(null)}>Cancel</Button><Button variant="primary" loading={busy === 'paid'} disabled={paid.reference.trim().length < 2} onClick={() => step('paid', () => post(`/partners/payouts/${id}/paid`, paid), 'Marked as paid. The marketer is told.').then(() => setPaid(null)).catch(() => {})}>Save</Button></>}>
          <div className="grid gap-3">
            <Input label="Paid on" type="date" value={paid.paid_on} onChange={(e) => setPaid({ ...paid, paid_on: e.target.value })} />
            <Input label="Method used" value={paid.paid_method} onChange={(e) => setPaid({ ...paid, paid_method: e.target.value })} />
            <Input label="Transaction reference" value={paid.reference} onChange={(e) => setPaid({ ...paid, reference: e.target.value })} hint="From your bank, Wise or Payoneer" />
          </div>
        </Modal>
      )}
    </Drawer>
  );
}
