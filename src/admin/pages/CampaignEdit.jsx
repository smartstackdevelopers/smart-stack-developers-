import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { del, get, post, put } from '../api';
import { Badge, Button, Card, Input, LoadError, Pager, PageHeader, Select, Spinner, Table, Tabs, TextArea, fmtDateTime, useConfirm, useLoad, useToast } from '../ui';
import { CAMPAIGN_TONE, MailNotReady, Progress } from './Campaigns';
import { Placeholders } from './Templates';

const BLANK = { name: '', subject: '', body: '', audience: { tags: [] } };

function useDebounced(value, ms = 450) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
const howLong = (n, limit, gap) => {
  if (!n) return '';
  const days = Math.ceil(n / Math.max(1, limit));
  if (days > 1) return `about ${days} days (${limit} a day)`;
  const min = Math.ceil((n * gap) / 60);
  return min < 60 ? `about ${min} min` : `about ${Math.round(min / 60)} h`;
};

function Sends({ id, live }) {
  const [status, setStatus] = useState('');
  const [pg, setPg] = useState(1);
  const { data, reload } = useLoad(`/marketing/campaigns/${id}/sends?page=${pg}&size=50${status ? `&status=${status}` : ''}`);
  useEffect(() => { if (!live) return undefined; const t = setInterval(reload, 10000); return () => clearInterval(t); }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card title="Recipients" pad={false} actions={<Tabs value={status} onChange={(v) => { setStatus(v); setPg(1); }} items={[['', 'All'], ['sent', 'Sent'], ['queued', 'Waiting'], ['failed', 'Failed'], ['skipped', 'Skipped']]} />}>
      <Table rows={data?.rows} columns={[
        { key: 'email', label: 'Email', render: (r) => <div><p className="font-medium">{r.email}</p>{r.name && <p className="text-[12px] text-[#66758a]">{r.name}{r.company && ` · ${r.company}`}</p>}</div> },
        { key: 'status', label: 'Status', render: (r) => <Badge tone={{ sent: 'green', failed: 'red', queued: 'blue', skipped: 'gray' }[r.status]}>{r.status === 'queued' ? 'waiting' : r.status}</Badge> },
        { key: 'sent_at', label: 'Sent', render: (r) => (r.sent_at ? fmtDateTime(r.sent_at) : '—') },
        { key: 'error', label: 'Note', render: (r) => <span className="text-[12px] text-[#b0352a]">{r.error || (r.contact_status === 'unsubscribed' ? 'Unsubscribed later' : '')}</span>, className: 'hidden lg:table-cell' },
      ]} />
      {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
    </Card>
  );
}

export default function CampaignEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [c, setC] = useState(isNew ? null : undefined);
  const [f, setF] = useState(BLANK);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [count, setCount] = useState(null);
  const [preview, setPreview] = useState(null);
  const body = useRef(null);
  const tags = useLoad('/marketing/contacts?size=5').data?.tags || [];
  const templates = useLoad('/marketing/templates').data || [];
  const settings = useLoad('/marketing/campaigns?size=5').data;

  const loadIt = () => get(`/marketing/campaigns/${id}`).then((r) => { setC(r); setF({ name: r.name, subject: r.subject, body: r.body, audience: r.audience || { tags: [] } }); }).catch(setError);
  useEffect(() => { if (!isNew) loadIt(); else { setC(null); setF(BLANK); } }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // keep the numbers moving while it sends
  useEffect(() => { if (c?.status !== 'sending') return undefined; const t = setInterval(() => get(`/marketing/campaigns/${id}`).then(setC).catch(() => {}), 10000); return () => clearInterval(t); }, [c?.status, id]);

  const editable = isNew || ['draft', 'paused'].includes(c?.status);
  const aud = useDebounced(JSON.stringify(f.audience));
  useEffect(() => { post('/marketing/audience', { audience: JSON.parse(aud) }).then((r) => setCount(r.count)).catch(() => {}); }, [aud]);
  const pv = useDebounced(JSON.stringify([f.subject, f.body, f.audience]));
  useEffect(() => { const [subject, b, audience] = JSON.parse(pv); post('/marketing/campaigns/preview', { subject, body: b, audience }).then(setPreview).catch(() => {}); }, [pv]);

  if (error) return <LoadError error={error} />;
  if (c === undefined) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;

  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const toggleTag = (t) => setF((o) => { const has = o.audience.tags.includes(t); return { ...o, audience: { tags: has ? o.audience.tags.filter((x) => x !== t) : [...o.audience.tags, t] } }; });
  const insert = (p) => {
    const el = body.current; const v = f.body;
    const s = el ? el.selectionStart : v.length; const e = el ? el.selectionEnd : v.length;
    setF((o) => ({ ...o, body: v.slice(0, s) + p + v.slice(e) }));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + p.length, s + p.length); });
  };
  const run = async (what, fn) => { setBusy(what); try { return await fn(); } catch (e) { toast(e.message, 'error'); return null; } finally { setBusy(''); } };
  const save = () => run('save', async () => {
    const r = isNew ? await post('/marketing/campaigns', f) : await put(`/marketing/campaigns/${id}`, f);
    setC(r); toast('Campaign saved');
    if (isNew) nav(`/admin/campaigns/${r.id}`, { replace: true });
    return r;
  });
  const test = () => run('test', async () => { const r = await post('/marketing/campaigns/test', f); toast(`Test sent to ${r.to}. Check that inbox (and spam).`); });
  const start = async () => {
    const limit = c?.dailyLimit || settings?.dailyLimit || 80; const gap = c?.gapSeconds || 45;
    const ok = await confirm({ title: c?.status === 'paused' ? 'Resume sending?' : `Send to ${count} contacts?`,
      text: `Each contact gets a personal copy, one email every ${gap} seconds, at most ${limit} a day. This will take ${howLong(count, limit, gap)}. You can pause at any time.`, ok: c?.status === 'paused' ? 'Resume' : 'Start sending' });
    if (!ok) return;
    const saved = await save();
    if (!saved) return;
    await run('start', async () => { const r = await post(`/marketing/campaigns/${saved.id}/start`); setC(r); toast('Sending started'); });
  };
  const action = (what, msg) => run(what, async () => { const r = await post(`/marketing/campaigns/${id}/${what}`); setC(r); toast(msg); });
  const stop = async () => { if (await confirm({ title: 'Stop this campaign?', text: 'Emails not sent yet are dropped. This cannot be resumed.', ok: 'Stop campaign', danger: true })) action('cancel', 'Campaign stopped'); };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this campaign?', text: 'Its send history is removed too. Contacts are kept.', ok: 'Delete', danger: true }))) return;
    run('delete', async () => { await del(`/marketing/campaigns/${id}`); toast('Campaign deleted'); nav('/admin/campaigns'); });
  };
  const mailReady = c ? c.mailReady : settings?.mailReady;

  return (
    <>
      <PageHeader
        back={<Link to="/admin/campaigns" className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#66758a] hover:text-accent"><Icon name="left" className="h-4 w-4" />All campaigns</Link>}
        title={isNew ? 'New campaign' : c.name}
        sub={c && <span className="inline-flex items-center gap-2"><Badge tone={CAMPAIGN_TONE[c.status]}>{c.status}</Badge>{c.started_at && `Started ${fmtDateTime(c.started_at)}`}{c.finished_at && ` · finished ${fmtDateTime(c.finished_at)}`}</span>}
        actions={<>
          {editable && <Button loading={busy === 'save'} onClick={save}>Save draft</Button>}
          {editable && <Button icon="mail" loading={busy === 'test'} onClick={test} disabled={!mailReady}>Send me a test</Button>}
          {editable && <Button variant="primary" icon="arrow" loading={busy === 'start'} onClick={start} disabled={!mailReady || !count || !f.subject.trim() || !f.body.trim()}>{c?.status === 'paused' ? 'Resume sending' : 'Start sending'}</Button>}
          {c?.status === 'sending' && <Button loading={busy === 'pause'} onClick={() => action('pause', 'Paused')}>Pause</Button>}
          {['sending', 'paused'].includes(c?.status) && <Button variant="danger" onClick={stop}>Stop</Button>}
          {c && ['draft', 'done', 'cancelled'].includes(c.status) && <Button variant="ghost" icon="trash" onClick={remove}>Delete</Button>}
        </>}
      />
      {mailReady === false && <MailNotReady user={user} />}
      {c && c.status !== 'draft' && (
        <Card className="mb-6">
          <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Progress c={c} />
            <p className="text-[13px] text-[#66758a]">{c.queued} waiting · {c.skipped} skipped · {c.unsubscribed} unsubscribed · sent today {c.sentToday}/{c.dailyLimit}</p>
          </div>
          {c.pauseReason === 'login' && <p className="mt-3 text-[13px] text-[#b0352a]">Paused because Gmail refused the sign-in (wrong password). In Settings → Email sending, paste a Google <b>App Password</b> (not your normal Gmail password) and press "Save and send me a test". When that works, come back and press Resume. No one has been skipped.</p>}
          {c.pauseReason === 'domain' && <p className="mt-3 text-[13px] text-[#b0352a]">Paused because the sending domain is not verified at Resend yet. Verify it at resend.com/domains, then press Resume. No one has been skipped.</p>}
          {c.pauseReason === 'connection' && <p className="mt-3 text-[13px] text-[#b0352a]">Paused because the mail server could not be reached. Press Resume to try again. No one has been skipped.</p>}
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="grid min-w-0 content-start gap-6">
          <Card title="Message">
            <fieldset disabled={!editable} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
                <Input label="Campaign name (only you see this)" value={f.name} onChange={set('name')} placeholder="e.g. January intro to agencies" />
                <Select label="Start from a template" value="" onChange={(e) => { const t = templates.find((x) => String(x.id) === e.target.value); if (t) setF((o) => ({ ...o, subject: t.subject, body: t.body, name: o.name || t.name })); }}
                  options={[['', templates.length ? 'Choose…' : 'No templates yet'], ...templates.map((t) => [String(t.id), t.name])]} />
              </div>
              <Input label="Subject" value={f.subject} onChange={set('subject')} max={200} placeholder="Quick idea for {{company|your team}}" />
              <TextArea ref={body} label="Message" rows={14} value={f.body} onChange={set('body')} max={20000}
                hint="Plain text works best for inbox delivery. Blank line = new paragraph. Links are made clickable. The company address and an unsubscribe link are added at the end automatically." />
              <Placeholders onPick={insert} />
            </fieldset>
          </Card>
          {c && c.status !== 'draft' && <Sends id={c.id} live={c.status === 'sending'} />}
        </div>

        <div className="grid content-start gap-6">
          <Card title="Who gets it">
            <fieldset disabled={!editable}>
              <p className="mb-3 text-[13px] text-[#66758a]">{f.audience.tags.length ? 'Subscribed contacts with any of these tags:' : 'Every subscribed contact. Pick tags to narrow it down:'}</p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => {
                  const on = f.audience.tags.includes(t.tag);
                  return <button key={t.tag} type="button" onClick={() => toggleTag(t.tag)} className={`rounded-full border px-2.5 py-1 text-[12px] font-semibold ${on ? 'border-accent bg-accent text-white' : 'border-[#d5dce6] bg-white text-[#3b4a5e] hover:border-accent'}`}>{t.tag} <span className="opacity-70">{t.n}</span></button>;
                })}
                {!tags.length && <Link to="/admin/contacts" className="text-[13px] font-semibold text-accent">Add contacts first</Link>}
              </div>
            </fieldset>
            <p className="mt-4 rounded-lg bg-[#f4f8fd] px-3 py-2.5 text-[14px]"><b className="text-[18px] text-[#0f1f36]">{count ?? '…'}</b> recipients{count ? ` · ${howLong(count, c?.dailyLimit || settings?.dailyLimit || 80, c?.gapSeconds || 45)}` : ''}</p>
          </Card>
          <Card title="Preview" actions={preview && <span className="truncate text-[12px] text-[#66758a]">as {preview.to}</span>}>
            {preview ? (
              <div className="overflow-hidden rounded-lg border border-[#e3e8ef]">
                <div className="border-b border-[#eef1f5] bg-[#fafbfd] px-3 py-2 text-[13px]"><span className="text-[#66758a]">Subject: </span><b>{preview.subject || '—'}</b></div>
                <iframe title="Email preview" sandbox="" srcDoc={`<!doctype html><html><body style="margin:12px">${preview.html}</body></html>`} className="h-[420px] w-full bg-white" />
              </div>
            ) : <div className="flex justify-center py-10 text-accent"><Spinner /></div>}
          </Card>
        </div>
      </div>
    </>
  );
}
