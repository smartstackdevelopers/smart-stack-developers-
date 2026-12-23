/* Business growth: social post planner, campaign links, the month-by-month growth report and
   uptime. Social posts are posted by a person (the networks' posting APIs need approved apps). */
import { useState } from 'react';
import { del, download, post, put } from '../api';
import { Badge, Button, Card, Empty, Input, LoadError, Modal, PageHeader, Select, Table, Tabs, TextArea, fmtDate, fmtDateTime, timeAgo, useConfirm, useLoad, useToast } from '../ui';

const NETWORKS = [['linkedin', 'LinkedIn'], ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['x', 'X (Twitter)'], ['other', 'Other']];
const NET = Object.fromEntries(NETWORKS);
const STATUS = [['idea', 'Idea'], ['ready', 'Ready to post'], ['posted', 'Posted']];
const STATUS_TONE = { idea: 'gray', ready: 'amber', posted: 'green' };
const thisMonth = () => new Date().toISOString().slice(0, 7);
const monthName = (m, long) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' });
const shiftMonth = (m, n) => { const d = new Date(`${m}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const gbp = (n) => `£${Number(n || 0).toLocaleString('en-GB', { maximumFractionDigits: 0 })}`;
async function copyText(text, toast, what = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(what); } catch { toast('Could not copy: select the text and copy it yourself', 'error'); }
}
const LINK_CLASS = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dce6] bg-white px-3 text-[13px] font-semibold hover:bg-[#f3f6fa]';

/* ---------- social posts ---------- */
// a page of this site gets tags so its visits and enquiries are counted against the network
export function socialLink(p) {
  if (!p.link) return '';
  if (!p.link.startsWith('/')) return p.link;
  const u = new URL(p.link, window.location.origin);
  u.searchParams.set('utm_source', p.platform); u.searchParams.set('utm_medium', 'social'); u.searchParams.set('utm_campaign', 'social-posts');
  return u.toString();
}
export const postText = (p) => [p.body.trim(), socialLink(p)].filter(Boolean).join('\n\n');
// where to post: the network's own share page (text filled in where the network allows it)
function shareUrl(p) {
  const text = postText(p);
  const link = socialLink(p);
  return {
    linkedin: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`,
    x: `https://x.com/intent/post?text=${encodeURIComponent(text)}`,
    facebook: link ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` : 'https://www.facebook.com/',
    instagram: 'https://www.instagram.com/',
  }[p.platform] || '';
}

const BLANK_POST = { platform: 'linkedin', body: '', link: '', plan_on: '', status: 'idea', post_url: '', notes: '' };
function PostForm({ open, onClose, onSaved, item, limits }) {
  const toast = useToast();
  const [f, setF] = useState(BLANK_POST);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(null);
  if (open && seen !== item) { setSeen(item); setF(item?.id ? { ...BLANK_POST, ...item, plan_on: item.plan_on ? String(item.plan_on).slice(0, 10) : '', image: undefined } : { ...BLANK_POST, ...item }); setErr({}); }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const max = limits?.[f.platform] || 3000;
  const save = async () => {
    setBusy(true); setErr({});
    const body = { ...f, plan_on: f.plan_on || null, post_url: f.status === 'posted' ? f.post_url : '' };
    try { const r = f.id ? await put(`/social/${f.id}`, body) : await post('/social', body); toast('Saved'); onSaved(r); }
    catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={f.id ? 'Edit post' : 'Plan a post'} size="max-w-2xl"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Select label="Network" value={f.platform} onChange={set('platform')} options={NETWORKS} error={err.platform} />
          <Input label="Post on" type="date" value={f.plan_on} onChange={set('plan_on')} error={err.plan_on} hint="Empty = an idea for later" />
          <Select label="Status" value={f.status} onChange={set('status')} options={STATUS} error={err.status} />
        </div>
        <TextArea label="Text" rows={7} max={max} value={f.body} onChange={set('body')} error={err.body}
          hint={f.platform === 'x' ? 'X allows 280 characters, and a link counts as 23.' : 'Short lines, one idea, and a clear next step.'} />
        <Input label="Link (optional)" value={f.link} onChange={set('link')} error={err.link} placeholder="/insights/your-post or https://…"
          hint="A page of this site (starting with /) gets tags, so visits and enquiries from this network show in the reports." />
        {f.status === 'posted' && <Input label="Address of the post (optional)" value={f.post_url} onChange={set('post_url')} error={err.post_url} placeholder="https://www.linkedin.com/feed/update/…" />}
        <TextArea label="Notes for the team (optional)" rows={2} value={f.notes} onChange={set('notes')} error={err.notes} />
      </div>
    </Modal>
  );
}

export function SocialPlanner() {
  const toast = useToast();
  const confirm = useConfirm();
  const [month, setMonth] = useState(thisMonth());
  const [form, setForm] = useState(null);
  const { data, error, loading, reload } = useLoad(`/social?month=${month}`, [month]);
  const rows = data?.rows || [];
  const stat = (k) => (data?.stats || []).reduce((n, s) => n + s[k], 0);
  const setStatus = async (p, status) => {
    try { await put(`/social/${p.id}`, { ...p, plan_on: p.plan_on ? String(p.plan_on).slice(0, 10) : null, image: undefined, status }); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const openToPost = async (p) => {
    await copyText(postText(p), toast, 'Text copied: paste it into the post if it is not filled in');
  };
  const remove = async (p) => {
    if (!(await confirm({ title: 'Delete this post?', text: 'It is removed from the planner.', ok: 'Delete', danger: true }))) return;
    try { await del(`/social/${p.id}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const columns = [
    { key: 'plan_on', label: 'Date', render: (p) => (p.plan_on ? fmtDate(p.plan_on) : <span className="text-[#98a4b3]">Idea</span>) },
    { key: 'post', label: 'Post', render: (p) => <div className="max-w-[460px]"><p className="mb-1 flex flex-wrap items-center gap-1.5"><Badge tone="blue">{NET[p.platform]}</Badge><Badge tone={STATUS_TONE[p.status]}>{STATUS.find((s) => s[0] === p.status)[1]}</Badge></p><p className="line-clamp-2 text-[13px] whitespace-pre-line text-[#3b4a5e]">{p.body}</p>{p.post_url && <a href={p.post_url} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-accent hover:underline" onClick={(e) => e.stopPropagation()}>See the post ↗</a>}</div> },
    { key: 'act', label: '', render: (p) => (
      <div className="flex flex-wrap justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
        <Button size="sm" icon="copy" onClick={() => copyText(postText(p), toast)}>Copy</Button>
        {p.status !== 'posted' && shareUrl(p) && <a href={shareUrl(p)} target="_blank" rel="noreferrer" className={LINK_CLASS} onClick={() => openToPost(p)}>Open {p.platform === 'x' ? 'X' : NET[p.platform]} ↗</a>}
        {p.status !== 'posted' && <Button size="sm" onClick={() => setStatus(p, 'posted')}>Mark posted</Button>}
        <Button size="sm" variant="ghost" icon="trash" aria-label="Delete" onClick={() => remove(p)} />
      </div>
    ) },
  ];
  return (
    <>
      <PageHeader title="Social posts" sub="Plan posts for LinkedIn, Facebook, Instagram and X, then post them yourself: Copy puts the text (with a tagged link) on the clipboard and Open goes to the network."
        actions={<Button variant="primary" icon="plus" onClick={() => setForm({ plan_on: month === thisMonth() ? new Date().toISOString().slice(0, 10) : `${month}-01` })}>Plan a post</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Button size="sm" icon="left" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} />
        <p className="min-w-[150px] text-center text-[15px] font-bold text-[#0f1f36]">{monthName(month, true)}</p>
        <Button size="sm" icon="right" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} />
        {month !== thisMonth() && <Button size="sm" variant="ghost" onClick={() => setMonth(thisMonth())}>This month</Button>}
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[['Planned this month', data ? stat('planned') : '…', 'Ideas and posts ready to go'], ['Posted this month', data ? stat('posted') : '…', 'Two or three a week is a good pace'],
          ['Networks used', data ? (data.stats || []).length : '…', (data?.stats || []).map((s) => NET[s.platform]).join(', ') || 'None yet']].map(([k, v, s]) => (
          <Card key={k}><p className="text-[13px] font-medium text-[#66758a]">{k}</p><p className="mt-2 text-[26px] leading-none font-bold text-[#0f1f36]">{v}</p><p className="mt-2 text-[12px] text-[#7a8798]">{s}</p></Card>
        ))}
      </div>
      {error ? <LoadError error={error} retry={reload} /> : (
        <Card pad={false}>
          <Table columns={columns} rows={rows} loading={loading} onRow={(p) => setForm(p)}
            empty={<Empty icon="msg" title="Nothing planned this month" action={<Button variant="primary" icon="plus" onClick={() => setForm({})}>Plan a post</Button>}>Write a few posts in one go, give each a date, and post them when the day comes.</Empty>} />
        </Card>
      )}
      <p className="mt-3 text-[12px] text-[#7a8798]">Automatic posting needs each network's approved developer app (LinkedIn, Meta) or a paid plan (X), so posts are published by hand here.</p>
      <PostForm open={!!form} item={form} limits={data?.limits} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); }} />
    </>
  );
}

