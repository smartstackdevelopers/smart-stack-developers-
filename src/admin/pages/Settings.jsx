import { useEffect, useState } from 'react';
import { post, put } from '../api';
import { Button, Card, Input, LoadError, PageHeader, Spinner, TextArea, Toggle, useLoad, useToast } from '../ui';

function Group({ title, sub, keyName, initial, children }) {
  const toast = useToast();
  const [f, setF] = useState(initial);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(initial), [initial]);
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v && v.target ? v.target.value : v }));
  async function save() {
    setBusy(true); setErr({});
    try { const r = await put(`/settings/${keyName}`, f); setF(r[keyName]); toast(`${title} saved`); } catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card title={title} actions={<Button size="sm" variant="primary" loading={busy} onClick={save}>Save</Button>}>
      {sub && <p className="mb-4 text-[13px] text-[#66758a]">{sub}</p>}
      {children(f, set, err)}
    </Card>
  );
}

const GMAIL_STEPS = [
  'Sign in to the Gmail account that will send (for now the company Gmail).',
  'Turn on 2-Step Verification: Google Account → Security.',
  'Open Google Account → Security → App passwords (or search "App passwords"), create one named "Smart Stack admin".',
  'Copy the 16-letter password Google shows and paste it below. It is stored encrypted and never shown again.',
];

