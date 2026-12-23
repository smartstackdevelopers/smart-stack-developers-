/* Quotations and invoices: lists and one editor for both. Amounts are typed in pounds. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { del, get, post, put } from '../api';
import { can } from '../roles';
import { Badge, Button, Card, Input, LoadError, Pager, PageHeader, Select, Spinner, Table, Tabs, TextArea, fmtDate, useConfirm, useLoad, useToast } from '../ui';

export const money = (pence) => `£${(Number(pence || 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const KIND = {
  quotes: { one: 'Quotation', many: 'Quotations', path: '/admin/quotes', statuses: ['draft', 'sent', 'accepted', 'declined'] },
  invoices: { one: 'Invoice', many: 'Invoices', path: '/admin/invoices', statuses: ['draft', 'sent', 'overdue', 'paid', 'void'] },
};
// the same sums as the server: pence per line, VAT rounded once
export function sums(items, vat) {
  const net = items.reduce((n, l) => n + Math.round((Number(l.qty) || 0) * Math.round((Number(l.price) || 0) * 100)), 0);
  const v = Math.round((net * (Number(vat) || 0)) / 100);
  return { net, vat: v, total: net + v };
}
export const copy = (text, toast) => navigator.clipboard?.writeText(text).then(() => toast('Link copied'), () => toast('Could not copy', 'error'));

/* ---------- lists ---------- */
export function DocList({ kind }) {
  const k = KIND[kind];
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(`/${kind}?${new URLSearchParams({ page, ...(status && { status }) })}`);
  useEffect(() => setPage(1), [status]);
  const columns = [
    { key: 'number', label: 'Number', render: (r) => <span className="font-semibold">{r.number}</span> },
    { key: 'client', label: 'Client', render: (r) => <div className="min-w-0"><p className="truncate">{r.client_company || r.client_name}</p><p className="truncate text-[12px] text-[#66758a]">{r.title}</p></div> },
    { key: 'total', label: 'Total', className: 'text-right', render: (r) => <span className="font-semibold">{money(r.total)}</span> },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.overdue ? 'overdue' : r.status} /> },
    { key: 'date', label: kind === 'quotes' ? 'Valid until' : 'Due', className: 'hidden md:table-cell', render: (r) => fmtDate(kind === 'quotes' ? r.valid_until : r.due_date) },
  ];
  const nav = useNavigate();
  const s = data?.summary;
  return (
    <>
      <PageHeader title={k.many} sub={kind === 'quotes' ? 'Send a quote as a private link; the client can accept it online. Print it to PDF from the link.' : 'Invoices clients open from a private link and can print to PDF.'}
        actions={<Link to={`${k.path}/new`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-accent bg-accent px-4 text-[14px] font-semibold text-white hover:bg-[#0969c3]"><Icon name="plus" className="h-4 w-4" />New {k.one.toLowerCase()}</Link>} />
      {s && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          {[['Outstanding', money(s.outstanding)], [`Overdue (${s.overdueCount})`, money(s.overdue)], ['Paid this month', money(s.paidMonth)]].map(([a, b]) => (
            <Card key={a}><p className="text-[13px] font-medium text-[#66758a]">{a}</p><p className="mt-2 text-[24px] leading-none font-bold text-[#0f1f36]">{b}</p></Card>
          ))}
        </div>
      )}
      <div className="mb-4"><Tabs value={status} onChange={setStatus} items={[['', 'All'], ...k.statuses.map((x) => [x, x[0].toUpperCase() + x.slice(1)])]} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : <Table columns={columns} rows={data?.rows} loading={loading} onRow={(r) => nav(`${k.path}/${r.id}`)} />}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
      </Card>
    </>
  );
}

