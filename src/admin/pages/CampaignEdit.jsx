import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { del, get, post, put } from '../api';
import { Badge, Button, Card, Input, LoadError, Pager, PageHeader, Select, Spinner, Table, Tabs, TextArea, fmtDateTime, useConfirm, useLoad, useToast } from '../ui';
import { CAMPAIGN_TONE, MailNotReady, Progress } from './Campaigns';
import { Placeholders } from './Templates';
import { spamCheck } from '../spamcheck';

const BLANK = { name: '', subject: '', body: '', audience: { tags: [] }, followups: [], sendAt: '' };
const FOLLOWUP = { days: 3, subject: '', body: 'Hi {{first_name|there}},\n\nJust bringing this back to the top of your inbox in case it got buried. Would a short call next week be useful?\n\nBest regards' };

// a stored ISO time as the value of a datetime-local box (the browser's own time zone), and back
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const payload = (f) => ({ ...f, sendAt: f.sendAt ? new Date(f.sendAt).toISOString() : null });
const stepName = (n) => (n ? `Follow-up ${n}` : 'First email');
const hours = (c) => (c?.workHours ? `Mon–Fri ${String(c.workStart ?? 9).padStart(2, '0')}:00–${String(c.workEnd ?? 17).padStart(2, '0')}:00 UK time` : 'any time of day');

