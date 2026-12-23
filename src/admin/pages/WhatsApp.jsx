/* WhatsApp by hand: people who agreed to WhatsApp messages, templates, and a Send button per
   person that opens WhatsApp with the message filled in. Nothing is sent automatically. */
import { useEffect, useState } from 'react';
import Icon from '../../components/Icon';
import { del, post, put } from '../api';
import { fillWa, prettyPhone, STOP_LINE, waLink } from '../whatsapp';
import { Badge, Button, Card, Empty, Input, LoadError, Modal, Pager, PageHeader, SearchBox, Select, Table, Tabs, TextArea, Toggle, fmtDate, fmtDateTime, timeAgo, useConfirm, useLoad, useToast } from '../ui';

const BLANK = { phone: '', name: '', company: '', email: '', consent: '', notes: '' };
const SAFE_DAY = 30; // a newer number that sends many first messages a day gets reported and limited

function PersonForm({ open, onClose, onSaved, person }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF(person ? { ...BLANK, ...person, phone: prettyPhone(person.phone), consent: '' } : BLANK); setErr({}); } }, [open, person]);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setErr({});
    try {
      const r = person ? await put(`/whatsapp/contacts/${person.id}`, f) : await post('/whatsapp/contacts', f);
      toast(person ? 'Saved' : 'Added to the WhatsApp list'); onSaved(r); onClose();
    } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={person ? `Edit ${person.name || prettyPhone(person.phone)}` : 'Add someone who agreed'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{person ? 'Save' : 'Add'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {!person && <Input className="sm:col-span-2" label="WhatsApp number" value={f.phone} onChange={set('phone')} error={err.phone} placeholder="+44 7700 900123" hint="With the country code. A UK number starting 07 also works." />}
        <Input label="Name" value={f.name} onChange={set('name')} error={err.name} max={100} />
        <Input label="Company" value={f.company} onChange={set('company')} error={err.company} max={120} />
        <Input className="sm:col-span-2" label="Email (optional)" type="email" value={f.email} onChange={set('email')} error={err.email} />
        <TextArea className="sm:col-span-2" rows={2} label={person ? 'How they agreed (leave empty to keep it)' : 'How did they agree to WhatsApp messages?'} value={f.consent} onChange={set('consent')} error={err.consent} max={300}
          placeholder="e.g. Asked us to send updates on WhatsApp after our call on 3 January" hint={person ? `Now: ${person.consent}` : 'Required. Only add people who said yes to WhatsApp messages from us.'} />
        <TextArea className="sm:col-span-2" rows={2} label="Notes" value={f.notes} onChange={set('notes')} error={err.notes} max={2000} />
      </div>
    </Modal>
  );
}

function Templates({ open, onClose, list, onChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState({});
  const save = async () => {
    try {
      const r = edit.id ? await put(`/whatsapp/templates/${edit.id}`, edit) : await post('/whatsapp/templates', edit);
      onChange(edit.id ? list.map((t) => (t.id === r.id ? r : t)) : [...list, r]); setEdit(null); toast('Template saved');
    } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); }
  };
  const remove = async (t) => {
    if (!(await confirm({ title: `Delete “${t.name}”?`, text: 'Messages already sent are kept in the log.', ok: 'Delete', danger: true }))) return;
    try { await del(`/whatsapp/templates/${t.id}`); onChange(list.filter((x) => x.id !== t.id)); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Modal open={open} onClose={() => { setEdit(null); onClose(); }} title="WhatsApp templates" size="max-w-2xl"
      footer={edit ? <><Button onClick={() => setEdit(null)}>Back</Button><Button variant="primary" onClick={save}>Save template</Button></> : <><Button onClick={onClose}>Close</Button><Button variant="primary" icon="plus" onClick={() => { setErr({}); setEdit({ name: '', body: 'Hi {{first_name|there}}, ' }); }}>New template</Button></>}>
      {edit ? (
        <div className="grid gap-4">
          <Input label="Name (only you see this)" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} error={err.name} max={80} />
          <TextArea label="Message" rows={7} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} error={err.body} max={4000}
            hint="{{first_name|there}}, {{name}} and {{company|your team}} are filled in for each person. Keep it short and personal, like a message from you." />
        </div>
      ) : (
        <ul className="grid gap-2">
          {list.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 rounded-lg border border-[#e3e8ef] p-3">
              <div className="min-w-0"><p className="font-semibold text-[#0f1f36]">{t.name}</p><p className="mt-1 line-clamp-2 text-[13px] text-[#66758a]">{t.body}</p></div>
              <div className="flex shrink-0 gap-1"><Button size="sm" variant="ghost" icon="edit" onClick={() => { setErr({}); setEdit(t); }}>Edit</Button><Button size="sm" variant="ghost" icon="trash" onClick={() => remove(t)} aria-label={`Delete ${t.name}`} /></div>
            </li>
          ))}
          {!list.length && <p className="text-[13px] text-[#66758a]">No templates yet.</p>}
        </ul>
      )}
    </Modal>
  );
}

