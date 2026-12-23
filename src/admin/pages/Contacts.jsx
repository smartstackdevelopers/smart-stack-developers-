import { useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { del, download, patch, post } from '../api';
import { guessColumns, parseCsv, toContacts } from '../csv';
import { ListField } from '../editing';
import { Avatar, Badge, Button, Card, Drawer, Empty, Input, LoadError, Modal, Pager, PageHeader, SearchBox, Select, Spinner, Table, Tabs, TextArea, fmtDate, fmtDateTime, timeAgo, useConfirm, useLoad, useToast } from '../ui';

const STATUS_TONE = { pending: 'amber', subscribed: 'green', unsubscribed: 'gray', bounced: 'red' };

function AddContact({ open, onClose, onDone }) {
  const toast = useToast();
  const blank = { email: '', name: '', company: '', website: '', tags: [], source: '', notes: '' };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e?.target ? e.target.value : e }));
  async function save() {
    setBusy(true); setErr({});
    try { await post('/marketing/contacts', f); toast('Contact added'); setF(blank); onDone(); onClose(); }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add a contact" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Add contact</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Email *" type="email" value={f.email} onChange={set('email')} error={err.email} className="sm:col-span-2" autoFocus />
        <Input label="Name" value={f.name} onChange={set('name')} />
        <Input label="Company" value={f.company} onChange={set('company')} />
        <Input label="Website" value={f.website} onChange={set('website')} placeholder="company.com" />
        <Input label="Where you met them" value={f.source} onChange={set('source')} placeholder="LinkedIn, event, referral…" />
        <div className="sm:col-span-2"><ListField label="Tags" value={f.tags} onChange={set('tags')} max={10} placeholder="e.g. agency, healthcare, uk" /></div>
      </div>
    </Modal>
  );
}