/* ---------- campaign links ---------- */
const BLANK_LINK = { name: '', target: '/', source: '', medium: '', campaign: '', content: '' };
const MEDIUMS = [['', 'Choose…'], ['social', 'social (posts)'], ['email', 'email'], ['paid-social', 'paid-social (ads)'], ['cpc', 'cpc (search ads)'], ['referral', 'referral (another site)'], ['print', 'print (flyer, card, QR)'], ['event', 'event']];
export function CampaignLinks() {
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState(BLANK_LINK);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useLoad('/campaign-links');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const create = async () => {
    setBusy(true); setErr({});
    try { const l = await post('/campaign-links', f); await copyText(l.url, toast, 'Link saved and copied'); setF({ ...BLANK_LINK, source: f.source, medium: f.medium, campaign: f.campaign }); reload(); }
    catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (l) => {
    if (!(await confirm({ title: 'Delete this link?', text: 'People who already have it can still open it; it is just taken off this list.', ok: 'Delete', danger: true }))) return;
    try { await del(`/campaign-links/${l.id}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const columns = [
    { key: 'name', label: 'Link', render: (l) => <div className="min-w-0 max-w-[420px]"><p className="font-semibold">{l.name}</p><p className="truncate text-[12px] text-[#66758a]" title={l.url}>{l.url}</p></div> },
    { key: 'tags', label: 'Tags', className: 'hidden lg:table-cell', render: (l) => <div className="flex flex-wrap gap-1"><Badge tone="blue">{l.source}</Badge><Badge tone="gray">{l.medium}</Badge><Badge tone="amber">{l.campaign}</Badge></div> },
    { key: 'leads', label: 'Leads', render: (l) => l.leads || '—' },
    { key: 'won', label: 'Won', render: (l) => (l.won ? `${l.won} · ${gbp(l.won_value)}` : '—') },
    { key: 'act', label: '', render: (l) => <div className="flex justify-end gap-1.5"><Button size="sm" icon="copy" onClick={() => copyText(l.url, toast)}>Copy</Button><Button size="sm" variant="ghost" icon="trash" aria-label="Delete" onClick={() => remove(l)} /></div> },
  ];
  return (
    <>
      <PageHeader title="Campaign links" sub="Links with tags (utm_source, utm_medium, utm_campaign) for posts, ads, emails, flyers and partners. Every enquiry remembers the tags it came with, so you can see which campaign brought leads and won work." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-2 xl:order-1">
          {error ? <LoadError error={error} retry={reload} /> : (
            <Card pad={false}>
              <Table columns={columns} rows={data || []} loading={loading} empty={<Empty icon="globe" title="No campaign links yet">Make one on the right for your next post, ad or email.</Empty>} />
            </Card>
          )}
          <p className="mt-3 text-[12px] text-[#7a8798]">Leads are counted by campaign and source. Visits per link show in Google Analytics (Reports → Acquisition → Traffic acquisition) once GA4 is set up in Settings.</p>
        </div>
        <Card title="Make a link" className="order-1 xl:order-2">
          <div className="grid gap-3">
            <Input label="Name (for you)" value={f.name} onChange={set('name')} error={err.name} placeholder="Spring offer, LinkedIn post 1" />
            <Input label="Page of the site" value={f.target} onChange={set('target')} error={err.target} placeholder="/book" hint="Starts with /, like /book or /cost-calculator" />
            <Input label="Source" value={f.source} onChange={set('source')} error={err.source} placeholder="linkedin, newsletter, partner-name" />
            <Select label="Medium" value={f.medium} onChange={set('medium')} options={MEDIUMS} error={err.medium} />
            <Input label="Campaign" value={f.campaign} onChange={set('campaign')} error={err.campaign} placeholder="spring-offer-2027" />
            <Input label="Content (optional)" value={f.content} onChange={set('content')} error={err.content} placeholder="post-1, blue-button" hint="To tell two links of one campaign apart" />
            <Button variant="primary" loading={busy} onClick={create}>Save and copy link</Button>
          </div>
        </Card>
      </div>
    </>
  );
}

/* ---------- growth report and uptime ---------- */
function MonthBars({ rows, k, money, color = '#0a76db' }) {
  const max = Math.max(1, ...rows.map((r) => r[k] || 0));
  return (
    <div className="flex h-[150px] items-end gap-1.5" role="img" aria-label={`${k} by month`}>
      {rows.map((r) => (
        <div key={r.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${monthName(r.month)}: ${money ? gbp(r[k]) : r[k]}`}>
          <span className="text-[10px] font-semibold text-[#66758a]">{r[k] ? (money ? gbp(r[k]).replace('£', '') : r[k]) : ''}</span>
          <div className="w-full rounded-t" style={{ height: `${Math.max(2, ((r[k] || 0) / max) * 110)}px`, background: r[k] ? color : '#dfe6ee' }} />
          <span className="text-[10px] text-[#98a4b3]">{monthName(r.month).split(' ')[0]}</span>
        </div>
      ))}
    </div>
  );
}

