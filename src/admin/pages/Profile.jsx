import { useState } from 'react';
import { useAuth } from '../AdminApp';
import { post } from '../api';
import { Avatar, Badge, Button, Card, Input, PageHeader, fmtDate, timeAgo, useConfirm, useToast } from '../ui';

function Codes({ codes }) {
  const toast = useToast();
  return (
    <div className="rounded-lg border border-[#f2d48a] bg-[#fff8e6] p-4">
      <p className="text-[13px] font-semibold text-[#5c4300]">Recovery codes: save them now (password manager or printed). Each works once if you lose your phone. They will not be shown again.</p>
      <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-[14px] text-[#0f1f36]">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <Button size="sm" className="mt-3" icon="copy" onClick={() => navigator.clipboard?.writeText(codes.join('\n')).then(() => toast('Copied'))}>Copy codes</Button>
    </div>
  );
}

/* 2-step verification: scan a QR code with an authenticator app, confirm one code. */
function TwoStep() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [setup, setSetup] = useState(null); // { secret, qr }
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [codes, setCodes] = useState(null);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState('');
  const run = async (what, fn) => { setBusy(what); setErr({}); try { await fn(); } catch (e) { setErr(e.fields || {}); toast(e.message, 'error'); } finally { setBusy(''); } };
  const start = () => run('start', async () => {
    const r = await post('/auth/2fa/setup');
    const QR = (await import('qrcode')).default;
    setSetup({ secret: r.secret, qr: await QR.toDataURL(r.uri, { margin: 1, width: 220 }) });
  });
  const enable = () => run('enable', async () => { const r = await post('/auth/2fa/enable', { code }); setUser(r.user); setCodes(r.recoveryCodes); setSetup(null); setCode(''); toast('2-step verification is on'); });
  const disable = () => run('disable', async () => { const r = await post('/auth/2fa/disable', { password: pw }); setUser(r.user); setPw(''); setCodes(null); toast('2-step verification is off'); });
  const newCodes = () => run('codes', async () => { const r = await post('/auth/2fa/recovery', { password: pw }); setCodes(r.recoveryCodes); setPw(''); toast('New recovery codes made; the old ones no longer work'); });

  return (
    <Card title="2-step verification" actions={<Badge tone={user.twoFactor ? 'green' : 'amber'}>{user.twoFactor ? 'On' : 'Off'}</Badge>}>
      {codes && <div className="mb-5"><Codes codes={codes} /></div>}
      {user.twoFactor ? (
        <div className="grid gap-4">
          <p className="text-[14px] text-[#3b4a5e]">Signing in needs your password and a code from your authenticator app. {user.recoveryLeft} recovery code{user.recoveryLeft === 1 ? '' : 's'} left.</p>
          <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end" onSubmit={(e) => e.preventDefault()}>
            <input type="email" autoComplete="username" value={user.email} readOnly hidden />
            <Input label="Your password (to make changes)" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} error={err.password} />
            <Button loading={busy === 'codes'} disabled={!pw} onClick={newCodes}>New recovery codes</Button>
            <Button variant="danger" loading={busy === 'disable'} disabled={!pw} onClick={disable}>Turn off</Button>
          </form>
        </div>
      ) : setup ? (
        <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
          <img src={setup.qr} alt="QR code for your authenticator app" width="220" height="220" className="rounded-lg border border-[#e3e8ef]" />
          <div className="grid content-start gap-3 text-[14px] text-[#3b4a5e]">
            <ol className="list-decimal space-y-1 pl-4">
              <li>Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar).</li>
              <li>Add an account and scan this QR code.</li>
              <li>Type the 6-digit code it shows.</li>
            </ol>
            <p className="text-[12px] text-[#66758a]">Cannot scan? Enter this key by hand: <span className="font-mono text-[#0f1f36] break-all">{setup.secret.match(/.{1,4}/g).join(' ')}</span></p>
            <div className="flex flex-wrap items-end gap-2">
              <Input label="Code from the app" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} error={err.code} className="w-40" />
              <Button variant="primary" loading={busy === 'enable'} disabled={code.replace(/\D/g, '').length !== 6} onClick={enable}>Turn on</Button>
              <Button variant="ghost" onClick={() => setSetup(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <p className="text-[14px] text-[#3b4a5e]">Protect your account even if your password leaks: signing in will also need a code from an app on your phone.</p>
          <Button variant="primary" icon="lock" className="w-fit" loading={busy === 'start'} onClick={start}>Set up 2-step verification</Button>
        </div>
      )}
    </Card>
  );
}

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
          {!user.twoFactor && <p className="mb-4 rounded-lg bg-[#fff8e6] px-3 py-2 text-[13px] text-[#5c4300]">Turn on 2-step verification below to keep the admin safe.</p>}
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
        <TwoStep />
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