function ImportContacts({ open, onClose, onDone }) {
  const toast = useToast();
  const file = useRef(null);
  const [rows, setRows] = useState(null);
  const [map, setMap] = useState({});
  const [name, setName] = useState('');
  const [tags, setTags] = useState([]);
  const [source, setSource] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const reset = () => { setRows(null); setMap({}); setName(''); setTags([]); setSource(''); setOk(false); };
  const read = async (f) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast('Use a file under 5 MB', 'error'); return; }
    const r = parseCsv(await f.text());
    if (r.length < 2) { toast('The file has no rows', 'error'); return; }
    setRows(r); setMap(guessColumns(r[0])); setName(f.name); setSource(f.name.replace(/\.[a-z]+$/i, ''));
  };
  const header = rows?.[0] || [];
  const people = rows ? toContacts(rows, map) : [];
  const valid = people.filter((p) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(p.email));
  async function send() {
    setBusy(true);
    try {
      const r = await post('/marketing/contacts/import', { rows: people, tags, source });
      toast(`${r.added} added, ${r.updated} updated${r.invalid ? `, ${r.invalid} skipped (no valid email)` : ''}`);
      reset(); onDone(); onClose();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const colSelect = (k, label) => (
    <Select label={label} value={map[k] ?? -1} onChange={(e) => setMap((m) => ({ ...m, [k]: Number(e.target.value) }))} options={[[-1, '— not in the file —'], ...header.map((h, i) => [i, h || `Column ${i + 1}`])]} />
  );
  return (
    <Modal open={open} onClose={() => { reset(); onClose(); }} title="Import contacts from a spreadsheet" size="max-w-3xl"
      footer={rows && <><Button onClick={reset}>Choose another file</Button><Button variant="primary" loading={busy} disabled={!valid.length || !ok} onClick={send}>Import {valid.length} contacts</Button></>}>
      {!rows ? (
        <div>
          <button type="button" onClick={() => file.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#d5dce6] px-6 py-10 text-[14px] text-[#66758a] hover:border-accent hover:text-accent">
            <Icon name="upload" className="h-7 w-7" />
            <span className="font-semibold">Choose a CSV file</span>
            <span className="text-[12px]">From Excel or Google Sheets: File → Save as / Download → CSV. Needs at least an email column.</span>
          </button>
          <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      ) : (
        <div className="grid gap-5">
          <p className="text-[14px] text-[#3b4a5e]"><b>{name}</b>: {rows.length - 1} rows, <b>{valid.length}</b> with a valid email.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {colSelect('email', 'Email column *')}{colSelect('name', 'Full name')}{colSelect('company', 'Company')}
            {colSelect('first', 'First name')}{colSelect('last', 'Last name')}{colSelect('website', 'Website')}
            {colSelect('tags', 'Tags')}
          </div>
          <div className="overflow-x-auto rounded-lg border border-[#e3e8ef]">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#fafbfd] text-[12px] text-[#66758a]"><tr><th className="px-3 py-2">Email</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Company</th></tr></thead>
              <tbody>{people.slice(0, 5).map((p, i) => <tr key={i} className="border-t border-[#f1f4f8]"><td className="px-3 py-2">{p.email || <span className="text-[#c0392b]">missing</span>}</td><td className="px-3 py-2">{p.name}</td><td className="px-3 py-2">{p.company}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ListField label="Add these tags to everyone" value={tags} onChange={setTags} max={5} placeholder="e.g. expo-2026" />
            <Input label="Source" value={source} onChange={(e) => setSource(e.target.value)} hint="Where this list came from" />
          </div>
          <label className="flex items-start gap-2.5 rounded-lg bg-[#fff8e6] p-3 text-[13px] text-[#5c4300]">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5" />
            <span>These are business contacts we met or who contacted us, not a bought or scraped list. People already unsubscribed stay unsubscribed.</span>
          </label>
        </div>
      )}
    </Modal>
  );
}

function Detail({ id, onChange, onClose }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data: c, setData, error, reload } = useLoad(`/marketing/contacts/${id}`);
  const [busy, setBusy] = useState(false);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!c) return <div className="flex justify-center py-16 text-accent"><Spinner /></div>;
  const set = (k) => (e) => setData((o) => ({ ...o, [k]: e?.target ? e.target.value : e }));
  async function save(extra = {}) {
    setBusy(true);
    try { const r = await patch(`/marketing/contacts/${c.id}`, { name: c.name, company: c.company, website: c.website, source: c.source, notes: c.notes, tags: c.tags, ...extra }); setData((o) => ({ ...o, ...r })); onChange(); toast('Saved'); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const unsub = async () => {
    if (await confirm({ title: `Unsubscribe ${c.email}?`, text: 'They will get no more campaign emails. Only they can sign up again.', ok: 'Unsubscribe', danger: true })) save({ status: 'unsubscribed' });
  };
  const act = async (what) => {
    if (what === 'enquiry' && !(await confirm({ title: `Move ${c.name || c.email} to Enquiries?`, text: 'An enquiry is created for the sales team, and the contact gets the tag "interested".', ok: 'Move to Enquiries' }))) return;
    setBusy(true);
    try {
      const r = await post(`/marketing/contacts/${c.id}/${what}`, what === 'enquiry' ? { note: c.notes } : undefined);
      toast(what === 'replied' ? `Marked as replied${r.stopped ? `; ${r.stopped} follow-up${r.stopped > 1 ? 's' : ''} stopped` : ''}` : 'Added to Enquiries');
      reload(); onChange();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this contact?', text: `${c.email} and their send history are removed. To stop emails but keep the record, unsubscribe them instead.`, ok: 'Delete', danger: true }))) return;
    try { await del(`/marketing/contacts/${c.id}`); toast('Contact deleted'); onChange(); onClose(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3">
        <Avatar name={c.name || c.email} size="h-11 w-11 text-[14px]" />
        <div className="min-w-0"><p className="truncate text-[16px] font-semibold">{c.email}</p><p className="text-[13px] text-[#66758a]">Added {fmtDate(c.created_at)}{c.source && ` · ${c.source}`}</p></div>
        <span className="ml-auto"><Badge tone={STATUS_TONE[c.status]}>{c.status === 'pending' ? 'waiting to confirm' : c.status}</Badge></span>
      </div>
      {c.status === 'pending' && <p className="rounded-lg bg-[#fff8e6] px-3 py-2 text-[13px] text-[#5c4300]">Signed up on the website. They get emails only after pressing the confirm link we sent them.</p>}
      {(c.replied_at || c.last_clicked_at || c.consent_at) && (
        <p className="text-[13px] text-[#66758a]">
          {c.consent_at && `Confirmed sign-up ${fmtDate(c.consent_at)}. `}
          {c.last_clicked_at && `Last clicked a link ${timeAgo(c.last_clicked_at)}. `}
          {c.replied_at && `Replied ${timeAgo(c.replied_at)}.`}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" value={c.name} onChange={set('name')} />
        <Input label="Company" value={c.company} onChange={set('company')} />
        <Input label="Website" value={c.website} onChange={set('website')} />
        <Input label="Source" value={c.source} onChange={set('source')} />
      </div>
      <ListField label="Tags" value={c.tags} onChange={set('tags')} max={10} />
      <TextArea label="Notes" rows={3} value={c.notes} onChange={set('notes')} />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy} onClick={() => save()}>Save</Button>
        {c.sends.some((s) => s.status === 'sent') && <Button onClick={() => act('replied')} disabled={busy} title="They answered: stop their follow-ups">Mark replied</Button>}
        <Button onClick={() => act('enquiry')} disabled={busy} title="Hand them to sales as an enquiry">Move to Enquiries</Button>
        {c.status === 'subscribed' && <Button variant="danger" onClick={unsub}>Unsubscribe</Button>}
        <Button variant="ghost" icon="trash" onClick={remove}>Delete</Button>
      </div>
      <div>
        <h3 className="mb-2 text-[14px] font-semibold">Emails sent</h3>
        {c.sends.length ? (
          <ul className="grid gap-1.5">{c.sends.map((s, i) => <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-[#f6f8fb] px-3 py-2 text-[13px]"><span className="truncate">{s.campaign}</span><span className="flex shrink-0 items-center gap-2 text-[#66758a]">{s.sent_at && fmtDateTime(s.sent_at)}<Badge tone={{ sent: 'green', failed: 'red', queued: 'blue', skipped: 'gray' }[s.status]}>{s.status}</Badge></span></li>)}</ul>
        ) : <p className="text-[13px] text-[#98a4b3]">No campaign emails yet.</p>}
      </div>
    </div>
  );
}

export default function Contacts() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [pg, setPg] = useState(1);
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const qs = new URLSearchParams({ page: pg, size: 50, ...(status && { status }), ...(tag && { tag }), ...(q && { q }) }).toString();
  const { data, error, loading, reload } = useLoad(`/marketing/contacts?${qs}`);
  const counts = Object.fromEntries((data?.counts || []).map((c) => [c.status, c.n]));
  const fromEnquiries = async () => {
    try { const r = await post('/marketing/contacts/from-enquiries'); toast(r.added ? `${r.added} people from website enquiries added (tag "enquiry")` : 'Everyone from the enquiries is already here'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const columns = [
    { key: 'email', label: 'Contact', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.name || r.email} /><div className="min-w-0"><p className="truncate font-semibold">{r.name || r.email}</p><p className="truncate text-[12px] text-[#66758a]">{r.name ? r.email : ''}</p></div></div> },
    { key: 'company', label: 'Company', render: (r) => r.company || '—' },
    { key: 'tags', label: 'Tags', render: (r) => <div className="flex flex-wrap gap-1">{(r.tags || []).slice(0, 4).map((t) => <Badge key={t} tone="blue">{t}</Badge>)}</div>, className: 'hidden md:table-cell' },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge> },
    { key: 'last_sent_at', label: 'Last emailed', render: (r) => (r.last_sent_at ? timeAgo(r.last_sent_at) : '—'), className: 'hidden lg:table-cell' },
  ];
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <>
      <PageHeader title="Contacts" sub="Businesses you can send campaigns to. Unsubscribes are kept automatically."
        actions={<>
          <Button onClick={fromEnquiries} icon="msg">Add from enquiries</Button>
          <Button onClick={() => setImporting(true)} icon="upload">Import CSV</Button>
          <Button onClick={() => download('/marketing/contacts/export.csv', 'contacts.csv').catch((e) => toast(e.message, 'error'))} icon="file">Export CSV</Button>
          <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add contact</Button>
        </>} />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={status} onChange={(v) => { setStatus(v); setPg(1); }} items={[['', 'All', total], ['subscribed', 'Subscribed', counts.subscribed || 0], ...(counts.pending ? [['pending', 'Waiting to confirm', counts.pending]] : []), ['unsubscribed', 'Unsubscribed', counts.unsubscribed || 0], ['bounced', 'Bounced', counts.bounced || 0]]} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select aria-label="Tag" value={tag} onChange={(e) => { setTag(e.target.value); setPg(1); }} options={[['', 'All tags'], ...(data?.tags || []).map((t) => [t.tag, `${t.tag} (${t.n})`])]} className="sm:w-48" />
          <SearchBox value={q} onChange={(v) => { setQ(v); setPg(1); }} placeholder="Search email, name, company" />
        </div>
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <>
            <Table columns={columns} rows={data?.rows} loading={loading} onRow={(r) => setOpen(r.id)}
              empty={<Empty icon="users" title="No contacts yet" action={<Button variant="primary" icon="upload" onClick={() => setImporting(true)}>Import a CSV</Button>}>Import a spreadsheet of business contacts, or add people one by one.</Empty>} />
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
          </>
        )}
      </Card>
      <AddContact open={adding} onClose={() => setAdding(false)} onDone={reload} />
      <ImportContacts open={importing} onClose={() => setImporting(false)} onDone={reload} />
      <Drawer open={!!open} onClose={() => setOpen(null)} title="Contact">{open && <Detail id={open} onChange={reload} onClose={() => setOpen(null)} />}</Drawer>
    </>
  );
}
