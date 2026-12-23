/* Strategy calls booked on the website. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { patch, post } from '../api';
import { waLink, waNumber } from '../whatsapp';
import { Badge, Button, Card, Empty, LoadError, Pager, PageHeader, Tabs, Table, useConfirm, useLoad, useToast } from '../ui';

const uk = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const LABEL = { confirmed: 'Confirmed', cancelled: 'Cancelled', done: 'Done', no_show: 'No-show' };

export default function Bookings() {
  const [when, setWhen] = useState('upcoming');
  const [page, setPage] = useState(1);
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload, setData } = useLoad(`/bookings?when=${when}&page=${page}`);
  const set = async (b, status) => {
    let tell = false;
    if (status === 'cancelled') {
      const ok = await confirm({ title: `Cancel the call with ${b.name}?`, text: 'They get an email with a link to pick a new time (once email sending is set up).', ok: 'Cancel call', danger: true });
      if (!ok) return;
      tell = true;
    }
    try { const r = await patch(`/bookings/${b.id}`, { status, tell }); setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === b.id ? { ...x, ...r } : x)) })); toast(`Marked ${LABEL[status].toLowerCase()}`); }
    catch (e) { toast(e.message, 'error'); }
  };
  const reminderText = (b) => `Hi ${b.name.split(/\s+/)[0]}, a quick reminder of your call with Smart Stack Developers on ${uk(b.starts_at)} (UK time). The joining link is in your email invite. See you soon!`;
  // WhatsApp opens in a new tab from the link itself; this only keeps the record
  const reminded = async (b) => {
    try { const r = await post(`/bookings/${b.id}/wa-reminded`, { body: reminderText(b) }); setData((d) => ({ ...d, rows: d.rows.map((x) => (x.id === b.id ? { ...x, ...r } : x)) })); }
    catch (e) { toast(e.message, 'error'); }
  };
  const columns = [
    { key: 'starts_at', label: 'When (UK)', render: (b) => <span className="font-semibold whitespace-nowrap">{uk(b.starts_at)}</span> },
    { key: 'name', label: 'Who', render: (b) => <div className="min-w-0"><p className="font-semibold">{b.name}{b.company && <span className="font-normal text-[#66758a]"> · {b.company}</span>}</p><p className="text-[12px] text-[#66758a]"><a className="hover:text-accent" href={`mailto:${b.email}`}>{b.email}</a>{b.phone && ` · ${b.phone}`}</p>{b.topic && <p className="mt-1 line-clamp-2 max-w-md text-[13px] text-[#3b4a5e]">{b.topic}</p>}</div> },
    { key: 'status', label: 'Status', render: (b) => (
      <div className="grid gap-1">
        <Badge status={b.status}>{LABEL[b.status]}</Badge>
        {b.reminded_at && <span className="text-[11px] text-[#66758a]">Email reminder sent</span>}
        {b.wa_reminder && <span className="text-[11px] text-[#1b7a43]">Asked for a WhatsApp reminder</span>}
      </div>
    ) },
    { key: 'act', label: '', className: 'text-right', render: (b) => (
      <div className="flex justify-end gap-1.5">
        {b.status === 'confirmed' && b.wa_reminder && new Date(b.starts_at) > new Date() && waNumber(b.phone) && (
          <a href={waLink(waNumber(b.phone), reminderText(b))} target="_blank" rel="noopener noreferrer" onClick={() => reminded(b)}
            title="Opens WhatsApp with the reminder filled in; press Send there"
            className={`inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold ${b.wa_reminded_at ? 'text-[#1b7a43] hover:bg-[#eef8f1]' : 'bg-[#25d366] text-white hover:bg-[#1fb457]'}`}>
            {b.wa_reminded_at ? 'WhatsApp sent ✓' : 'WhatsApp reminder'}
          </a>
        )}
        {b.enquiry_id && <Link to="/admin/pipeline" className="inline-flex h-8 items-center rounded-lg px-2 text-[13px] font-semibold text-accent hover:bg-[#eaf3fd]">Deal</Link>}
        {b.status === 'confirmed' && new Date(b.starts_at) < new Date() && <><Button size="sm" onClick={() => set(b, 'done')}>Done</Button><Button size="sm" onClick={() => set(b, 'no_show')}>No-show</Button></>}
        {b.status === 'confirmed' && new Date(b.starts_at) > new Date() && <Button size="sm" variant="danger" onClick={() => set(b, 'cancelled')}>Cancel</Button>}
      </div>
    ) },
  ];
  return (
    <>
      <PageHeader title="Bookings" sub="Strategy calls booked on the website's Book a call page. Set days and hours in Settings → Strategy call bookings."
        actions={<a href="/book" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]">Open booking page ↗</a>} />
      <div className="mb-4"><Tabs value={when} onChange={(v) => { setWhen(v); setPage(1); }} items={[['upcoming', 'Upcoming'], ['past', 'Past']]} /></div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : <Table columns={columns} rows={data?.rows} loading={loading} empty={<Empty icon="clock" title={when === 'past' ? 'No past calls' : 'No calls booked yet'}>Share the link smartstack-developers.vercel.app/book, or use the Book a call buttons on the site.</Empty>} />}
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
      </Card>
    </>
  );
}
