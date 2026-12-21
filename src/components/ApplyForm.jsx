import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { API } from '../data/live';
import { CO } from '../data/content';

const field = 'w-full rounded-md border-[0.67px] border-white/25 bg-white/[0.06] px-4 py-3 text-[16px] text-white placeholder:text-white/45 outline-none transition-colors focus:border-hl aria-[invalid=true]:border-[#ff8a8a]';
const label = 'mb-1.5 block font-body text-[14px] font-semibold text-white/85';

/* Job application (CV upload). Sent straight to the admin API, where HR sees it under Applications. */
export default function ApplyForm({ job, jobTitle }) {
  const [status, setStatus] = useState('idle');
  const [problem, setProblem] = useState('');
  const [bad, setBad] = useState({});
  const [fileName, setFileName] = useState('');
  const opened = useRef(0);
  useEffect(() => { opened.current = Date.now(); }, []);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const errs = {};
    if (String(fd.get('name') || '').trim().length < 2) errs.name = true;
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(fd.get('email') || ''))) errs.email = true;
    const cv = fd.get('cv');
    if (cv && cv.size > 4 * 1024 * 1024) errs.cv = 'Your CV must be under 4 MB';
    if ((!cv || !cv.size) && !String(fd.get('cover_letter') || '').trim()) errs.cv = 'Attach your CV or write a short note about you';
    for (const k of ['linkedin', 'portfolio']) { const v = String(fd.get(k) || '').trim(); if (v && !/^https?:\/\//i.test(v)) errs[k] = true; }
    setBad(errs);
    if (Object.keys(errs).length) { setProblem(typeof errs.cv === 'string' ? errs.cv : 'Please check the highlighted fields.'); setStatus('error'); return; }
    if (cv && !cv.size) fd.delete('cv');
    fd.set('t', String(Date.now() - opened.current));
    if (job) fd.set('job', job);
    setStatus('sending');
    try {
      const r = await fetch(`${API}/public/applications`, { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setBad(j.fields || {}); throw new Error(j.error || 'Could not send your application'); }
      setStatus('sent');
      form.reset();
    } catch (err) {
      setProblem(err.message);
      setStatus('error');
    }
  }

  if (status === 'sent') {
    return (
      <div className="border-[0.67px] border-white/15 bg-white/5 p-8" role="status">
        <Icon name="check" className="h-10 w-10 text-hl" strokeWidth={1.8} />
        <h3 className="mt-4 text-[26px] font-semibold leading-[32px]">Application received</h3>
        <p className="mt-3 text-[18px] leading-7 text-white/80">Thank you. A person reads every application, and we reply within five business days.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 border-[0.67px] border-white/15 bg-white/5 p-6 sm:p-8">
      <h3 className="text-[24px] font-semibold leading-[30px]">{jobTitle ? `Apply: ${jobTitle}` : 'Send your application'}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="ap-name" className={label}>Full name *</label><input id="ap-name" name="name" autoComplete="name" maxLength={100} aria-invalid={!!bad.name} className={field} /></div>
        <div><label htmlFor="ap-email" className={label}>Email *</label><input id="ap-email" name="email" type="email" autoComplete="email" maxLength={254} aria-invalid={!!bad.email} className={field} /></div>
        <div><label htmlFor="ap-phone" className={label}>Phone</label><input id="ap-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className={field} /></div>
        <div><label htmlFor="ap-loc" className={label}>Where are you based?</label><input id="ap-loc" name="location" maxLength={100} placeholder="City, country" className={field} /></div>
        <div><label htmlFor="ap-li" className={label}>LinkedIn</label><input id="ap-li" name="linkedin" type="url" maxLength={500} placeholder="https://linkedin.com/in/..." aria-invalid={!!bad.linkedin} className={field} /></div>
        <div><label htmlFor="ap-pf" className={label}>Portfolio or GitHub</label><input id="ap-pf" name="portfolio" type="url" maxLength={500} placeholder="https://" aria-invalid={!!bad.portfolio} className={field} /></div>
      </div>
      <div>
        <span className={label}>CV (PDF or Word, up to 4 MB)</span>
        <label htmlFor="ap-cv" className={`flex cursor-pointer items-center gap-3 rounded-md border-[0.67px] border-dashed px-4 py-4 transition-colors hover:border-hl ${bad.cv ? 'border-[#ff8a8a]' : 'border-white/30'}`}>
          <Icon name="file" className="h-6 w-6 shrink-0 text-hl" />
          <span className="min-w-0 truncate text-[15px] text-white/85">{fileName || 'Choose a file'}</span>
        </label>
        <input id="ap-cv" name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name || '')} />
      </div>
      <div><label htmlFor="ap-note" className={label}>A short note about you</label><textarea id="ap-note" name="cover_letter" rows={4} maxLength={6000} placeholder="Recent projects, your role, and the work you want next" className={field} /></div>
      {/* hidden from people; bots fill it in */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden"><label htmlFor="ap-website">Website</label><input id="ap-website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {status === 'error' && (
        <p role="alert" className="rounded-md bg-[#ff8a8a]/15 px-4 py-3 text-[15px] text-white">{problem} If it keeps failing, email your CV to <a href={`mailto:${CO.email}`} className="underline">{CO.email}</a>.</p>
      )}
      <button type="submit" disabled={status === 'sending'} className="mt-1 inline-flex w-fit items-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-[16px] font-semibold text-white transition-colors hover:bg-[#0969c3] disabled:opacity-70">
        {status === 'sending' ? 'Sending…' : 'Send application'} <Icon name="arrow" className="h-4 w-4" strokeWidth={2} />
      </button>
      <p className="font-body text-[13px] text-white/55">We only use these details to assess your application, and delete them on request.</p>
    </form>
  );
}
