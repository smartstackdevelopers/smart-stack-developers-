import { useState } from 'react';
import { useAuth } from '../AdminApp';
import { patch, post } from '../api';
import { ROLE_LABELS, ROLES } from '../roles';
import { Avatar, Badge, Button, Card, Input, LoadError, Modal, PageHeader, Select, Table, fmtDate, timeAgo, useConfirm, useLoad, useToast } from '../ui';

const ROLE_HELP = {
  super_admin: 'Everything, including other Super Admins',
  admin: 'Everything except managing Super Admins',
  hr: 'Job posts, applications and media',
  editor: 'Blog posts, projects and media',
  sales: 'Enquiries and email campaigns',
};
const PW_HINT = 'At least 10 characters with letters and a number. They can change it after signing in.';

function AddUser({ open, onClose, onDone, isSuper }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', role: 'editor', password: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  async function submit() {
    setBusy(true); setErr({});
    try { await post('/users', f); toast(`${f.name} added`); setF({ name: '', email: '', role: 'editor', password: '' }); onDone(); onClose(); }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  const roles = ROLES.filter((r) => isSuper || r !== 'super_admin');
  return (
    <Modal open={open} onClose={onClose} title="Add a team member"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>Add member</Button></>}>
      <div className="grid gap-4">
        <Input label="Full name" value={f.name} onChange={set('name')} error={err.name} autoFocus />
        <Input label="Work email" type="email" value={f.email} onChange={set('email')} error={err.email} autoComplete="off" />
        <Select label="Role" value={f.role} onChange={set('role')} options={roles.map((r) => [r, `${ROLE_LABELS[r]} — ${ROLE_HELP[r]}`])} />
        <Input label="First password" type="password" value={f.password} onChange={set('password')} error={err.password} hint={PW_HINT} autoComplete="new-password" />
      </div>
    </Modal>
  );
}

function ResetPassword({ user, onClose }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true); setErr('');
    try { await post(`/users/${user.id}/password`, { password: pw }); toast(`New password set for ${user.name}. They are signed out everywhere.`); setPw(''); onClose(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal open={!!user} onClose={onClose} title={user ? `New password for ${user.name}` : ''}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>Set password</Button></>}>
      <Input label="New password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} error={err} hint={`${PW_HINT} Also unlocks a locked account.`} autoComplete="new-password" />
    </Modal>
  );
}

export default function Users() {
  const { user: me } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useLoad('/users');
  const [adding, setAdding] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const isSuper = me.role === 'super_admin';
  const canManage = (u) => u.id !== me.id && (isSuper || u.role !== 'super_admin');

  const change = async (u, body, msg) => {
    try { await patch(`/users/${u.id}`, body); toast(msg); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const toggle = async (u) => {
    if (u.active && !(await confirm({ title: `Switch off ${u.name}?`, text: 'They are signed out at once and cannot sign in until switched on again. Their past work stays.', ok: 'Switch off', danger: true }))) return;
    change(u, { active: !u.active }, u.active ? `${u.name} switched off` : `${u.name} switched on`);
  };

  const reset2fa = async (u) => {
    if (!(await confirm({ title: `Reset 2-step verification for ${u.name}?`, text: 'Use this when they lost their phone and their recovery codes. They are signed out, can sign in with only their password, and should set 2-step up again.', ok: 'Reset', danger: true }))) return;
    try { await post(`/users/${u.id}/2fa-reset`); toast(`2-step verification reset for ${u.name}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const columns = [
    { key: 'name', label: 'Member', render: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} /><div className="min-w-0"><p className="font-semibold">{u.name}{u.id === me.id && <span className="ml-1.5 text-[12px] font-normal text-[#66758a]">(you)</span>}</p><p className="text-[12px] text-[#66758a]">{u.email}</p></div></div> },
    { key: 'role', label: 'Role', render: (u) => (canManage(u)
      ? <select aria-label={`Role of ${u.name}`} value={u.role} onChange={(e) => change(u, { role: e.target.value }, `${u.name} is now ${ROLE_LABELS[e.target.value]}`)} className="rounded-md border border-[#d5dce6] bg-white px-2 py-1 text-[13px]">
          {ROLES.filter((r) => isSuper || r !== 'super_admin').map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      : <Badge tone={u.role === 'super_admin' ? 'violet' : 'blue'}>{ROLE_LABELS[u.role]}</Badge>) },
    { key: 'active', label: 'Status', render: (u) => <Badge tone={u.active ? 'green' : 'gray'}>{u.active ? 'Active' : 'Switched off'}</Badge> },
    { key: 'twoFactor', label: '2-step', render: (u) => <Badge tone={u.twoFactor ? 'green' : 'amber'}>{u.twoFactor ? 'On' : 'Off'}</Badge>, className: 'hidden md:table-cell' },
    { key: 'lastLoginAt', label: 'Last sign-in', render: (u) => (u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'), className: 'hidden md:table-cell' },
    { key: 'createdAt', label: 'Added', render: (u) => fmtDate(u.createdAt), className: 'hidden lg:table-cell' },
    { key: 'actions', label: '', className: 'text-right', render: (u) => canManage(u) && (
      <div className="flex justify-end gap-1.5">
        <Button size="sm" onClick={() => setResetFor(u)}>New password</Button>
        {u.twoFactor && <Button size="sm" onClick={() => reset2fa(u)}>Reset 2-step</Button>}
        <Button size="sm" variant={u.active ? 'danger' : 'secondary'} onClick={() => toggle(u)}>{u.active ? 'Switch off' : 'Switch on'}</Button>
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Team & roles" sub="Who can sign in to the admin, and what each person can see."
        actions={<Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add member</Button>} />
      <Card pad={false}>{error ? <LoadError error={error} retry={reload} /> : <Table columns={columns} rows={data} loading={loading} />}</Card>
      <Card title="What each role can do" className="mt-6">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((r) => <div key={r}><dt className="text-[14px] font-semibold">{ROLE_LABELS[r]}</dt><dd className="text-[13px] text-[#66758a]">{ROLE_HELP[r]}</dd></div>)}
        </dl>
      </Card>
      <AddUser open={adding} onClose={() => setAdding(false)} onDone={reload} isSuper={isSuper} />
      <ResetPassword user={resetFor} onClose={() => setResetFor(null)} />
    </>
  );
}