function SentLog() {
  const [pg, setPg] = useState(1);
  const { data, error, reload } = useLoad(`/whatsapp/messages?page=${pg}&size=30`, [pg]);
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <Card pad={false}>
      <Table rows={data?.rows} loading={!data} empty={<Empty icon="msg" title="Nothing sent yet">Each press of Send (and each WhatsApp call reminder) is listed here.</Empty>}
        columns={[
          { key: 'created_at', label: 'When', render: (r) => <span className="whitespace-nowrap">{fmtDateTime(r.created_at)}</span> },
          { key: 'to', label: 'To', render: (r) => <div><p className="font-semibold">{r.name || r.booking_name || '—'}</p><p className="text-[12px] text-[#66758a]">{prettyPhone(r.phone)}</p></div> },
          { key: 'body', label: 'Message', render: (r) => <p className="line-clamp-2 max-w-lg text-[13px]">{r.kind === 'reminder' && <Badge tone="blue">call reminder</Badge>} {r.body}</p> },
          { key: 'sent_by', label: 'By', className: 'hidden md:table-cell' },
        ]} />
      {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
    </Card>
  );
}

export default function WhatsApp() {
  const toast = useToast();
  const confirm = useConfirm();
  const [view, setView] = useState('people');
  const [status, setStatus] = useState('opted_in');
  const [q, setQ] = useState('');
  const [pg, setPg] = useState(1);
  const qs = new URLSearchParams({ page: pg, size: 30, ...(status && { status }), ...(q && { q }) }).toString();
  const { data, error, loading, reload, setData } = useLoad(view === 'people' ? `/whatsapp/contacts?${qs}` : null);
  const tpl = useLoad('/whatsapp/templates');
  const [templates, setTemplates] = useState([]);
  useEffect(() => { if (tpl.data) setTemplates(tpl.data); }, [tpl.data]);
  const [tplId, setTplId] = useState('');
  const [msg, setMsg] = useState('');
  const [stop, setStop] = useState(true);
  const [form, setForm] = useState(null); // {} = new, row = edit
  const [tplOpen, setTplOpen] = useState(false);
  const [again, setAgain] = useState(null);

  const pickTpl = (v) => { setTplId(v); const t = templates.find((x) => String(x.id) === v); if (t) setMsg(t.body); };
  const textFor = (c) => `${fillWa(msg, c).trim()}${stop ? `\n\n${STOP_LINE}` : ''}`;
  const patchRow = (r) => setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === r.id ? r : x)) }));
  const sent = async (c) => {
    try {
      const r = await post(`/whatsapp/contacts/${c.id}/sent`, { body: textFor(c), template_id: tplId ? Number(tplId) : null });
      setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === r.id ? r : x)), counts: { ...d.counts, sent_today: (d.counts?.sent_today || 0) + 1 } }));
    } catch (e) { toast(e.message, 'error'); }
  };
  const act = async (c, path, body, done) => { try { const r = await post(`/whatsapp/contacts/${c.id}/${path}`, body); patchRow(r); if (done) toast(done); return r; } catch (e) { toast(e.message, 'error'); return null; } };
  const optOut = async (c) => { if (await confirm({ title: `${c.name || prettyPhone(c.phone)} said stop?`, text: 'They are moved to "Said stop" and the Send button is switched off for them.', ok: 'Mark as stopped' })) act(c, 'status', { status: 'opted_out' }, 'Marked as stopped'); };
  const remove = async (c) => {
    if (!(await confirm({ title: `Remove ${c.name || prettyPhone(c.phone)}?`, text: 'They are deleted from the WhatsApp list with their message history. To respect a STOP, use "Said stop" instead so the record is kept.', ok: 'Remove', danger: true }))) return;
    try { await del(`/whatsapp/contacts/${c.id}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const counts = data?.counts || {};
  const ready = msg.trim().length > 0;

  const columns = [
    { key: 'name', label: 'Person', render: (c) => <div className="min-w-0"><p className="font-semibold">{c.name || '—'}{c.company && <span className="font-normal text-[#66758a]"> · {c.company}</span>}</p><p className="text-[12px] text-[#66758a]">{prettyPhone(c.phone)}</p></div> },
    { key: 'consent', label: 'Agreed', className: 'hidden lg:table-cell', render: (c) => <p className="line-clamp-2 max-w-[260px] text-[12px] text-[#66758a]" title={c.consent}>{fmtDate(c.consent_at)} · {c.consent}</p> },
    { key: 'last_sent_at', label: 'Last message', render: (c) => (
      <div className="text-[13px]">{c.last_sent_at ? timeAgo(c.last_sent_at) : <span className="text-[#98a4b3]">Never</span>}{c.replied_at && <span className="block"><Badge tone="green">replied {timeAgo(c.replied_at)}</Badge></span>}</div>
    ) },
    { key: 'act', label: '', className: 'text-right', render: (c) => (
      <div className="flex flex-wrap justify-end gap-1.5">
        {c.status === 'opted_in' ? <>
          {ready
            ? <a href={waLink(c.phone, textFor(c))} target="_blank" rel="noopener noreferrer" onClick={() => sent(c)} title="Opens WhatsApp with the message filled in; press Send there"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-[13px] font-semibold text-white hover:bg-[#1fb457]"><Icon name="msg" className="h-3.5 w-3.5" />Send</a>
            : <span className="inline-flex h-8 items-center px-2 text-[12px] text-[#98a4b3]">Write a message first</span>}
          <Button size="sm" variant="ghost" onClick={() => act(c, 'replied', null, 'Marked as replied')}>Replied</Button>
          <Button size="sm" variant="ghost" onClick={() => optOut(c)}>Said stop</Button>
        </> : <Button size="sm" variant="ghost" onClick={() => setAgain({ c, consent: '' })}>Agreed again</Button>}
        <Button size="sm" variant="ghost" icon="edit" onClick={() => setForm(c)} aria-label="Edit" />
        <Button size="sm" variant="ghost" icon="trash" onClick={() => remove(c)} aria-label="Remove" />
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="WhatsApp" sub="Messages you send yourself, one person at a time, only to people who agreed. Send opens WhatsApp (app or web) with the message filled in; you press send there."
        actions={<><Button icon="file" onClick={() => setTplOpen(true)}>Templates</Button><Button variant="primary" icon="plus" onClick={() => setForm({})}>Add person</Button></>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[['Agreed to WhatsApp', counts.opted_in ?? '…', 'From website forms or added by you'], ['Said stop', counts.opted_out ?? '…', 'Never message them again'],
          ['Sent today', counts.sent_today ?? '…', (counts.sent_today || 0) >= SAFE_DAY ? 'Slow down: many first messages a day can get the number limited' : `Keep first messages under about ${SAFE_DAY} a day`]].map(([k, v, s]) => (
          <Card key={k}><p className="text-[13px] font-medium text-[#66758a]">{k}</p><p className="mt-2 text-[26px] leading-none font-bold text-[#0f1f36]">{v}</p><p className={`mt-2 text-[12px] ${k === 'Sent today' && (counts.sent_today || 0) >= SAFE_DAY ? 'font-semibold text-[#b0352a]' : 'text-[#7a8798]'}`}>{s}</p></Card>
        ))}
      </div>
      <div className="mb-4"><Tabs value={view} onChange={setView} items={[['people', 'People'], ['log', 'Sent log']]} /></div>
      {view === 'log' ? <SentLog /> : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card pad={false}>
            <div className="flex flex-col gap-3 border-b border-[#eef1f5] p-4 lg:flex-row lg:items-center lg:justify-between">
              <Tabs value={status} onChange={(v) => { setStatus(v); setPg(1); }} items={[['opted_in', 'Agreed'], ['opted_out', 'Said stop'], ['', 'All']]} />
              <SearchBox value={q} onChange={(v) => { setQ(v); setPg(1); }} placeholder="Search name, company, number" />
            </div>
            {error ? <LoadError error={error} retry={reload} /> : (
              <Table columns={columns} rows={data?.rows} loading={loading}
                empty={<Empty icon="msg" title={status === 'opted_out' ? 'Nobody has said stop' : 'Nobody on the list yet'}>People who tick “send me updates on WhatsApp” on the contact form or the cost calculator appear here. You can also add people who agreed in person or by message.</Empty>} />
            )}
            {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
          </Card>
          <div className="grid content-start gap-6">
            <Card title="Message">
              <div className="grid gap-4">
                <Select label="Start from a template" value={tplId} onChange={(e) => pickTpl(e.target.value)} options={[['', templates.length ? 'Choose…' : 'No templates yet'], ...templates.map((t) => [String(t.id), t.name])]} />
                <TextArea label="Message" rows={8} value={msg} onChange={(e) => setMsg(e.target.value)} max={3500} hint="{{first_name|there}}, {{name}} and {{company|your team}} are filled in for each person." />
                <Toggle label="Add the STOP line" hint={STOP_LINE} checked={stop} onChange={setStop} />
                {ready && (
                  <div className="rounded-lg bg-[#e7f8ee] p-3">
                    <p className="mb-1 text-[11px] font-bold text-[#1b7a43] uppercase">Preview for “Jane Doe, Acme Ltd”</p>
                    <p className="text-[13px] leading-5 whitespace-pre-line text-[#1d2b3f]">{textFor({ name: 'Jane Doe', company: 'Acme Ltd' })}</p>
                  </div>
                )}
              </div>
            </Card>
            <Card title="Good practice">
              <ul className="grid list-disc gap-1.5 pl-4 text-[13px] leading-5 text-[#3b4a5e]">
                <li>Only message people who said yes to WhatsApp. Ticking the email box is not a yes to WhatsApp.</li>
                <li>When someone replies STOP (or asks you to stop), press “Said stop” straight away.</li>
                <li>Write like a person: short, with their name, and something useful to them.</li>
                <li>For hundreds of messages a day, use Meta's official WhatsApp Business API later (paid per message).</li>
              </ul>
            </Card>
          </div>
        </div>
      )}
      <PersonForm open={!!form} person={form?.id ? form : null} onClose={() => setForm(null)} onSaved={(r) => (form?.id ? patchRow(r) : reload())} />
      <Templates open={tplOpen} onClose={() => setTplOpen(false)} list={templates} onChange={setTemplates} />
      <Modal open={!!again} onClose={() => setAgain(null)} title="They agreed again"
        footer={<><Button onClick={() => setAgain(null)}>Cancel</Button><Button variant="primary" onClick={async () => { if (await act(again.c, 'status', { status: 'opted_in', consent: again.consent }, 'Back on the list')) setAgain(null); }}>Save</Button></>}>
        {again && <TextArea label="How did they agree again?" rows={3} value={again.consent} onChange={(e) => setAgain({ ...again, consent: e.target.value })} max={300} placeholder="e.g. Messaged us on 5 Feb asking to hear about new guides" />}
      </Modal>
    </>
  );
}