function GrowthReport() {
  const toast = useToast();
  const [months, setMonths] = useState('12');
  const { data, error, loading, reload } = useLoad(`/reports/growth?months=${months}`, [months]);
  if (error) return <LoadError error={error} retry={reload} />;
  if (loading && !data) return <p className="py-10 text-center text-[#98a4b3]">Loading…</p>;
  const t = data.totals;
  const winRate = t.leads ? Math.round((t.won / t.leads) * 100) : 0;
  const cols = [
    ['month', 'Month', (r) => monthName(r.month)], ['visits', 'Visits'], ['leads', 'Leads'], ['leadRate', 'Leads / 100 visits', (r) => r.leadRate ?? '—'],
    ['won', 'Won'], ['wonValue', 'Won value', (r) => gbp(r.wonValue)], ['paid', 'Paid in', (r) => gbp(r.paid)], ['newClients', 'New clients'],
    ['subscribers', 'Sign-ups'], ['emailsSent', 'Emails sent'], ['emailsClicked', 'Clicked'], ['whatsapp', 'WhatsApp'], ['socialPosts', 'Social posts'],
  ];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Tabs value={months} onChange={setMonths} items={[['3', '3 months'], ['6', '6 months'], ['12', '12 months'], ['24', '24 months']]} />
        <div className="flex gap-2">
          <Button icon="file" onClick={() => download(`/reports/growth.csv?months=${months}`, 'growth-report.csv').catch((e) => toast(e.message, 'error'))}>Download CSV</Button>
          <Button icon="file" onClick={() => window.print()}>Print / PDF</Button>
        </div>
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Website visits', t.visits.toLocaleString('en-GB'), `Page views counted without cookies, ${months} months`], ['Leads', t.leads, `${t.visits ? Math.round((t.leads / t.visits) * 1000) / 10 : 0} per 100 visits`],
          ['Won deals', `${t.won} · ${gbp(t.wonValue)}`, `${winRate}% of leads won`], ['Paid invoices', gbp(t.paid), `Invoiced ${gbp(t.invoiced)}, ${t.newClients} new client${t.newClients === 1 ? '' : 's'}`]].map(([k, v, s]) => (
          <Card key={k}><p className="text-[13px] font-medium text-[#66758a]">{k}</p><p className="mt-2 text-[24px] leading-none font-bold text-[#0f1f36]">{v}</p><p className="mt-2 text-[12px] text-[#7a8798]">{s}</p></Card>
        ))}
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card title="Leads by month"><MonthBars rows={data.rows} k="leads" /></Card>
        <Card title="Paid in by month (£)"><MonthBars rows={data.rows} k="paid" money color="#0d3f8a" /></Card>
        <Card title="Website visits by month"><MonthBars rows={data.rows} k="visits" color="#7fb6f1" /></Card>
        <Card title="Where leads came from">
          {data.channels.length ? (
            <table className="w-full text-[13px]"><thead><tr className="text-left text-[12px] text-[#66758a]"><th className="pb-2 font-semibold">Channel</th><th className="pb-2 text-right font-semibold">Leads</th><th className="pb-2 text-right font-semibold">Won</th><th className="pb-2 text-right font-semibold">Won value</th></tr></thead>
              <tbody>{data.channels.map((c) => <tr key={c.source} className="border-t border-[#eef1f5]"><td className="py-2 capitalize">{c.source}</td><td className="py-2 text-right">{c.leads}</td><td className="py-2 text-right">{c.won}</td><td className="py-2 text-right">{gbp(c.won_value)}</td></tr>)}</tbody></table>
          ) : <p className="py-6 text-center text-[13px] text-[#98a4b3]">No leads in this period yet</p>}
        </Card>
      </div>
      <Card title="Month by month" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[13px]">
            <thead><tr className="bg-[#f6f8fb] text-left text-[12px] text-[#66758a]">{cols.map(([k, l]) => <th key={k} className={`px-3 py-2.5 font-semibold ${k === 'month' ? '' : 'text-right'}`}>{l}</th>)}</tr></thead>
            <tbody>
              {[...data.rows].reverse().map((r) => <tr key={r.month} className="border-t border-[#eef1f5]">{cols.map(([k, , f]) => <td key={k} className={`px-3 py-2 ${k === 'month' ? 'font-semibold' : 'text-right'}`}>{f ? f(r) : r[k]}</td>)}</tr>)}
              <tr className="border-t-2 border-[#d5dce6] font-bold">{cols.map(([k]) => <td key={k} className={`px-3 py-2 ${k === 'month' ? '' : 'text-right'}`}>{k === 'month' ? 'Total' : k === 'leadRate' ? (t.visits ? Math.round((t.leads / t.visits) * 1000) / 10 : '—') : ['wonValue', 'paid'].includes(k) ? gbp(t[k]) : t[k]}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-[12px] text-[#7a8798]">Leads leave out spam. Won value is the deal value set on each enquiry. Paid in counts invoices by the day they were marked paid.</p>
    </>
  );
}

function Uptime() {
  const { data, error, loading, reload } = useLoad('/uptime');
  if (error) return <LoadError error={error} retry={reload} />;
  if (loading && !data) return <p className="py-10 text-center text-[#98a4b3]">Loading…</p>;
  return (
    <>
      {!data.on && <p className="mb-4 rounded-lg bg-[#fff6e5] px-4 py-3 text-[13px] text-[#8a5a00]">Uptime checks are off. Turn them on in Settings → Automatic emails.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        {data.targets.map((t) => {
          const up = t.last ? t.last.ok : null;
          return (
            <Card key={t.target} title={t.target} actions={<Badge tone={up == null ? 'gray' : up ? 'green' : 'red'}>{up == null ? 'Not checked yet' : up ? 'Up' : 'Down'}</Badge>}>
              <p className="mb-4 truncate text-[12px] text-[#66758a]">{t.url}</p>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div><p className="text-[22px] font-bold text-[#0f1f36]">{t.uptime == null ? '—' : `${t.uptime}%`}</p><p className="text-[12px] text-[#66758a]">Uptime, 30 days</p></div>
                <div><p className="text-[22px] font-bold text-[#0f1f36]">{t.avg_ms == null ? '—' : `${t.avg_ms} ms`}</p><p className="text-[12px] text-[#66758a]">Average answer</p></div>
                <div><p className="text-[22px] font-bold text-[#0f1f36]">{t.checks}</p><p className="text-[12px] text-[#66758a]">Checks</p></div>
              </div>
              <p className="mt-4 text-[13px] text-[#3b4a5e]">{t.last ? <>Last check {timeAgo(t.last.checked_at)}{t.last.ok ? ` (${t.last.status}, ${t.last.ms} ms)` : `: ${t.last.error}`}</> : 'The first check runs within 5 minutes of the server starting.'}</p>
              {t.downSince && <p className="mt-1 text-[13px] font-semibold text-[#b0352a]">Down since {fmtDateTime(t.downSince)}</p>}
              {t.incidents.length > 0 && (
                <div className="mt-4"><p className="mb-1.5 text-[12px] font-semibold text-[#66758a]">Failed checks (latest 10)</p>
                  <ul className="grid gap-1 text-[12px]">{t.incidents.map((i) => <li key={i.checked_at} className="flex justify-between gap-3 rounded bg-[#fbeeee] px-2.5 py-1.5"><span>{fmtDateTime(i.checked_at)}</span><span className="truncate text-[#b0352a]">{i.error}</span></li>)}</ul></div>
              )}
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] text-[#7a8798]">The server checks the website and the API every 5 minutes through the public address. After two failed checks in a row it emails the address in Settings → Automatic emails, and again when it is back.</p>
    </>
  );
}

export function Reports() {
  const [tab, setTab] = useState('growth');
  return (
    <>
      <PageHeader title="Growth reports" sub="Traffic, leads, deals, money and marketing month by month, and whether the website is up." />
      <div className="mb-5 print:hidden"><Tabs value={tab} onChange={setTab} items={[['growth', 'Growth report'], ['uptime', 'Uptime']]} /></div>
      {tab === 'growth' ? <GrowthReport /> : <Uptime />}
    </>
  );
}