/* ---------- editor ---------- */
const blankLine = () => ({ text: '', qty: 1, price: '' });
export function DocEdit({ kind }) {
  const k = KIND[kind];
  const { id } = useParams();
  const isNew = id === 'new';
  const [search] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');
  const [loadErr, setLoadErr] = useState(null);
  const clients = useLoad('/clients?size=100').data?.rows;

  useEffect(() => {
    let on = true;
    setLoadErr(null);
    (async () => {
      if (!isNew) { const d = await get(`/${kind}/${id}`); if (on) setDoc({ ...d, vat_rate: Number(d.vat_rate) }); return; }
      const defaults = await get('/quotes/defaults').catch(() => ({ vatRate: 0 }));
      let base = { client_id: Number(search.get('client')) || '', enquiry_id: Number(search.get('enquiry')) || null, title: '', items: [blankLine()], vat_rate: defaults.vatRate, notes: '', status: 'draft' };
      const from = Number(search.get('copy'));
      if (from) { const q = await get(`/${kind}/${from}`); base = { ...base, client_id: q.client_id, title: q.title, items: q.items, vat_rate: Number(q.vat_rate), notes: q.notes }; }
      if (on) setDoc(base);
    })().catch((e) => on && setLoadErr(e));
    return () => { on = false; };
  }, [id, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = useMemo(() => (doc ? sums(doc.items, doc.vat_rate) : null), [doc]);
  if (loadErr) return <LoadError error={loadErr} retry={() => nav(0)} />;
  if (!doc) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  const editable = doc.status === 'draft' || (kind === 'quotes' && doc.status === 'sent');
  const set = (patchObj) => setDoc((d) => ({ ...d, ...patchObj }));
  const setLine = (i, patchObj) => set({ items: doc.items.map((l, j) => (j === i ? { ...l, ...patchObj } : l)) });

  const body = () => ({
    client_id: Number(doc.client_id) || null, enquiry_id: doc.enquiry_id || null, title: doc.title, vat_rate: Number(doc.vat_rate) || 0, notes: doc.notes,
    items: doc.items.filter((l) => l.text || l.price).map((l) => ({ text: l.text, qty: Number(l.qty), price: Number(l.price) })),
    ...(kind === 'quotes' ? { valid_until: doc.valid_until ? String(doc.valid_until).slice(0, 10) : null } : { issue_date: doc.issue_date ? String(doc.issue_date).slice(0, 10) : null, due_date: doc.due_date ? String(doc.due_date).slice(0, 10) : null }),
  });
  const run = async (what, fn) => { setBusy(what); setErr({}); try { await fn(); } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(''); } };
  const save = () => run('save', async () => {
    const r = isNew ? await post(`/${kind}`, body()) : await put(`/${kind}/${id}`, body());
    setDoc((d) => ({ ...d, ...r })); toast(`${k.one} ${r.number} saved`);
    if (isNew) nav(`${k.path}/${r.id}`, { replace: true });
  });
  const send = (email) => run(email ? 'email' : 'mark', async () => {
    if (editable && doc.status === 'draft') await put(`/${kind}/${id}`, body());
    const r = await post(`/${kind}/${id}/send`, { email });
    setDoc((d) => ({ ...d, ...r })); toast(email ? `Emailed to ${doc.client_email}` : 'Marked as sent');
  });
  const act = (path, msg) => run(path, async () => { const r = await post(`/${kind}/${id}/${path}`); setDoc((d) => ({ ...d, ...r })); toast(msg); });
  const toInvoice = () => run('inv', async () => { const r = await post(`/invoices/from-quote/${id}`); toast(`Invoice ${r.number} created`); nav(`/admin/invoices/${r.id}`); });
  const remove = async () => {
    if (!(await confirm({ title: `Delete draft ${doc.number}?`, text: 'This cannot be undone.', ok: 'Delete', danger: true }))) return;
    run('del', async () => { await del(`/${kind}/${id}`); toast('Deleted'); nav(k.path); });
  };
  const voidIt = async () => {
    if (!(await confirm({ title: `Void ${doc.number}?`, text: 'The client will see it as cancelled. Keep it for your records; make a new invoice if needed.', ok: 'Void invoice', danger: true }))) return;
    act('void', 'Invoice voided');
  };

  return (
    <>
      <PageHeader title={isNew ? `New ${k.one.toLowerCase()}` : `${k.one} ${doc.number}`}
        sub={!isNew && <span className="flex flex-wrap items-center gap-2"><Badge status={doc.overdue ? 'overdue' : doc.status} />{doc.answered_name && `by ${doc.answered_name}, ${fmtDate(doc.answered_at)}`}{doc.paid_at && `paid ${fmtDate(doc.paid_at)}`}</span>}
        back={<Link to={k.path} className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#66758a] hover:text-accent"><Icon name="left" className="h-4 w-4" />{k.many}</Link>}
        actions={!isNew && <div className="flex flex-wrap gap-2">
          <a href={doc.url} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="eye" className="h-4 w-4" />Open / PDF</a>
          <Button icon="copy" onClick={() => copy(doc.url, toast)}>Copy link</Button>
          {kind === 'quotes' && <Link to={`/admin/quotes/new?copy=${doc.id}`} className="inline-flex h-10 items-center rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]">Duplicate</Link>}
        </div>} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Details">
          <fieldset disabled={!editable} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Client" value={doc.client_id || ''} onChange={(e) => set({ client_id: e.target.value })} error={err.client_id}
                options={[['', clients ? 'Choose a client…' : 'Loading…'], ...(clients || []).map((c) => [c.id, c.company ? `${c.company} (${c.name})` : c.name])]} />
              <Input label="Title" value={doc.title} onChange={(e) => set({ title: e.target.value })} error={err.title} max={160} placeholder="e.g. Booking platform, phase 1" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[14px]">
                <thead><tr className="text-left text-[12px] text-[#66758a]"><th className="pb-2 font-semibold">Description</th><th className="w-20 pb-2 font-semibold">Qty</th><th className="w-32 pb-2 font-semibold">Unit price (£)</th><th className="w-28 pb-2 text-right font-semibold">Amount</th><th className="w-8" /></tr></thead>
                <tbody>
                  {doc.items.map((l, i) => (
                    <tr key={i} className="align-top">
                      <td className="pr-2 pb-2"><input aria-label={`Line ${i + 1} description`} value={l.text} onChange={(e) => setLine(i, { text: e.target.value })} maxLength={300} className="h-10 w-full rounded-lg border border-[#d5dce6] px-3" placeholder="Design, development, hosting…" /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Line ${i + 1} quantity`} type="number" min="0" step="0.5" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className="h-10 w-full rounded-lg border border-[#d5dce6] px-2" /></td>
                      <td className="pr-2 pb-2"><input aria-label={`Line ${i + 1} unit price`} type="number" min="0" step="0.01" value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} className="h-10 w-full rounded-lg border border-[#d5dce6] px-2" /></td>
                      <td className="pt-2.5 pb-2 text-right font-semibold">{money(Math.round((Number(l.qty) || 0) * Math.round((Number(l.price) || 0) * 100)))}</td>
                      <td className="pt-1 pb-2 pl-1">{doc.items.length > 1 && <button type="button" onClick={() => set({ items: doc.items.filter((_, j) => j !== i) })} className="rounded p-1.5 text-[#98a4b3] hover:bg-[#fde9e7] hover:text-[#b0352a]" aria-label={`Remove line ${i + 1}`}><Icon name="trash" className="h-4 w-4" /></button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {err.items && <p className="text-[13px] text-[#c0392b]">{err.items}</p>}
            <Button size="sm" icon="plus" className="w-fit" onClick={() => set({ items: [...doc.items, blankLine()] })} disabled={doc.items.length >= 50}>Add line</Button>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="VAT (%)" type="number" min={0} value={doc.vat_rate} onChange={(e) => set({ vat_rate: e.target.value })} error={err.vat_rate} hint="0 if you are not VAT registered" />
              {kind === 'quotes'
                ? <Input label="Valid until" type="date" value={doc.valid_until ? String(doc.valid_until).slice(0, 10) : ''} onChange={(e) => set({ valid_until: e.target.value })} hint="Empty = from Settings" />
                : <>
                  <Input label="Issue date" type="date" value={doc.issue_date ? String(doc.issue_date).slice(0, 10) : ''} onChange={(e) => set({ issue_date: e.target.value })} hint="Empty = today" />
                  <Input label="Due date" type="date" value={doc.due_date ? String(doc.due_date).slice(0, 10) : ''} onChange={(e) => set({ due_date: e.target.value })} hint="Empty = from Settings" />
                </>}
            </div>
            <TextArea label="Notes for the client" rows={4} value={doc.notes} onChange={(e) => set({ notes: e.target.value })} max={4000} placeholder={kind === 'quotes' ? 'What is included, timeline, payment stages…' : 'Thank you for your business.'} />
          </fieldset>
          {!editable && <p className="mt-4 rounded-lg bg-[#f6f8fb] px-3 py-2 text-[13px] text-[#66758a]">This {k.one.toLowerCase()} is {doc.status} and can no longer be changed.</p>}
        </Card>
        <div className="grid content-start gap-6">
          <Card title="Total">
            <dl className="grid gap-2 text-[14px]">
              <div className="flex justify-between"><dt className="text-[#66758a]">Subtotal</dt><dd>{money(t.net)}</dd></div>
              {Number(doc.vat_rate) > 0 && <div className="flex justify-between"><dt className="text-[#66758a]">VAT {doc.vat_rate}%</dt><dd>{money(t.vat)}</dd></div>}
              <div className="flex justify-between border-t border-[#eef1f5] pt-2 text-[18px] font-bold"><dt>Total</dt><dd>{money(t.total)}</dd></div>
            </dl>
          </Card>
          <Card title="Actions">
            <div className="grid gap-2">
              {editable && <Button variant="primary" loading={busy === 'save'} onClick={save}>{isNew ? 'Save draft' : 'Save changes'}</Button>}
              {!isNew && ['draft', 'sent'].includes(doc.status) && <>
                <Button icon="mail" loading={busy === 'email'} onClick={() => send(true)}>{doc.status === 'sent' ? 'Email again' : `Email to client`}</Button>
                {doc.status === 'draft' && <Button loading={busy === 'mark'} onClick={() => send(false)}>Mark as sent (I shared the link)</Button>}
              </>}
              {kind === 'quotes' && doc.status === 'accepted' && can(user, 'billing') && (doc.invoice
                ? <Link to={`/admin/invoices/${doc.invoice.id}`} className="text-[14px] font-semibold text-accent">Invoice {doc.invoice.number} →</Link>
                : <Button variant="primary" loading={busy === 'inv'} onClick={toInvoice}>Make invoice from this quote</Button>)}
              {kind === 'invoices' && doc.status === 'sent' && <Button variant="primary" icon="check" loading={busy === 'paid'} onClick={() => act('paid', 'Marked as paid')}>Mark as paid</Button>}
              {kind === 'invoices' && doc.status === 'sent' && <Button variant="danger" onClick={voidIt}>Void invoice</Button>}
              {!isNew && doc.status === 'draft' && <Button variant="danger" loading={busy === 'del'} onClick={remove}>Delete draft</Button>}
              {!isNew && <p className="mt-1 text-[12px] leading-[1.5] text-[#7a8798]">Email needs Settings → Email sending. Until then, use Copy link and send it from your own mailbox, then Mark as sent.</p>}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export function QuotesPage() { return <DocList kind="quotes" />; }
export function InvoicesPage() { return <DocList kind="invoices" />; }
export function QuoteEditPage() { return <DocEdit kind="quotes" />; }
export function InvoiceEditPage() { return <DocEdit kind="invoices" />; }
export default QuotesPage;