function SpamCheck({ subject, body }) {
  const r = spamCheck(subject, body);
  const tone = r.score >= 85 ? 'green' : r.score >= 60 ? 'amber' : 'red';
  return (
    <Card title="Spam check" actions={<Badge tone={tone}>{r.score}/100</Badge>}>
      <ul className="grid gap-2 text-[13px]">
        {r.items.map((i) => (
          <li key={i.text} className="flex gap-2">
            <Icon name={i.ok ? 'check' : 'x'} className={`mt-0.5 h-4 w-4 shrink-0 ${i.ok ? 'text-[#1f8a4c]' : 'text-[#c0392b]'}`} strokeWidth={2.2} />
            <span className={i.ok ? 'text-[#66758a]' : 'text-[#1d2b3f]'}>{i.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-[#98a4b3]">Advice only. Sending slowly from a verified domain matters most.</p>
    </Card>
  );
}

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

function Sends({ id, live, onChange }) {
  const [status, setStatus] = useState('');
  const [pg, setPg] = useState(1);
  const [busy, setBusy] = useState('');
  const toast = useToast();
  const confirm = useConfirm();
  const { data, reload } = useLoad(`/marketing/campaigns/${id}/sends?page=${pg}&size=50${status ? `&status=${status}` : ''}`);
  useEffect(() => { if (!live) return undefined; const t = setInterval(reload, 10000); return () => clearInterval(t); }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (r, what) => {
    if (what === 'enquiry' && !(await confirm({ title: `Move ${r.name || r.email} to Enquiries?`, text: 'An enquiry is created for the sales team, and the contact gets the tag "interested".', ok: 'Move to Enquiries' }))) return;
    setBusy(`${what}${r.id}`);
    try {
      const x = await post(`/marketing/contacts/${r.contact_id}/${what}`);
      toast(what === 'replied' ? `Marked as replied${x.stopped ? `; ${x.stopped} follow-up${x.stopped > 1 ? 's' : ''} stopped` : ''}` : 'Added to Enquiries');
      reload(); onChange?.();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  return (
    <Card title="Recipients" pad={false} actions={<Tabs value={status} onChange={(v) => { setStatus(v); setPg(1); }} items={[['', 'All'], ['sent', 'Sent'], ['queued', 'Waiting'], ['failed', 'Failed'], ['skipped', 'Skipped']]} />}>
      <Table rows={data?.rows} columns={[
        { key: 'email', label: 'Email', render: (r) => <div><p className="font-medium">{r.email}</p><p className="text-[12px] text-[#66758a]">{stepName(r.step)}{r.name && ` · ${r.name}`}{r.company && ` · ${r.company}`}</p></div> },
        { key: 'status', label: 'Status', render: (r) => (
          <div className="flex flex-wrap gap-1">
            <Badge tone={{ sent: 'green', failed: 'red', queued: 'blue', skipped: 'gray' }[r.status]}>{r.status === 'queued' ? 'waiting' : r.status}</Badge>
            {r.clicks > 0 && <Badge tone="blue">clicked{r.clicks > 1 ? ` ×${r.clicks}` : ''}</Badge>}
            {r.replied_at && <Badge tone="green">replied</Badge>}
          </div>
        ) },
        { key: 'sent_at', label: 'Sent', render: (r) => (r.sent_at ? fmtDateTime(r.sent_at) : r.status === 'queued' && r.send_after && new Date(r.send_after) > new Date() ? <span className="text-[12px] text-[#66758a]">due {fmtDateTime(r.send_after)}</span> : '—') },
        { key: 'error', label: 'Note', render: (r) => <span className="text-[12px] text-[#b0352a]">{r.error || (r.contact_status === 'unsubscribed' ? 'Unsubscribed later' : '')}</span>, className: 'hidden lg:table-cell' },
        { key: 'act', label: '', render: (r) => r.status === 'sent' && r.contact_id && (
          <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {!r.replied_at && <Button size="sm" variant="ghost" loading={busy === `replied${r.id}`} onClick={() => act(r, 'replied')} title="They answered: stop their follow-ups">Replied</Button>}
            <Button size="sm" variant="ghost" loading={busy === `enquiry${r.id}`} onClick={() => act(r, 'enquiry')} title="Hand them to sales as an enquiry">Interested</Button>
          </div>
        ) },
      ]} />
      {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPg} />}
    </Card>
  );
}

function Followups({ list, onChange, subject, disabled }) {
  const setOne = (i, k, v) => onChange(list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <Card title="Automatic follow-ups" actions={!disabled && list.length < 3 && <Button size="sm" icon="plus" onClick={() => onChange([...list, { ...FOLLOWUP }])}>Add follow-up</Button>}>
      <p className="mb-4 text-[13px] text-[#66758a]">Most replies come from the 2nd or 3rd email. A follow-up goes only to people who have not replied, a set number of days after the previous email, in the same thread. Mark someone as Replied in the list below and their follow-ups stop.</p>
      {!list.length && <p className="text-[13px] text-[#98a4b3]">No follow-ups. Add one to send a short reminder.</p>}
      <fieldset disabled={disabled} className="grid gap-5">
        {list.map((x, i) => (
          <div key={i} className="rounded-lg border border-[#e3e8ef] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <b className="text-[14px] text-[#0f1f36]">Follow-up {i + 1}</b>
              {!disabled && <Button size="sm" variant="ghost" icon="trash" onClick={() => onChange(list.filter((_, j) => j !== i))}>Remove</Button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Input label="Days after previous" type="number" min={1} value={x.days} onChange={(e) => setOne(i, 'days', Math.max(1, Math.min(30, Number(e.target.value) || 1)))} />
              <Input label="Subject" value={x.subject} onChange={(e) => setOne(i, 'subject', e.target.value)} max={200} placeholder={`Re: ${subject || 'first subject'}`} hint="Leave empty to reply in the same thread" />
            </div>
            <TextArea className="mt-4" label="Message" rows={5} value={x.body} onChange={(e) => setOne(i, 'body', e.target.value)} max={20000} />
          </div>
        ))}
      </fieldset>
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
  const [pstep, setPstep] = useState(0);
  const body = useRef(null);
  const tags = useLoad('/marketing/contacts?size=5').data?.tags || [];
  const templates = useLoad('/marketing/templates').data || [];
  const settings = useLoad('/marketing/campaigns?size=5').data;

  const fromServer = (r) => ({ name: r.name, subject: r.subject, body: r.body, audience: r.audience || { tags: [] }, followups: r.followups || [], sendAt: toLocalInput(r.send_at) });
  const loadIt = () => get(`/marketing/campaigns/${id}`).then((r) => { setC(r); setF(fromServer(r)); }).catch(setError);
  useEffect(() => { if (!isNew) loadIt(); else { setC(null); setF(BLANK); } }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // keep the numbers moving while it sends
  useEffect(() => { if (c?.status !== 'sending') return undefined; const t = setInterval(() => get(`/marketing/campaigns/${id}`).then(setC).catch(() => {}), 10000); return () => clearInterval(t); }, [c?.status, id]);

  // the welcome series (automation) is edited any time and has no audience or start time: new subscribers join it
  const auto = !!c?.automation;
  const editable = isNew || auto || ['draft', 'paused'].includes(c?.status);
  const aud = useDebounced(JSON.stringify(f.audience));
  useEffect(() => { post('/marketing/audience', { audience: JSON.parse(aud) }).then((r) => setCount(r.count)).catch(() => {}); }, [aud]);
  // the preview shows the first email or one of the follow-ups
  const step = pstep > f.followups.length ? 0 : pstep;
  const shown = step ? { subject: f.followups[step - 1].subject.trim() || `Re: ${f.subject}`, body: f.followups[step - 1].body } : { subject: f.subject, body: f.body };
  const pv = useDebounced(JSON.stringify([shown.subject, shown.body, f.audience]));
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
    const r = isNew ? await post('/marketing/campaigns', payload(f)) : await put(`/marketing/campaigns/${id}`, payload(f));
    setC(r); toast('Campaign saved');
    if (isNew) nav(`/admin/campaigns/${r.id}`, { replace: true });
    return r;
  });
  const test = () => run('test', async () => { const r = await post('/marketing/campaigns/test', { ...f, subject: shown.subject, body: shown.body }); toast(`Test of the ${stepName(step).toLowerCase()} sent to ${r.to}. Check that inbox (and spam).`); });
  const switchOn = async () => {
    if (!(await confirm({ title: 'Switch on the welcome series?', text: 'From now on, everyone who confirms the newsletter gets the first email straight away and the follow-ups on the days set below. People who subscribed earlier are not sent anything.', ok: 'Switch on' }))) return;
    const saved = await save();
    if (saved) await run('start', async () => { const r = await post(`/marketing/campaigns/${saved.id}/start`); setC(r); toast('Welcome series is on'); });
  };
  const start = async () => {
    const limit = c?.dailyLimit || settings?.dailyLimit || 80; const gap = c?.gapSeconds || settings?.gapSeconds || 45;
    const when = f.sendAt && new Date(f.sendAt) > new Date() ? ` Sending begins ${fmtDateTime(new Date(f.sendAt).toISOString())}.` : '';
    const fu = f.followups.length ? ` Then ${f.followups.length} follow-up${f.followups.length > 1 ? 's' : ''} to those who do not reply.` : '';
    const ok = await confirm({ title: c?.status === 'paused' ? 'Resume sending?' : `Send to ${count} contacts?`,
      text: `Each contact gets a personal copy, one email every ${gap} seconds, at most ${limit} a day, ${hours(c || settings)}. This will take ${howLong(count, limit, gap)}.${when}${fu} You can pause at any time.`, ok: c?.status === 'paused' ? 'Resume' : 'Start sending' });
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
          {editable && <Button loading={busy === 'save'} onClick={save}>{auto && c.status === 'sending' ? 'Save changes' : 'Save draft'}</Button>}
          {editable && <Button icon="mail" loading={busy === 'test'} onClick={test} disabled={!mailReady}>Send me a test</Button>}
          {auto && c.status !== 'sending' && <Button variant="primary" icon="arrow" loading={busy === 'start'} onClick={switchOn} disabled={!mailReady || !f.subject.trim() || !f.body.trim()}>Switch on</Button>}
          {!auto && editable && <Button variant="primary" icon="arrow" loading={busy === 'start'} onClick={start} disabled={!mailReady || !count || !f.subject.trim() || !f.body.trim()}>{c?.status === 'paused' ? 'Resume sending' : 'Start sending'}</Button>}
          {c?.status === 'sending' && <Button loading={busy === 'pause'} onClick={() => action('pause', 'Paused')}>Pause</Button>}
          {!auto && ['sending', 'paused'].includes(c?.status) && <Button variant="danger" onClick={stop}>Stop</Button>}
          {c && !auto && ['draft', 'done', 'cancelled'].includes(c.status) && <Button variant="ghost" icon="trash" onClick={remove}>Delete</Button>}
        </>}
      />
      {mailReady === false && <MailNotReady user={user} />}
      {c && c.status !== 'draft' && (
        <Card className="mb-6">
          <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Progress c={c} />
            <p className="text-[13px] text-[#66758a]">{c.queued} waiting · {c.skipped} skipped · {c.unsubscribed} unsubscribed · sent today {c.sentToday}/{c.dailyLimit}</p>
          </div>
          {c.reached > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#eef1f5] pt-4 text-center">
              {[['Reached', c.reached, null], ['Clicked a link', c.clicked, c.reached], ['Replied', c.replied, c.reached]].map(([k, n, of]) => (
                <div key={k}><p className="text-[22px] font-bold text-[#0f1f36]">{n || 0}{of ? <span className="ml-1 text-[13px] font-semibold text-[#66758a]">{Math.round(((n || 0) / of) * 100)}%</span> : null}</p><p className="text-[12px] text-[#66758a]">{k}</p></div>
              ))}
            </div>
          )}
          {c.status === 'sending' && c.queued > 0 && (
            <p className="mt-3 text-[13px] text-[#66758a]">
              {c.nextDue && new Date(c.nextDue) > new Date(Date.now() + 60000) ? `Next email due ${fmtDateTime(c.nextDue)}. ` : ''}
              {c.workHours && !c.inWorkHours ? `Outside working hours now; sending continues ${hours(c)}.` : `Sends ${hours(c)}.`}
            </p>
          )}
          {c.pauseReason === 'login' && <p className="mt-3 text-[13px] text-[#b0352a]">Paused because the mail server refused the sign-in. In Settings → Email sending, check the password or API key and press "Save and send me a test". When that works, come back and press Resume. No one has been skipped.</p>}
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
          <Followups list={f.followups} onChange={(followups) => setF((o) => ({ ...o, followups }))} subject={f.subject} disabled={!editable} />
          {c && c.status !== 'draft' && <Sends id={c.id} live={c.status === 'sending'} onChange={() => get(`/marketing/campaigns/${id}`).then(setC).catch(() => {})} />}
        </div>

        <div className="grid content-start gap-6">
          {auto && (
            <Card title="How the welcome series works">
              <p className="text-[13px] leading-[1.6] text-[#3b4a5e]">Sent automatically to each person who subscribes on the website and confirms by email: the first email at once, then each follow-up the set number of days later. It goes only to newsletter subscribers who asked for it, and every email has an unsubscribe link.</p>
              <p className="mt-3 text-[13px] leading-[1.6] text-[#3b4a5e]">Status: <b>{c.status === 'sending' ? 'On' : 'Off'}</b>. {c.status === 'sending' ? 'Pause it to stop new people joining; changes you save apply to emails not yet sent.' : 'Check the text, send yourself a test, then press Switch on.'}</p>
            </Card>
          )}
          {!auto && <>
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
            <p className="mt-4 rounded-lg bg-[#f4f8fd] px-3 py-2.5 text-[14px]"><b className="text-[18px] text-[#0f1f36]">{count ?? '…'}</b> recipients{count ? ` · ${howLong(count, c?.dailyLimit || settings?.dailyLimit || 80, c?.gapSeconds || settings?.gapSeconds || 45)}` : ''}</p>
          </Card>
          <Card title="When">
            <fieldset disabled={!editable}>
              <Input label="Start sending at (optional)" type="datetime-local" value={f.sendAt} onChange={set('sendAt')}
                hint="Empty = as soon as you press Start. Tuesday to Thursday mornings usually get the most replies." />
              {f.sendAt && editable && <button type="button" onClick={() => setF((o) => ({ ...o, sendAt: '' }))} className="mt-2 text-[12px] font-semibold text-accent">Clear the start time</button>}
            </fieldset>
            <p className="mt-3 text-[13px] text-[#66758a]">Emails go out {hours(c || settings)}{(c || settings)?.workHours ? ', so they arrive while people are at work' : ''}. Change this in Settings → Email sending.</p>
          </Card>
          </>}
          <SpamCheck subject={shown.subject} body={shown.body} />
          <Card title="Preview" actions={preview && <span className="truncate text-[12px] text-[#66758a]">as {preview.to}</span>}>
            {f.followups.length > 0 && <div className="mb-3"><Tabs value={String(step)} onChange={(v) => setPstep(Number(v))} items={[0, ...f.followups.map((_, i) => i + 1)].map((n) => [String(n), n ? `Follow-up ${n}` : 'First email'])} /></div>}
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
