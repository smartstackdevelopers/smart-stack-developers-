/* Marketing tools in the admin: service + city pages, events and registrations, calculator
   estimates, where leads come from, and client referral links. */
import { useMemo, useState } from 'react';
import Icon from '../../components/Icon';
import { SERVICES } from '../../data/content';
import { download, patch, post } from '../api';
import ContentList from '../ContentList';
import { EditorFrame, FaqField, ImageField, SearchPreview, TextEditor, useRecord } from '../editing';
import { Badge, Button, Card, Empty, Input, LoadError, Modal, PageHeader, Pager, Select, Table, Tabs, TextArea, fmtDate, fmtDateTime, useLoad, useToast } from '../ui';

const SITE = typeof window !== 'undefined' ? window.location.origin : '';
const money = (n) => `£${Number(n || 0).toLocaleString('en-GB')}`;
const copy = async (text, toast, what = 'Link') => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('Could not copy; select it and copy by hand', 'error'); } };
const svcName = (id) => SERVICES.find((s) => s.id === id)?.short || '';

/* ---------- service + city pages ---------- */
export function LandingPages() {
  return (
    <ContentList section="landing" title="City pages" newLabel="New city page" statuses={['published', 'draft']}
      sub="One page per service and city, like “Web Development in Manchester”. Each needs its own real text: copied pages with only the city changed can hurt your Google ranking."
      emptyText="Write a page for a city where you have clients or want them, e.g. App Development in London."
      columns={[
        { key: 'title', label: 'Page', render: (r) => <div><p className="font-semibold">{r.title}</p><p className="text-[12px] text-[#66758a]">/locations/{r.slug}</p></div> },
        { key: 'city', label: 'City' },
        { key: 'service', label: 'Service', render: (r) => svcName(r.service) || '—', className: 'hidden md:table-cell' },
        { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
        { key: 'updated_at', label: 'Updated', render: (r) => fmtDate(r.updated_at), className: 'hidden lg:table-cell' },
      ]} />
  );
}

const LANDING_BLANK = {
  title: '', slug: '', service: null, city: '', intro: '', cover: null, faqs: [], seo_title: '', seo_desc: '', status: 'draft',
  body: '## Why businesses in [city] work with us\n[Write what is true for this city: clients you have there, how you meet them, the local sectors you know.]\n\n## What we build\n[The kinds of projects you do for companies here, with one real example if you have it.]\n\n## How a project runs\n[Weekly demos, who they talk to, how long things take.]',
};
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
const shingles = (s) => { const w = words(s); const out = new Set(); for (let i = 0; i + 2 < w.length; i++) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`); return out; };
const overlap = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; a.forEach((x) => { if (b.has(x)) n += 1; }); return n / Math.min(a.size, b.size); };

function LandingChecks({ f }) {
  const others = useLoad('/landing?size=100').data?.rows || [];
  const r = useMemo(() => {
    const mine = shingles(`${f.intro} ${f.body}`);
    const sims = others.filter((o) => o.id !== f.id).map((o) => ({ o, p: overlap(mine, shingles(`${o.intro} ${o.body}`)) })).sort((a, b) => b.p - a.p);
    const n = words(f.body).length + words(f.intro).length;
    const todo = /\[[^\]]{3,}\]/.test(`${f.title} ${f.intro} ${f.body}`);
    const city = f.city.trim().toLowerCase();
    return [
      [!todo, todo ? 'Text in [brackets] still needs writing' : 'No unfinished [bracket] text'],
      [n >= 350, `${n} words${n < 350 ? ' (aim for 350+ of useful, local detail)' : ''}`],
      [!!city && `${f.title} ${f.seo_title}`.toLowerCase().includes(city), city ? 'City in the title' : 'Add the city'],
      [!!f.service, f.service ? 'Linked to a service' : 'Choose the service'],
      [!sims[0] || sims[0].p < 0.35, sims[0] ? `${Math.round(sims[0].p * 100)}% the same as “${sims[0].o.title}”${sims[0].p >= 0.35 ? ': rewrite so it says something different' : ''}` : 'No other city pages to compare yet'],
    ];
  }, [f, others]);
  return (
    <Card title="Page check">
      <ul className="grid gap-2 text-[13px]">
        {r.map(([ok, text]) => <li key={text} className="flex items-start gap-2"><Icon name={ok ? 'check' : 'x'} className={`mt-0.5 h-4 w-4 shrink-0 ${ok ? 'text-[#1b7a43]' : 'text-[#c0392b]'}`} strokeWidth={2.4} /><span>{text}</span></li>)}
      </ul>
    </Card>
  );
}

export function LandingEdit() {
  const rec = useRecord('landing', LANDING_BLANK, 'City page');
  const { form: f, set, errors: e } = rec;
  const unfinished = f && /\[[^\]]{3,}\]/.test(`${f.title} ${f.intro} ${f.body}`);
  return (
    <EditorFrame rec={rec} section="landing" label="City page" viewUrl={f?.status === 'published' ? `/locations/${f.slug}` : null}
      actions={f && <>
        {f.status !== 'published' && <Button variant="primary" loading={rec.busy} disabled={unfinished} onClick={() => rec.save({ status: 'published' })}>Publish</Button>}
        <Button variant={f.status === 'published' ? 'primary' : 'secondary'} loading={rec.busy} onClick={() => rec.save()}>{f.status === 'published' ? 'Update' : 'Save draft'}</Button>
      </>}
      main={f && <>
        <Card>
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
              <Input label="Title (the page heading)" value={f.title} onChange={set('title')} error={e.title} max={160} placeholder="e.g. Web Development in Manchester" />
              <Input label="City or area" value={f.city} onChange={set('city')} error={e.city} placeholder="Manchester" />
            </div>
            <TextArea label="Opening line" rows={2} value={f.intro} onChange={set('intro')} error={e.intro} max={600} hint="One or two sentences under the heading" />
            <TextEditor label="Page text" value={f.body} onChange={set('body')} error={e.body} rows={18} />
          </div>
        </Card>
        <Card title="Questions and answers" actions={<span className="text-[12px] text-[#7a8798]">Local questions people ask</span>}><FaqField value={f.faqs} onChange={set('faqs')} /></Card>
        <Card title="Search engines">
          <div className="grid gap-4">
            <SearchPreview title={f.seo_title || f.title} desc={f.seo_desc || f.intro} path={`/locations/${f.slug || '…'}`} />
            <Input label="SEO title" value={f.seo_title} onChange={set('seo_title')} error={e.seo_title} max={90} hint="Empty = the title" />
            <TextArea label="SEO description" rows={2} value={f.seo_desc} onChange={set('seo_desc')} error={e.seo_desc} max={200} hint="Empty = the opening line" />
          </div>
        </Card>
      </>}
      side={f && <>
        <Card title="Publishing">
          <div className="grid gap-4">
            <Select label="Service" value={f.service || ''} onChange={(x) => set('service')(x.target.value || null)} options={[['', 'Choose…'], ...SERVICES.map((s) => [s.id, s.short || s.t])]} error={e.service} />
            <Select label="Status" value={f.status} onChange={set('status')} options={[['draft', 'Draft (hidden)'], ['published', 'Published']]} />
            <Input label="Link name" value={f.slug} onChange={set('slug')} error={e.slug} hint={`/locations/${f.slug || 'made-from-the-title'}`} />
          </div>
        </Card>
        <LandingChecks f={f} />
        <Card title="Picture"><ImageField value={f.cover} onChange={set('cover')} error={e.cover} /></Card>
      </>}
    />
  );
}

/* ---------- events ---------- */
const toLocal = (iso) => { if (!iso) return ''; const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

export function EventsList() {
  return (
    <ContentList section="events" title="Events" newLabel="New event" statuses={['published', 'draft', 'cancelled']}
      sub="Webinars and events people register for on the website (/events). Registrations get a calendar invite and a link to free their place."
      emptyText="Plan a free webinar, publish it, and share the link."
      columns={[
        { key: 'title', label: 'Event', render: (r) => <div><p className="font-semibold">{r.title}</p><p className="text-[12px] text-[#66758a]">{r.place}</p></div> },
        { key: 'starts_at', label: 'When', render: (r) => (r.starts_at ? fmtDateTime(r.starts_at) : '—') },
        { key: 'registered', label: 'Registered', render: (r) => `${r.registered}${r.capacity ? ` / ${r.capacity}` : ''}` },
        { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
      ]} />
  );
}

const EVENT_BLANK = { title: '', slug: '', summary: '', body: '', starts_at: null, minutes: 60, place: 'Online', join_link: '', capacity: null, cover: null, status: 'draft' };

function Registrations({ ev }) {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad(`/events/${ev.id}/signups`);
  const [mail, setMail] = useState(null);
  const [busy, setBusy] = useState(false);
  const setStatus = async (r, status) => {
    try { const x = await patch(`/events/signups/${r.id}`, { status }); setData((list) => list.map((y) => (y.id === r.id ? { ...y, status: x.status } : y))); } catch (e) { toast(e.message, 'error'); }
  };
  const send = async () => {
    setBusy(true);
    try { const r = await post(`/events/${ev.id}/email`, mail); toast(`Sent to ${r.sent} of ${r.of}`); setMail(null); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  if (error) return <LoadError error={error} retry={reload} />;
  const live = (data || []).filter((r) => r.status !== 'cancelled');
  return (
    <Card title={`Registrations · ${live.length}${ev.capacity ? ` of ${ev.capacity}` : ''}`} pad={false}
      actions={<div className="flex gap-2">
        <Button size="sm" icon="mail" disabled={!live.length} onClick={() => setMail({ subject: `Reminder: ${ev.title}`, body: `Hi {{first_name}},\n\nA reminder that ${ev.title} starts soon.\n${ev.join_link ? `\nJoin here: ${ev.join_link}\n` : ''}\nSee you there,\nSmart Stack Developers` })}>Email everyone</Button>
        <Button size="sm" icon="file" disabled={!data?.length} onClick={() => download(`/events/${ev.id}/signups.csv`, 'registrations.csv')}>CSV</Button>
      </div>}>
      <Table rows={data} loading={!data} empty={<p className="p-5 text-[13px] text-[#66758a]">Nobody yet. Share the event link: {SITE}/events/{ev.slug}</p>}
        columns={[
          { key: 'name', label: 'Name', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-[12px] text-[#66758a]">{r.email}{r.company ? ` · ${r.company}` : ''}</p></div> },
          { key: 'status', label: 'Status', render: (r) => <Badge tone={{ registered: 'blue', attended: 'green', cancelled: 'gray' }[r.status]}>{r.status}</Badge> },
          { key: 'act', label: '', render: (r) => (
            <div className="flex justify-end gap-1">
              {r.status !== 'attended' && <Button size="sm" variant="ghost" onClick={() => setStatus(r, 'attended')}>Came</Button>}
              {r.status !== 'cancelled' && <Button size="sm" variant="ghost" onClick={() => setStatus(r, 'cancelled')}>Cancel</Button>}
            </div>
          ) },
        ]} />
      <Modal open={!!mail} onClose={() => setMail(null)} title="Email everyone registered"
        footer={<><Button onClick={() => setMail(null)}>Close</Button><Button variant="primary" loading={busy} onClick={send}>Send to {live.filter((r) => r.status === 'registered').length}</Button></>}>
        {mail && <div className="grid gap-3">
          <Input label="Subject" value={mail.subject} onChange={(x) => setMail({ ...mail, subject: x.target.value })} max={200} />
          <TextArea label="Message" rows={9} value={mail.body} onChange={(x) => setMail({ ...mail, body: x.target.value })} hint="{{first_name}} becomes each person's first name. Their own registration link is added at the end." />
        </div>}
      </Modal>
    </Card>
  );
}

export function EventEdit() {
  const rec = useRecord('events', EVENT_BLANK, 'Event');
  const toast = useToast();
  const { form: f, set, errors: e } = rec;
  const link = f?.slug ? `${SITE}/events/${f.slug}` : '';
  return (
    <EditorFrame rec={rec} section="events" label="Event" viewUrl={f?.status !== 'draft' && f?.slug ? `/events/${f.slug}` : null}
      actions={f && <>
        {f.status === 'draft' && <Button variant="primary" loading={rec.busy} disabled={!f.starts_at} onClick={() => rec.save({ status: 'published' })}>Publish</Button>}
        <Button variant={f.status === 'draft' ? 'secondary' : 'primary'} loading={rec.busy} onClick={() => rec.save()}>{f.status === 'draft' ? 'Save draft' : 'Update'}</Button>
      </>}
      main={f && <>
        <Card>
          <div className="grid gap-4">
            <Input label="Title" value={f.title} onChange={set('title')} error={e.title} max={160} placeholder="e.g. AI for small firms: a practical hour" />
            <TextArea label="Short description" rows={2} value={f.summary} onChange={set('summary')} error={e.summary} max={400} hint="Shown on the event card and to Google" />
            <TextEditor label="Full details (agenda, who it is for, speakers)" value={f.body} onChange={set('body')} error={e.body} rows={14} />
          </div>
        </Card>
        {!rec.isNew && <Registrations ev={rec.saved || f} />}
      </>}
      side={f && <>
        <Card title="When and where">
          <div className="grid gap-4">
            <Input label="Starts (your time)" type="datetime-local" value={toLocal(f.starts_at)} onChange={(x) => set('starts_at')(x.target.value ? new Date(x.target.value).toISOString() : null)} error={e.starts_at} />
            <Select label="Length" value={f.minutes} onChange={(x) => set('minutes')(Number(x.target.value))} options={[[30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [180, '3 hours'], [240, 'Half a day'], [480, 'A full day']]} />
            <Input label="Place" value={f.place} onChange={set('place')} error={e.place} placeholder="Online (Zoom), or an address" />
            <Input label="Joining link" value={f.join_link} onChange={set('join_link')} error={e.join_link} placeholder="https://…" hint="Sent only to people who register" />
            <Input label="Places (optional)" type="number" min={1} value={f.capacity ?? ''} onChange={(x) => set('capacity')(x.target.value ? Number(x.target.value) : null)} error={e.capacity} hint="Empty = no limit" />
          </div>
        </Card>
        <Card title="Publishing">
          <div className="grid gap-4">
            <Select label="Status" value={f.status} onChange={set('status')} options={[['draft', 'Draft (hidden)'], ['published', 'Published (open for registration)'], ['cancelled', 'Cancelled (shown as cancelled)']]} />
            <Input label="Link name" value={f.slug} onChange={set('slug')} error={e.slug} hint={`/events/${f.slug || 'made-from-the-title'}`} />
            {link && f.status === 'published' && <Button icon="copy" onClick={() => copy(link, toast)}>Copy the event link</Button>}
          </div>
        </Card>
        <Card title="Picture"><ImageField value={f.cover} onChange={set('cover')} error={e.cover} /></Card>
      </>}
    />
  );
}

/* ---------- calculator estimates ---------- */
const TYPE = { website: 'Website', shop: 'Online shop', webapp: 'Web app', mobile: 'Mobile app', ai: 'AI automation' };
export function Estimates() {
  const [pg, setPg] = useState(1);
  const { data, error, reload } = useLoad(`/estimates?page=${pg}&size=30`, [pg]);
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Calculator estimates" sub="Everyone who asked for a written estimate from the website's cost calculator. Each one is also in Enquiries, ready to follow up."
        actions={<a href="/cost-calculator" target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="ext" className="h-4 w-4" />Open the calculator</a>} />
      <Card pad={false}>
        <Table rows={data?.rows} loading={!data} onRow={(r) => window.open(r.url, '_blank', 'noopener')}
          empty={<Empty title="No estimates yet" icon="coin">When someone uses the calculator and asks for their estimate by email, it shows here. Settings → Cost calculator prices sets the numbers.</Empty>}
          columns={[
            { key: 'name', label: 'Who', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-[12px] text-[#66758a]">{r.email}{r.company ? ` · ${r.company}` : ''}</p></div> },
            { key: 'what', label: 'What', render: (r) => `${TYPE[r.answers?.type] || r.answers?.type} · ${{ s: 'small', m: 'medium', l: 'large' }[r.answers?.size] || ''}${r.answers?.extras?.length ? ` + ${r.answers.extras.length} extra${r.answers.extras.length > 1 ? 's' : ''}` : ''}` },
            { key: 'range', label: 'Estimate', render: (r) => `${money(r.low_gbp)}–${money(r.high_gbp)}` },
            { key: 'status', label: 'Deal', render: (r) => (r.status ? <Badge status={r.status} /> : '—'), className: 'hidden md:table-cell' },
            { key: 'created_at', label: 'When', render: (r) => fmtDateTime(r.created_at), className: 'hidden lg:table-cell' },
          ]} />
        {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
      </Card>
    </>
  );
}

/* ---------- where leads come from (shown on the Pipeline page) ---------- */
export function LeadSources() {
  const [days, setDays] = useState('90');
  const { data, error, reload } = useLoad(`/lead-sources?days=${days}`, [days]);
  if (error) return <LoadError error={error} retry={reload} />;
  const rows = data?.rows || [];
  return (
    <Card title="Where deals come from" pad={false} actions={<Tabs value={days} onChange={setDays} items={[['30', '30 days'], ['90', '90 days'], ['365', '1 year']]} />}>
      <Table rows={rows} rowKey="source" loading={!data}
        empty={<p className="p-5 text-[13px] text-[#66758a]">No enquiries in this period yet.</p>}
        columns={[
          { key: 'source', label: 'Channel', render: (r) => <span className="font-semibold">{r.source}</span> },
          { key: 'leads', label: 'Leads' },
          { key: 'won', label: 'Won', render: (r) => `${r.won}${r.leads ? ` (${Math.round((r.won / r.leads) * 100)}%)` : ''}` },
          { key: 'won_value', label: 'Won value', render: (r) => money(r.won_value) },
          { key: 'open_value', label: 'Open deals', render: (r) => money(r.open_value), className: 'hidden md:table-cell' },
        ]} />
      <div className="border-t border-[#eef1f5] px-5 py-4 text-[12px] leading-5 text-[#66758a]">
        Worked out from the first page of each visit: Google, LinkedIn, an email you sent, a client's referral link, or tags on your own links (add <code>?utm_source=linkedin&amp;utm_campaign=jan</code> to links you post). Nothing is stored in visitors' browsers.
        {data?.campaigns?.length > 0 && <p className="mt-2">Campaign tags: {data.campaigns.map((c) => `${c.campaign} (${c.leads} lead${c.leads > 1 ? 's' : ''}${c.won ? `, ${c.won} won` : ''})`).join(' · ')}</p>}
      </div>
    </Card>
  );
}

/* ---------- a client's referral link (shown on the client page) ---------- */
export function ReferralCard({ clientId }) {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad(`/clients/${clientId}/referrals`, [clientId]);
  const [busy, setBusy] = useState(false);
  const make = async () => { setBusy(true); try { const r = await post(`/clients/${clientId}/referrals`); setData((d) => ({ ...d, ...r })); toast('Referral link ready'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <Card title="Referral link">
      {!data ? null : data.link ? (
        <div className="grid gap-3">
          <p className="text-[13px] text-[#66758a]">Give this link to the client. Enquiries that start from it are marked “Referral” and listed here, so you can thank them (the reward is yours to decide).</p>
          <div className="flex gap-2"><input readOnly value={data.link} className="h-10 min-w-0 flex-1 rounded-lg border border-[#d5dce6] bg-[#f8fafc] px-3 text-[13px]" onFocus={(x) => x.target.select()} /><Button icon="copy" onClick={() => copy(data.link, toast)}>Copy</Button></div>
          {data.rows.length ? (
            <ul className="grid gap-1.5 text-[13px]">
              {data.rows.map((r) => <li key={r.id} className="flex items-center justify-between gap-2"><span>{r.name} · {fmtDate(r.created_at)}</span><Badge status={r.status} /></li>)}
            </ul>
          ) : <p className="text-[13px] text-[#66758a]">No referrals yet.</p>}
        </div>
      ) : (
        <div className="grid gap-3">
          <p className="text-[13px] text-[#66758a]">Happy clients are the best source of new work. Make them a personal link to share; anyone who enquires through it is credited to them.</p>
          <Button icon="plus" loading={busy} onClick={make}>Make a referral link</Button>
        </div>
      )}
    </Card>
  );
}
