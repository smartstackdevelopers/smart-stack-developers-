/* Hiring tools inside an application (interviews, emails, offer letter) and the interviews page. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { del, post, put } from '../api';
import { Badge, Button, Card, Empty, Input, LoadError, PageHeader, Select, Tabs, TextArea, useConfirm, useLoad, useToast } from '../ui';
import { copy } from './Billing';

const ukTime = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
// value for <input type="datetime-local"> in the browser's own time
const localInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const KIND = [['video', 'Video call'], ['phone', 'Phone'], ['onsite', 'In person']];
const IV_STATUS = [['scheduled', 'Scheduled'], ['done', 'Done'], ['cancelled', 'Cancelled'], ['no_show', 'No-show']];

/* emails the team edits before sending; {first} and {role} are filled in */
const TEMPLATES = {
  received: ['Thanks for applying: {role}', 'Hello {first},\n\nThank you for applying for the {role} role at Smart Stack Developers. We have your application and will review it carefully. We aim to reply within 10 working days.\n\nKind regards,\nSmart Stack Developers'],
  invite: ['Interview invitation: {role}', 'Hello {first},\n\nThank you for your application for {role}. We would like to invite you to an interview on {when} (UK time).\n\n{where}\n\nPlease reply to confirm, or suggest another time if this does not suit you.\n\nKind regards,\nSmart Stack Developers'],
  reject: ['Your application: {role}', 'Hello {first},\n\nThank you for your interest in the {role} role and for the time you put into your application. After careful thought we have decided not to move forward this time.\n\nWe will keep your details for 12 months in case a suitable role opens, unless you ask us not to.\n\nWe wish you every success.\n\nKind regards,\nSmart Stack Developers'],
};

