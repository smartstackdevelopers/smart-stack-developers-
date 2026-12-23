/* Reviews from real clients: invite by private link, approve before they show on the website. */
import { useState } from 'react';
import { del, patch, post } from '../api';
import { Badge, Button, Card, Empty, Input, LoadError, Modal, Pager, PageHeader, Select, Tabs, fmtDate, useConfirm, useLoad, useToast } from '../ui';
import { copy } from './Billing';

export default function Reviews() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(`/reviews?${new URLSearchParams({ page, ...(status && { status }) })}`);
  const clients = useLoad('/clients?size=100').data?.rows || [];
  const [inv, setInv] = useState(null);
  const [made, setMade] = useState(null);
  const [busy, setBusy] = useState(false);
  const counts = Object.fromEntries((data?.counts || []).map((c) => [c.status, c.n]));

  const invite = async () => {
    setBusy(true);
    try {
      const r = await post('/reviews', { ...inv, client_id: Number(inv.client_id) || null });
      setInv(null); setMade(r); reload();
      toast(r.emailed ? 'Invite emailed' : 'Invite link ready');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const set = async (r, s) => {
    try { await patch(`/reviews/${r.id}`, { status: s }); toast(s === 'approved' ? 'Approved: it shows on the website within a few minutes' : `Marked ${s}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (r) => {
    if (!(await confirm({ title: 'Delete this review?', text: 'It is removed for good, also from the website.', ok: 'Delete', danger: true }))) return;
    try { await del(`/reviews/${r.id}`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const pickClient = (idv) => { const c = clients.find((x) => String(x.id) === idv); setInv((v) => ({ ...v, client_id: idv, invited_name: c ? c.name : v.invited_name, email: c ? c.email : v.email })); };

  return (
    <>
      <PageHeader title="Client reviews" sub="Only real clients, invited by a private link. A review shows on the website only after they agree and you approve it."
        actions={<Button variant="primary" icon="plus" onClick={() => setInv({ client_id: '', invited_name: '', email: '' })}>Invite a review</Button>} />
      <div className="mb-4"><Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} items={[['pending', 'To approve', counts.pending], ['approved', 'On the website', counts.approved], ['invited', 'Invited', counts.invited], ['rejected', 'Not shown', counts.rejected], ['', 'All']]} /></div>
      {error ? <LoadError error={error} retry={reload} /> : (
        <div className="grid gap-4">
          {!loading && !data?.rows.length && <Card><Empty icon="star" title="Nothing here">Invite a happy client; their review lands here for you to approve.</Empty></Card>}
          {data?.rows.map((r) => (
            <Card key={r.id}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#0f1f36]">{r.name || r.invited_name}{(r.role || r.company) && <span className="font-normal text-[#66758a]"> · {[r.role, r.company].filter(Boolean).join(', ')}</span>}</p>
                  {r.rating && <p className="text-[16px] text-[#f5a623]" aria-label={`${r.rating} of 5 stars`}>{'★'.repeat(r.rating)}<span className="text-[#dfe6ee]">{'★'.repeat(5 - r.rating)}</span></p>}
                </div>
                <Badge status={r.status} />
              </div>
              {r.text ? <p className="mt-3 text-[14px] whitespace-pre-line text-[#3b4a5e]">“{r.text}”</p> : <p className="mt-2 text-[13px] text-[#98a4b3]">Invited {fmtDate(r.created_at)}; not answered yet.</p>}
              {r.status !== 'invited' && <p className={`mt-2 text-[12px] ${r.consent ? 'text-[#1b7a43]' : 'text-[#b0352a]'}`}>{r.consent ? 'Agreed to be shown on the website' : 'Did not agree to be shown publicly: keep it private'} · sent {fmtDate(r.submitted_at)}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {r.status === 'invited' && <Button size="sm" icon="copy" onClick={() => copy(r.url, toast)}>Copy invite link</Button>}
                {['pending', 'rejected'].includes(r.status) && r.consent && <Button size="sm" variant="primary" icon="check" onClick={() => set(r, 'approved')}>Approve for website</Button>}
                {r.status === 'pending' && <Button size="sm" onClick={() => set(r, 'rejected')}>Do not show</Button>}
                {r.status === 'approved' && <Button size="sm" onClick={() => set(r, 'rejected')}>Remove from website</Button>}
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => remove(r)}>Delete</Button>
              </div>
            </Card>
          ))}
          {data && <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />}
        </div>
      )}
      <Modal open={!!inv} onClose={() => setInv(null)} title="Invite a review"
        footer={<><Button onClick={() => setInv(null)}>Cancel</Button><Button variant="primary" loading={busy} disabled={!inv?.invited_name?.trim()} onClick={invite}>Create invite</Button></>}>
        {inv && <div className="grid gap-4">
          <Select label="Client (optional)" value={inv.client_id} onChange={(e) => pickClient(e.target.value)} options={[['', 'Not linked'], ...clients.map((c) => [c.id, c.company ? `${c.company} (${c.name})` : c.name])]} />
          <Input label="Their name" value={inv.invited_name} onChange={(e) => setInv({ ...inv, invited_name: e.target.value })} />
          <Input label="Email (optional)" type="email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} hint="Filled in = we email the invite (once email sending is set up). You also get a link to send yourself." />
        </div>}
      </Modal>
      <Modal open={!!made} onClose={() => setMade(null)} title="Invite ready" footer={<Button variant="primary" onClick={() => setMade(null)}>Done</Button>}>
        {made && <div className="grid gap-3 text-[14px]">
          <p>{made.emailed ? `We emailed ${made.invited_name}. ` : ''}Send this private link to {made.invited_name}:</p>
          <p className="rounded-lg bg-[#f6f8fb] px-3 py-2 font-mono text-[12px] break-all">{made.url}</p>
          <Button size="sm" icon="copy" className="w-fit" onClick={() => copy(made.url, toast)}>Copy link</Button>
        </div>}
      </Modal>
    </>
  );
}
