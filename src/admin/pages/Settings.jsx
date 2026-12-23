import { useEffect, useState } from 'react';
import { get, post, put } from '../api';
import { LEGAL_DEFAULTS, LEGAL_PAGES } from '../../data/legal';
import { Button, Card, Input, LoadError, PageHeader, Select, Spinner, Tabs, TextArea, Toggle, useLoad, useToast } from '../ui';

const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['7', 'Sun']];
const HOURS = Array.from({ length: 25 }, (_, h) => [h, `${String(h).padStart(2, '0')}:00`]);

function Group({ title, sub, keyName, initial, children, className = '' }) {
  const toast = useToast();
  const [f, setF] = useState(initial);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setF(initial), [initial]);
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v && v.target ? v.target.value : v }));
  if (!f) return null;
  async function save() {
    setBusy(true); setErr({});
    try { const r = await put(`/settings/${keyName}`, f); setF(r[keyName]); toast(`${title} saved`); } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card title={title} className={className} actions={<Button size="sm" variant="primary" loading={busy} onClick={save}>Save</Button>}>
      {sub && <p className="mb-4 text-[13px] text-[#66758a]">{sub}</p>}
      {children(f, set, err)}
    </Card>
  );
}

// see today's digest, or send it now (to check it arrives)
function DigestTools() {
  const toast = useToast();
  const [text, setText] = useState(null);
  const [busy, setBusy] = useState('');
  const preview = async () => {
    setBusy('preview');
    try { const r = await get('/digest/preview'); setText(r.text || 'Nothing to report today, so no digest would be sent.'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  const send = async () => {
    setBusy('send');
    try { const r = await post('/digest/send'); toast(r.sent ? 'Digest sent' : r.empty ? 'Nothing to report today, so nothing was sent' : 'Not sent: check Email settings', r.sent || r.empty ? undefined : 'error'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2"><Button size="sm" loading={busy === 'preview'} onClick={preview}>See today's digest</Button><Button size="sm" loading={busy === 'send'} onClick={send}>Send it now</Button></div>
      {text && <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-[#f6f8fb] p-3 font-sans text-[12px] whitespace-pre-wrap text-[#3b4a5e]">{text}</pre>}
    </div>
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

/* Privacy, Cookie and Security pages: empty = the website's built-in text */
function LegalSettings({ initial }) {
  const [tab, setTab] = useState('privacy');
  return (
    <Group title="Privacy, Cookie and Security pages" keyName="legal" initial={initial} className="xl:col-span-2"
      sub="The website shows a built-in text for each page. To change one, load it here, edit and save. Have a legal adviser review any change; clearing a box goes back to the built-in text.">
      {(f, set, e) => (
        <div className="grid gap-4">
          <Tabs value={tab} onChange={setTab} items={Object.entries(LEGAL_PAGES).map(([k, p]) => [k, `${p.title}${f[k] ? ' · edited' : ''}`])} />
          <TextArea label={`${LEGAL_PAGES[tab].title} text`} rows={16} value={f[tab]} onChange={set(tab)} error={e[tab]} max={40000}
            placeholder="Empty: the website shows its built-in text." hint="Use ## for headings, - for bullet points and [text](https://link) for links." />
          <div className="flex flex-wrap items-end gap-3">
            <Button size="sm" icon="copy" onClick={() => set(tab)(LEGAL_DEFAULTS[tab])}>Load the built-in text to edit</Button>
            {f[tab] && <Button size="sm" variant="ghost" onClick={() => set(tab)('')}>Use the built-in text again</Button>}
            <a href={LEGAL_PAGES[tab].path} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-accent">View page ↗</a>
            <Input className="ml-auto w-48" label="Last updated" type="date" value={f.updated} onChange={set('updated')} error={e.updated} />
          </div>
        </div>
      )}
    </Group>
  );
}

export default function Settings() {
  const { data, error, loading, reload } = useLoad('/settings');
  if (loading && !data) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Settings" sub="Company details, careers, email, billing, bookings and policy pages." />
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
        <Group title="Quotes and invoices" keyName="billing" initial={data.billing} sub="Printed on every quotation and invoice. Type your own bank details here; they are only shown on invoices you send.">
          {(f, set, e) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Toggle label="VAT registered" hint="Adds VAT to new quotes and invoices and shows your VAT number" checked={f.vatRegistered} onChange={set('vatRegistered')} /></div>
              {f.vatRegistered && <>
                <Input label="VAT number" value={f.vatNumber} onChange={set('vatNumber')} error={e.vatNumber} placeholder="GB123456789" />
                <Input label="VAT rate (%)" type="number" min={0} value={f.vatRate} onChange={(x) => set('vatRate')(x.target.value === '' ? '' : Number(x.target.value))} error={e.vatRate} />
              </>}
              <Input label="Invoices due after (days)" type="number" min={0} value={f.paymentDays} onChange={(x) => set('paymentDays')(Number(x.target.value))} error={e.paymentDays} />
              <Input label="Quotes valid for (days)" type="number" min={1} value={f.quoteDays} onChange={(x) => set('quoteDays')(Number(x.target.value))} error={e.quoteDays} />
              <TextArea className="sm:col-span-2" label="How to pay (bank details)" rows={4} value={f.bank} onChange={set('bank')} error={e.bank} max={600}
                placeholder={'Account name: …\nSort code: …\nAccount number: …'} hint="You type these yourself. Shown on invoices only." />
              <TextArea className="sm:col-span-2" label="Terms" rows={4} value={f.terms} onChange={set('terms')} error={e.terms} max={2000} hint="Printed at the bottom of quotes and invoices, e.g. deposit, payment stages, late payment." />
            </div>
          )}
        </Group>
        <Group title="Strategy call bookings" keyName="booking" initial={data.booking} sub="Times people can book on the website's Book a call page. All times are UK time.">
          {(f, set, e) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Toggle label="Taking bookings" hint="Switch off to hide all times (the page then points to the contact form)" checked={f.open} onChange={set('open')} /></div>
              <div className="sm:col-span-2"><Toggle label="Email a reminder an hour before" hint="Sent automatically to the visitor. People who ask for a WhatsApp reminder get a button for it in Bookings." checked={f.remindEmail} onChange={set('remindEmail')} /></div>
              <fieldset className="sm:col-span-2">
                <legend className="mb-1.5 text-[13px] font-semibold text-[#1d2b3f]">Days</legend>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map(([v, l]) => {
                    const on = f.weekdays.includes(v);
                    return <button key={v} type="button" aria-pressed={on} onClick={() => set('weekdays')(on ? f.weekdays.filter((x) => x !== v) : [...f.weekdays, v].sort())}
                      className={`h-9 rounded-lg border px-3 text-[13px] font-semibold ${on ? 'border-accent bg-accent text-white' : 'border-[#d5dce6] bg-white text-[#3b4a5e]'}`}>{l}</button>;
                  })}
                </div>
                {e.weekdays && <p className="mt-1 text-[12px] text-[#c0392b]">{e.weekdays}</p>}
              </fieldset>
              <Select label="From" value={f.start} onChange={(x) => set('start')(Number(x.target.value))} options={HOURS.slice(0, 24)} error={e.start} />
              <Select label="Until" value={f.end} onChange={(x) => set('end')(Number(x.target.value))} options={HOURS.slice(1)} error={e.end} />
              <Select label="Call length" value={f.minutes} onChange={(x) => set('minutes')(Number(x.target.value))} options={[[15, '15 minutes'], [20, '20 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour']]} />
              <Select label="Earliest booking" value={f.noticeHours} onChange={(x) => set('noticeHours')(Number(x.target.value))} options={[[2, '2 hours ahead'], [4, '4 hours ahead'], [12, '12 hours ahead'], [24, '1 day ahead'], [48, '2 days ahead']]} />
              <Select label="Furthest ahead" value={f.aheadDays} onChange={(x) => set('aheadDays')(Number(x.target.value))} options={[[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [30, '30 days'], [60, '60 days']]} />
              <Input label="Meeting link" value={f.meetingLink} onChange={set('meetingLink')} error={e.meetingLink} placeholder="https://meet.google.com/… or Teams/Zoom link" hint="Sent in the confirmation. Leave empty to send links by hand." />
              <TextArea className="sm:col-span-2" label="Closed days" rows={4} value={(f.closed || []).join('\n')} error={e.closed}
                onChange={(x) => set('closed')(x.target.value.split(/\r?\n/))} hint="One date per line (2027-12-24). UK bank holidays to the end of 2027 are already listed; add holidays and days off." />
              <Input className="sm:col-span-2" label="Tell this email about new bookings" type="email" value={f.notifyEmail} onChange={set('notifyEmail')} error={e.notifyEmail} hint="Empty = the company email. Each booking also appears in Bookings and the sales pipeline." />
            </div>
          )}
        </Group>
        <Group title="Cost calculator prices" keyName="calculator" initial={data.calculator} className="xl:col-span-2"
          sub="The website's cost calculator uses these numbers (pounds, excluding VAT). Check them before sharing the calculator: visitors see the range straight away.">
          {(f, set, e) => {
            const num = (k, label, hint) => <Input key={k} label={label} type="number" min={0} value={f[k]} onChange={(x) => set(k)(x.target.value === '' ? '' : Number(x.target.value))} error={e[k]} hint={hint} />;
            return (
              <div className="grid gap-5">
                <Toggle label="Calculator on" hint="Off = the page asks people to use the contact form" checked={f.open} onChange={set('open')} />
                <div><p className="mb-2 text-[13px] font-bold text-[#1d2b3f]">Starting price of a small project (£)</p>
                  <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">{[['website', 'Business website'], ['shop', 'Online shop'], ['webapp', 'Web app / software'], ['mobile', 'Mobile app'], ['ai', 'AI automation']].map(([k, l]) => num(k, l))}</div></div>
                <div><p className="mb-2 text-[13px] font-bold text-[#1d2b3f]">Extras, added to the price (£)</p>
                  <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">{[['accounts', 'User accounts'], ['payments', 'Online payments'], ['admin', 'Admin dashboard'], ['integrations', 'Connections to other systems'], ['languages', 'More languages'], ['aiFeature', 'AI features'], ['content', 'Copywriting and SEO']].map(([k, l]) => num(k, l))}</div></div>
                <div><p className="mb-2 text-[13px] font-bold text-[#1d2b3f]">Sizes and options (% of the price)</p>
                  <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {num('sizeM', 'Medium size', '170 = 1.7 × small')}{num('sizeL', 'Large size')}{num('customDesign', 'Custom design adds', '25 = +25%')}{num('rush', 'Urgent adds')}
                    {num('rangeLow', 'Range from', '85 = shows 85% of the sum…')}{num('rangeHigh', 'Range to', '…up to 130%')}{num('weekly', 'Work per week (£)', 'Sets the timeline: price ÷ this = weeks')}
                  </div></div>
              </div>
            );
          }}
        </Group>
        <Group title="Website notice and WhatsApp" keyName="site" initial={data.site} sub="A short notice at the bottom of every page, and a WhatsApp chat button. Presses are counted in Website analytics.">
          {(f, set, e) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input className="sm:col-span-2" label="Notice" value={f.announce} onChange={set('announce')} error={e.announce} max={160} placeholder="e.g. Free 30-minute AI check-up for UK firms this month" hint="Empty = no notice. Visitors can close it." />
              <Input label="Notice link" value={f.announceLink} onChange={set('announceLink')} error={e.announceLink} placeholder="/book or https://…" />
              <Input label="Show until (optional)" type="date" value={f.announceUntil || ''} onChange={(x) => set('announceUntil')(x.target.value || null)} error={e.announceUntil} hint="Hidden after this day" />
              <div className="sm:col-span-2 border-t border-[#eef1f5] pt-4"><Toggle label="WhatsApp button" hint="A green chat button at the bottom right of the website" checked={f.whatsappOn} onChange={set('whatsappOn')} /></div>
              {f.whatsappOn && <>
                <Input label="WhatsApp number" value={f.whatsappNumber} onChange={set('whatsappNumber')} error={e.whatsappNumber} placeholder="+44 7729 871236" hint="With country code. The number must have WhatsApp." />
                <Input label="First message (filled in for them)" value={f.whatsappText} onChange={set('whatsappText')} error={e.whatsappText} max={300} />
              </>}
            </div>
          )}
        </Group>
        <Group title="Google Analytics and Search Console" keyName="tracking" initial={data.tracking} sub="All free Google and Microsoft tools. Changes apply to the live site straight away, with no rebuild.">
          {(f, set, e) => (
            <div className="grid gap-4">
              <Input label="GA4 Measurement ID" value={f.ga4Id} onChange={set('ga4Id')} error={e.ga4Id} placeholder="G-XXXXXXXXXX"
                hint="analytics.google.com → Admin → Data streams → your web stream. Empty = off. With an ID, visitors are asked first and GA4 loads only for those who accept; Do Not Track is respected. The Cookie policy lists it automatically." />
              <Input label="Google Search Console file name" value={f.googleFile} onChange={set('googleFile')} error={e.googleFile} placeholder="google1a2b3c4d5e6f7a8b.html"
                hint={<>search.google.com/search-console → Add property → URL prefix (this site's address) → HTML file. Paste only the file name, save, then press Verify there. Then submit <b>sitemap.xml</b>.</>} />
              <Input label="Bing Webmaster Tools code" value={f.bingCode} onChange={set('bingCode')} error={e.bingCode} placeholder="The code inside BingSiteAuth.xml"
                hint="bing.com/webmasters → Add site → XML file. Open the file it gives you and paste the code between <user> and </user>. Or import from Search Console instead." />
              <p className="text-[12px] text-[#7a8798]">Google Trends needs no setup: use trends.google.com to compare search terms (for example "web developer London" against "app developer London") before writing a post.</p>
            </div>
          )}
        </Group>
        <Group title="Automatic emails" keyName="automation" initial={data.automation} sub="Emails the system sends by itself. They go out once the email account in Email settings works.">
          {(f, set, e) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Toggle label="Thank-you to people who send the contact form" hint="Starts with 'Hello <first name>', then your text. Sent straight away." checked={f.ackOn} onChange={set('ackOn')} /></div>
              {f.ackOn && <TextArea className="sm:col-span-2" label="Thank-you text" rows={4} value={f.ackText} onChange={set('ackText')} error={e.ackText} max={2000} />}
              <div className="sm:col-span-2 border-t border-[#eef1f5] pt-4"><Toggle label="Morning digest for the team" hint="Monday to Friday: follow-ups due, new enquiries nobody answered for a day, today's calls, overdue invoices, new WhatsApp opt-ins. Not sent when there is nothing to do." checked={f.digestOn} onChange={set('digestOn')} /></div>
              {f.digestOn && <>
                <Input label="Send the digest to" type="email" value={f.digestTo} onChange={set('digestTo')} error={e.digestTo} hint="Empty = the bookings email, or the company email" />
                <Select label="At about (UK time)" value={f.digestHour} onChange={(x) => set('digestHour')(Number(x.target.value))} options={HOURS.filter(([h]) => h >= 5 && h <= 12)} />
                <div className="sm:col-span-2"><DigestTools /></div>
              </>}
              <div className="sm:col-span-2 border-t border-[#eef1f5] pt-4"><Toggle label="Uptime checks" hint="The website and the API are checked every 5 minutes. An email after two failed checks in a row, and when it is back. See Growth reports → Uptime." checked={f.uptimeOn} onChange={set('uptimeOn')} /></div>
              {f.uptimeOn && <Input label="Send down alerts to" type="email" value={f.uptimeTo} onChange={set('uptimeTo')} error={e.uptimeTo} hint="Empty = the bookings email, or the company email" />}
            </div>
          )}
        </Group>
        <LegalSettings initial={data.legal} />
        <Card title="AI assistant" className="xl:col-span-2">
          <p className="text-[14px] leading-[1.6] text-[#3b4a5e]">Not switched on yet. Once an AI key is added on the server (by you, never in this page), this area can draft job posts and articles, summarise enquiries, and help shortlist CVs. Nothing is sent to an AI service until then.</p>
        </Card>
      </div>
    </>
  );
}
