import { useState } from 'react';
import { useAuth } from '../AdminApp';
import { post } from '../api';
import { Avatar, Badge, Button, Card, Input, PageHeader, fmtDate, timeAgo, useConfirm, useToast } from '../ui';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));

  async function change() {
    if (f.next !== f.again) { setErr({ again: 'The two new passwords do not match' }); return; }
    setBusy(true); setErr({});
    try { await post('/auth/password', { current: f.current, next: f.next }); setF({ current: '', next: '', again: '' }); toast('Password changed. Other devices are signed out.'); }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function everywhere() {
    if (!(await confirm({ title: 'Sign out on every device?', text: 'This signs you out here and on every other browser or phone.', ok: 'Sign out everywhere' }))) return;
    await post('/auth/logout-all').catch(() => {});
    setUser(null);
  }

  return (
    <>
      <PageHeader title="My account" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Profile">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="h-14 w-14 text-[18px]" />
            <div><p className="text-[17px] font-semibold">{user.name}</p><p className="text-[14px] text-[#66758a]">{user.email}</p><div className="mt-1.5"><Badge tone="violet">{user.roleLabel}</Badge></div></div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-[14px]">
            <div><dt className="text-[12px] text-[#66758a]">Member since</dt><dd>{fmtDate(user.createdAt)}</dd></div>
            <div><dt className="text-[12px] text-[#66758a]">This sign-in</dt><dd>{timeAgo(user.lastLoginAt)}</dd></div>
          </dl>
          <Button className="mt-6" onClick={everywhere}>Sign out on every device</Button>
        </Card>
        <Card title="Change password">
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); change(); }}>
            <input type="email" autoComplete="username" value={user.email} readOnly hidden />
            <Input label="Current password" type="password" autoComplete="current-password" value={f.current} onChange={set('current')} error={err.current} />
            <Input label="New password" type="password" autoComplete="new-password" value={f.next} onChange={set('next')} error={err.next} hint="At least 10 characters with letters and a number" />
            <Input label="New password again" type="password" autoComplete="new-password" value={f.again} onChange={set('again')} error={err.again} />
            <Button type="submit" variant="primary" loading={busy} className="w-fit" disabled={!f.current || !f.next}>Change password</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