function MailSettings() {
  const toast = useToast();
  const { data, error, reload } = useLoad('/marketing/mail-settings');
  const [f, setF] = useState(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');
  useEffect(() => { if (data) setF(data); }, [data]);
  const loaded = !!f;
  useEffect(() => { if (loaded && window.location.hash === '#mail') document.getElementById('mail')?.scrollIntoView({ behavior: 'smooth' }); }, [loaded]);
  if (error) return <Card title="Email sending" className="xl:col-span-2"><LoadError error={error} retry={reload} /></Card>;
  if (!f) return null;
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  const num = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value === '' ? '' : Number(e.target.value) }));
  const flag = (k) => (v) => setF((o) => ({ ...o, [k]: !!v }));
  async function save(extra = {}) {
    setBusy('save'); setErr({});
    try { const r = await put('/marketing/mail-settings', { ...f, password: pw, ...extra }); setF(r); setPw(''); toast('Email settings saved'); return true; }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); return false; } finally { setBusy(''); }
  }
  async function test() {
    if (!(await save())) return;
    setBusy('test');
    try { const r = await post('/marketing/mail-settings/test'); toast(`Test email sent to ${r.to}`); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  }
  const gmail = /gmail\.com$/i.test(f.host);
  return (
    <section id="mail" className="scroll-mt-20 xl:col-span-2">
      <Card title="Email sending (campaigns and alerts)" actions={<span className={`text-[12px] font-semibold ${f.hasPassword ? 'text-[#1b7a43]' : 'text-[#b26b00]'}`}>{f.hasPassword ? `Ready · ${f.sentToday} sent today` : 'Not set up'}</span>}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Sign-in (email, or resend for Resend)" value={f.user} onChange={set('user')} error={err.user} placeholder="info@your-domain.com" autoComplete="off" />
            <Input label={f.hasPassword ? 'Password / App password / API key (saved; type to replace)' : 'Password / App password / API key'} type="password" value={pw} onChange={(e) => setPw(e.target.value)} error={err.password} placeholder={f.hasPassword ? '••••••••••••••••' : '16 letters from Google'} autoComplete="new-password" />
            <Input label="Sender name" value={f.fromName} onChange={set('fromName')} error={err.fromName} />
            <Input label="Replies go to (optional)" type="email" value={f.replyTo} onChange={set('replyTo')} error={err.replyTo} hint="Empty = the sending address" />
            <Input label="Emails per day (max)" type="number" value={f.dailyLimit} onChange={num('dailyLimit')} error={err.dailyLimit} hint={gmail ? 'Gmail allows about 500. Stay under 100 for a new account.' : 'Check your provider\'s limit'} />
            <Input label="Seconds between emails" type="number" value={f.gapSeconds} onChange={num('gapSeconds')} error={err.gapSeconds} hint="30–60 looks like a person sending" />
            <TextArea className="sm:col-span-2" label="Footer (company name and address, required by law)" rows={2} value={f.footer} onChange={set('footer')} error={err.footer} />
            <TextArea className="sm:col-span-2" label="Signature (added under every campaign email)" rows={4} max={1000} value={f.signature} onChange={set('signature')} error={err.signature}
              placeholder={'Your name\nBusiness Development, Smart Stack Developers\nsmartstack-developers.vercel.app'} hint="Placeholders like {{first_name}} work here too. Leave empty if your messages already end with your name." />
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
              <Toggle label="Show the logo" hint="Small logo and company name above the message" checked={!!f.showLogo} onChange={flag('showLogo')} />
              <Toggle label="Count link clicks" hint="Links pass through our site so you can see who clicked. Opens are never tracked." checked={f.trackClicks !== false} onChange={flag('trackClicks')} />
              <Toggle label="Only send in UK working hours" hint="Monday to Friday, between the hours below (London time)" checked={f.workHours !== false} onChange={flag('workHours')} />
              {f.workHours !== false && (
                <div className="grid grid-cols-2 gap-3">
                  <Input label="From (hour)" type="number" min={0} value={f.workStart} onChange={num('workStart')} error={err.workStart} hint="9 = 09:00" />
                  <Input label="Until (hour)" type="number" min={1} value={f.workEnd} onChange={num('workEnd')} error={err.workEnd} hint="17 = 17:00" />
                </div>
              )}
            </div>
            <details open={!gmail || !!err.fromEmail || !!err.host} className="sm:col-span-2 text-[13px] text-[#3b4a5e]">
              <summary className="cursor-pointer font-semibold">Mail server (change when moving to the company domain)</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <Input label="SMTP server" value={f.host} onChange={set('host')} error={err.host} />
                <Input label="Port" type="number" value={f.port} onChange={num('port')} error={err.port} />
                <Input label="From address (needed for Resend)" type="email" value={f.fromEmail} onChange={set('fromEmail')} error={err.fromEmail} />
              </div>
              <p className="mt-2 text-[12px] text-[#7a8798]">Gmail: smtp.gmail.com, port 465. Resend (after the domain is verified in Resend): smtp.resend.com, port 465, sign-in "resend", password = a Resend API key, From address = info@your-domain. Namecheap Private Email: mail.privateemail.com, port 465, sign-in = the full mailbox address.</p>
            </details>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button variant="primary" loading={busy === 'save'} onClick={() => save()}>Save</Button>
              <Button icon="mail" loading={busy === 'test'} onClick={test} disabled={!f.hasPassword && !pw}>Save and send me a test</Button>
              {f.hasPassword && <Button variant="ghost" onClick={() => save({ clearPassword: true, password: '' })}>Remove saved password</Button>}
            </div>
          </div>
          {gmail ? (
            <div className="rounded-lg bg-[#f4f8fd] p-4 text-[13px] leading-[1.6] text-[#3b4a5e]">
              <p className="mb-2 font-semibold text-[#0f1f36]">Using Gmail (until the domain is ready)</p>
              <ol className="list-decimal space-y-1.5 pl-4">{GMAIL_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
              <p className="mt-3 text-[12px] text-[#66758a]">Bulk mail from a free Gmail can be limited by Google. Keep the daily number low, write to people with a real reason, and move to the company domain for larger campaigns.</p>
            </div>
          ) : (
            <div className="rounded-lg bg-[#f4f8fd] p-4 text-[13px] leading-[1.6] text-[#3b4a5e]">
              <p className="mb-2 font-semibold text-[#0f1f36]">Good sending habits</p>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>The domain must be verified with your mail service (Resend: resend.com/domains) before anything can be sent.</li>
                <li>Start small: 10 to 20 a day for the first weeks, then raise it slowly.</li>
                <li>Resend's free plan allows 100 a day and 3,000 a month.</li>
                <li>Write to businesses you have a real reason to contact, and remove anyone who asks.</li>
              </ul>
            </div>
          )}
        </div>
      </Card>
    </section>
  );
}

export default function Settings() {
  const { data, error, loading, reload } = useLoad('/settings');
  if (loading && !data) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Settings" sub="Company details and careers options used by the website." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Group title="Careers" keyName="careers" initial={data.careers} sub="Controls the application form on the Careers pages.">
          {(f, set, e) => (
            <div className="grid gap-4">
              <Toggle label="Taking applications" hint="Switch off to pause every application form" checked={f.open} onChange={set('open')} />
              <TextArea label="Careers intro" rows={3} value={f.intro} onChange={set('intro')} error={e.intro} max={400} />
              <Input label="Notify this email about new applications" type="email" value={f.notifyEmail} onChange={set('notifyEmail')} error={e.notifyEmail} hint="Gets an email for each new application once Email sending below is set up. Applications always appear on the Applications page too." />
            </div>
          )}
        </Group>
        <Group title="Company details" keyName="company" initial={data.company}>
          {(f, set, e) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Company name" value={f.name} onChange={set('name')} error={e.name} />
              <Input label="Email" type="email" value={f.email} onChange={set('email')} error={e.email} />
              <Input label="Phone" value={f.phone} onChange={set('phone')} error={e.phone} />
              <Input label="Address" value={f.address} onChange={set('address')} error={e.address} />
              <Input label="WhatsApp link" value={f.whatsapp} onChange={set('whatsapp')} error={e.whatsapp} placeholder="https://wa.me/…" />
              <Input label="LinkedIn" value={f.linkedin} onChange={set('linkedin')} error={e.linkedin} placeholder="https://linkedin.com/company/…" />
              <Input label="Instagram" value={f.instagram} onChange={set('instagram')} error={e.instagram} placeholder="https://instagram.com/…" />
              <Input label="Facebook" value={f.facebook} onChange={set('facebook')} error={e.facebook} placeholder="https://facebook.com/…" />
            </div>
          )}
        </Group>
        <MailSettings />
        <Card title="AI assistant" className="xl:col-span-2">
          <p className="text-[14px] leading-[1.6] text-[#3b4a5e]">Not switched on yet. Once an AI key is added on the server (by you, never in this page), this area can draft job posts and articles, summarise enquiries, and help shortlist CVs. Nothing is sent to an AI service until then.</p>
        </Card>
      </div>
    </>
  );
}