function EmailBox({ a, interview, onApp, onClose }) {
  const toast = useToast();
  const [tpl, setTpl] = useState(interview ? 'invite' : 'received');
  const fill = (s) => s.replaceAll('{first}', a.name.split(/\s+/)[0]).replaceAll('{role}', a.job_title)
    .replaceAll('{when}', interview ? ukTime(interview.starts_at) : '[date and time]')
    .replaceAll('{where}', interview ? (interview.kind === 'onsite' ? `Where: ${interview.location || '[address]'}` : interview.kind === 'phone' ? `We will call you on ${a.phone || '[your number]'}.` : `Join here: ${interview.location || '[meeting link]'}`) : '[meeting link or address]');
  const [subject, setSubject] = useState(fill(TEMPLATES[tpl][0]));
  const [text, setText] = useState(fill(TEMPLATES[tpl][1]));
  const [busy, setBusy] = useState(false);
  const pick = (k) => { setTpl(k); setSubject(fill(TEMPLATES[k][0])); setText(fill(TEMPLATES[k][1])); };
  const send = async () => {
    setBusy(true);
    try { const r = await post(`/hiring/applications/${a.id}/email`, { subject, text }); onApp(r); toast(`Emailed ${a.name}`); onClose(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-3 rounded-xl border border-[#d5dce6] p-4">
      <Select label="Start from" value={tpl} onChange={(e) => pick(e.target.value)} options={[['received', 'Application received'], ['invite', 'Interview invitation'], ['reject', 'Not moving forward']]} />
      <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} max={200} />
      <TextArea label="Message" rows={9} value={text} onChange={(e) => setText(e.target.value)} max={8000} hint="Check the text and fill anything in [brackets]. A copy is saved in the notes." />
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon="mail" loading={busy} disabled={/\[[^\]]+\]/.test(text)} onClick={send}>Send to {a.email}</Button>
        <Button icon="copy" onClick={() => copy(`${subject}\n\n${text}`, toast)}>Copy</Button>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}

const BLANK_OFFER = (a) => ({ role: a.job_title === 'General application' ? '' : a.job_title, salary: '', start_date: '', employment_type: 'Full-time', location: '', hours: '', probation: '', benefits: '', extra: 'This offer is subject to proof of your right to work and satisfactory references.', respond_by: '' });

function OfferForm({ a, offer, onDone, onCancel }) {
  const toast = useToast();
  const [f, setF] = useState(offer ? { ...offer, start_date: offer.start_date?.slice(0, 10) || '', respond_by: offer.respond_by?.slice(0, 10) || '' } : BLANK_OFFER(a));
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true); setErr({});
    const body = { ...f, start_date: f.start_date || null, respond_by: f.respond_by || null };
    try { const r = offer ? await put(`/hiring/offers/${offer.id}`, body) : await post(`/hiring/applications/${a.id}/offers`, body); toast('Offer saved as a draft'); onDone(r); }
    catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-3 rounded-xl border border-[#d5dce6] p-4 sm:grid-cols-2">
      <Input label="Role" value={f.role} onChange={set('role')} error={err.role} max={120} />
      <Input label="Type" value={f.employment_type} onChange={set('employment_type')} placeholder="Full-time, Part-time, Contract" />
      <Input label="Salary" value={f.salary} onChange={set('salary')} placeholder="e.g. £45,000 a year" />
      <Input label="Start date" type="date" value={f.start_date} onChange={set('start_date')} />
      <Input label="Hours" value={f.hours} onChange={set('hours')} placeholder="e.g. 37.5 hours a week, flexible" />
      <Input label="Location" value={f.location} onChange={set('location')} placeholder="e.g. Remote (UK), London office" />
      <Input label="Probation" value={f.probation} onChange={set('probation')} placeholder="e.g. 3 months" />
      <Input label="Answer by" type="date" value={f.respond_by} onChange={set('respond_by')} />
      <TextArea className="sm:col-span-2" label="Benefits" rows={2} value={f.benefits} onChange={set('benefits')} max={2000} placeholder="Holidays, pension, equipment…" />
      <TextArea className="sm:col-span-2" label="Other terms" rows={3} value={f.extra} onChange={set('extra')} max={4000} />
      <div className="flex gap-2 sm:col-span-2"><Button variant="primary" loading={busy} onClick={save}>Save draft</Button><Button onClick={onCancel}>Cancel</Button></div>
    </div>
  );
}

export function HiringPanel({ a, onApp }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, reload } = useLoad(`/hiring/applications/${a.id}/hiring`);
  const [iv, setIv] = useState(null); // interview being added or edited
  const [mail, setMail] = useState(null); // { interview }
  const [offer, setOffer] = useState(null); // 'new' | offer
  const [busy, setBusy] = useState('');
  useEffect(() => { setIv(null); setMail(null); setOffer(null); }, [a.id]);
  const saveIv = async () => {
    setBusy('iv');
    const body = { ...iv, starts_at: iv.starts_at ? new Date(iv.starts_at).toISOString() : '' };
    try {
      const r = iv.id ? await put(`/hiring/interviews/${iv.id}`, body) : await post(`/hiring/applications/${a.id}/interviews`, body);
      setIv(null); reload(); toast(iv.id ? 'Interview saved' : 'Interview scheduled');
      if (!iv.id) setMail({ interview: r });
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const removeIv = async (i) => {
    if (!(await confirm({ title: 'Delete this interview?', ok: 'Delete', danger: true }))) return;
    await del(`/hiring/interviews/${i.id}`).then(reload, (e) => toast(e.message, 'error'));
  };
  const sendOffer = (o, email) => async () => {
    setBusy(`o${o.id}`);
    try { await post(`/hiring/offers/${o.id}/send`, { email }); reload(); toast(email ? 'Offer emailed' : 'Marked as sent'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  if (!data) return null;
  return (
    <div className="grid gap-5 border-t border-[#eef1f5] pt-5">
      <section className="grid gap-3">
        <div className="flex items-center justify-between"><h3 className="text-[14px] font-semibold">Interviews</h3>{!iv && <Button size="sm" icon="plus" onClick={() => setIv({ starts_at: '', minutes: 45, kind: 'video', location: '', interviewers: '', status: 'scheduled', feedback: '' })}>Schedule</Button>}</div>
        {iv && (
          <div className="grid gap-3 rounded-xl border border-[#d5dce6] p-4 sm:grid-cols-2">
            <Input label="Date and time (your time)" type="datetime-local" value={iv.starts_at} onChange={(e) => setIv({ ...iv, starts_at: e.target.value })} />
            <Select label="Length" value={iv.minutes} onChange={(e) => setIv({ ...iv, minutes: Number(e.target.value) })} options={[[30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1.5 hours'], [120, '2 hours']]} />
            <Select label="Type" value={iv.kind} onChange={(e) => setIv({ ...iv, kind: e.target.value })} options={KIND} />
            <Input label={iv.kind === 'onsite' ? 'Address' : 'Meeting link'} value={iv.location} onChange={(e) => setIv({ ...iv, location: e.target.value })} max={300} />
            <Input className="sm:col-span-2" label="Interviewers" value={iv.interviewers} onChange={(e) => setIv({ ...iv, interviewers: e.target.value })} max={300} />
            {iv.id && <>
              <Select label="Status" value={iv.status} onChange={(e) => setIv({ ...iv, status: e.target.value })} options={IV_STATUS} />
              <TextArea className="sm:col-span-2" label="Feedback (team only)" rows={4} value={iv.feedback} onChange={(e) => setIv({ ...iv, feedback: e.target.value })} max={6000} />
            </>}
            <div className="flex gap-2 sm:col-span-2"><Button variant="primary" size="sm" loading={busy === 'iv'} disabled={!iv.starts_at} onClick={saveIv}>Save</Button><Button size="sm" onClick={() => setIv(null)}>Cancel</Button></div>
          </div>
        )}
        {data.interviews.map((i) => (
          <div key={i.id} className="rounded-lg bg-[#f6f8fb] p-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-2"><b className="text-[14px]">{ukTime(i.starts_at)}</b><span className="text-[#66758a]">{KIND.find(([k]) => k === i.kind)[1]} · {i.minutes} min</span><Badge status={i.status}>{IV_STATUS.find(([k]) => k === i.status)[1]}</Badge></div>
            {i.interviewers && <p className="mt-1 text-[#66758a]">With {i.interviewers}</p>}
            {i.feedback && <p className="mt-1 whitespace-pre-line text-[#3b4a5e]">{i.feedback}</p>}
            <div className="mt-2 flex gap-1.5"><Button size="sm" variant="ghost" icon="edit" onClick={() => setIv({ ...i, starts_at: localInput(i.starts_at) })}>Edit / feedback</Button><Button size="sm" variant="ghost" icon="mail" onClick={() => setMail({ interview: i })}>Invite email</Button><Button size="sm" variant="ghost" onClick={() => removeIv(i)}>Delete</Button></div>
          </div>
        ))}
        {!data.interviews.length && !iv && <p className="text-[13px] text-[#98a4b3]">None yet.</p>}
      </section>
      <section className="grid gap-3">
        <div className="flex items-center justify-between"><h3 className="text-[14px] font-semibold">Email the candidate</h3>{!mail && <Button size="sm" icon="mail" onClick={() => setMail({})}>Write email</Button>}</div>
        {mail && <EmailBox a={a} interview={mail.interview} onApp={onApp} onClose={() => setMail(null)} />}
      </section>
      <section className="grid gap-3">
        <div className="flex items-center justify-between"><h3 className="text-[14px] font-semibold">Offer letter</h3>{!offer && <Button size="sm" icon="plus" onClick={() => setOffer('new')}>New offer</Button>}</div>
        {offer && <OfferForm a={a} offer={offer === 'new' ? null : offer} onDone={() => { setOffer(null); reload(); }} onCancel={() => setOffer(null)} />}
        {data.offers.map((o) => (
          <div key={o.id} className="rounded-lg bg-[#f6f8fb] p-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-2"><b className="text-[14px]">{o.role}</b>{o.salary && <span className="text-[#66758a]">{o.salary}</span>}<Badge status={o.status} />{o.answered_name && <span className="text-[#66758a]">by {o.answered_name}</span>}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <a href={o.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-[#d5dce6] bg-white px-3 text-[13px] font-semibold hover:bg-[#f3f6fa]">Open / PDF</a>
              <Button size="sm" icon="copy" onClick={() => copy(o.url, toast)}>Copy link</Button>
              {o.status === 'draft' && <><Button size="sm" variant="ghost" icon="edit" onClick={() => setOffer(o)}>Edit</Button><Button size="sm" variant="primary" icon="mail" loading={busy === `o${o.id}`} onClick={sendOffer(o, true)}>Email offer</Button><Button size="sm" onClick={sendOffer(o, false)}>Mark as sent</Button><Button size="sm" variant="ghost" onClick={() => del(`/hiring/offers/${o.id}`).then(reload)}>Delete</Button></>}
              {o.status === 'sent' && <Button size="sm" icon="mail" loading={busy === `o${o.id}`} onClick={sendOffer(o, true)}>Email again</Button>}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function Interviews() {
  const [when, setWhen] = useState('upcoming');
  const { data, error, loading, reload } = useLoad(`/hiring/interviews?when=${when}`);
  return (
    <>
      <PageHeader title="Interviews" sub="Every interview across all applications. Schedule them from an application." />
      <div className="mb-4"><Tabs value={when} onChange={setWhen} items={[['upcoming', 'Upcoming'], ['past', 'Past']]} /></div>
      {error ? <LoadError error={error} retry={reload} /> : (
        <Card pad={false}>
          {!loading && !data?.length ? <Empty icon="clock" title="No interviews">Open an application and press Schedule.</Empty> : (
            <ul className="divide-y divide-[#eef1f5]">
              {(data || []).map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[14px]">
                  <span className="w-44 font-semibold">{ukTime(i.starts_at)}</span>
                  <Link to={`/admin/applications?open=${i.application_id}`} className="min-w-0 flex-1 truncate hover:text-accent"><b>{i.name}</b> <span className="text-[#66758a]">· {i.job_title}</span></Link>
                  <span className="text-[13px] text-[#66758a]">{KIND.find(([k]) => k === i.kind)[1]}{i.interviewers && ` · ${i.interviewers}`}</span>
                  <Badge status={i.status}>{IV_STATUS.find(([k]) => k === i.status)[1]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
