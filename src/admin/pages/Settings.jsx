import { useEffect, useState } from 'react';
import { put } from '../api';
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
              <Input label="Notify this email about new applications" type="email" value={f.notifyEmail} onChange={set('notifyEmail')} error={e.notifyEmail} hint="Saved for email alerts, which are not switched on yet. New applications always appear on the Applications page." />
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
        <Card title="AI assistant" className="xl:col-span-2">
          <p className="text-[14px] leading-[1.6] text-[#3b4a5e]">Not switched on yet. Once an AI key is added on the server (by you, never in this page), this area can draft job posts and articles, summarise enquiries, and help shortlist CVs. Nothing is sent to an AI service until then.</p>
        </Card>
      </div>
    </>
  );
}
