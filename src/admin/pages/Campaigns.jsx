import { Link, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { can } from '../roles';
import { Badge, Card, Empty, LoadError, PageHeader, Table, fmtDate, useLoad } from '../ui';

export const CAMPAIGN_TONE = { draft: 'gray', sending: 'blue', paused: 'amber', done: 'green', cancelled: 'red' };

export function MailNotReady({ user }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#f2d48a] bg-[#fff8e6] px-4 py-3 text-[14px] text-[#5c4300]">
      <Icon name="mail" className="h-5 w-5 shrink-0" />
      <span className="flex-1">Email sending is not set up yet, so campaigns cannot go out.</span>
      {can(user, 'settings') ? <Link to="/admin/settings#mail" className="font-semibold text-accent">Set it up in Settings</Link> : <span>Ask an Admin to set it up in Settings.</span>}
    </div>
  );
}

export function Progress({ c }) {
  const total = (c.queued || 0) + (c.sent || 0) + (c.failed || 0) + (c.skipped || 0);
  if (!total) return <span className="text-[#98a4b3]">—</span>;
  const pct = Math.round(((total - (c.queued || 0)) / total) * 100);
  return (
    <div className="min-w-[140px]">
      <div className="mb-1 flex justify-between text-[12px] text-[#66758a]"><span>{c.sent} sent{c.failed ? ` · ${c.failed} failed` : ''}</span><span>{pct}%</span></div>
      <div className="h-1.5 rounded-full bg-[#eef1f5]"><div className="h-1.5 rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

// "3 (12%)" of the people the first email reached
export function Rate({ n, of }) {
  if (!of) return <span className="text-[#98a4b3]">—</span>;
  return <span><b className="font-semibold text-[#0f1f36]">{n || 0}</b> <span className="text-[12px] text-[#66758a]">({Math.round(((n || 0) / of) * 100)}%)</span></span>;
}

export default function Campaigns() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad('/marketing/campaigns?size=50');
  const columns = [
    { key: 'name', label: 'Campaign', render: (r) => <div className="min-w-0"><p className="truncate font-semibold">{r.name}</p><p className="truncate text-[12px] text-[#66758a]">{r.subject || 'No subject yet'}</p></div> },
    { key: 'status', label: 'Status', render: (r) => (r.automation
      ? <Badge tone={r.status === 'sending' ? 'green' : 'gray'}>{r.status === 'sending' ? 'automatic · on' : 'automatic · off'}</Badge>
      : <Badge tone={CAMPAIGN_TONE[r.status]}>{r.status}</Badge>) },
    { key: 'progress', label: 'Progress', render: (r) => <Progress c={r} /> },
    { key: 'clicked', label: 'Clicked', render: (r) => <Rate n={r.clicked} of={r.reached} />, className: 'hidden md:table-cell' },
    { key: 'replied', label: 'Replied', render: (r) => <Rate n={r.replied} of={r.reached} />, className: 'hidden md:table-cell' },
    { key: 'unsubscribed', label: 'Unsubscribed', render: (r) => r.unsubscribed || 0, className: 'hidden xl:table-cell' },
    { key: 'created_at', label: 'Created', render: (r) => fmtDate(r.created_at), className: 'hidden md:table-cell' },
  ];
  return (
    <>
      <PageHeader title="Email campaigns" sub={data ? `Sent today: ${data.sentToday} of ${data.dailyLimit} allowed. Emails go out one at a time, a few seconds apart.` : 'Personalised emails to your contacts, sent slowly to stay out of spam.'}
        actions={<Link to="/admin/campaigns/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-semibold text-white hover:bg-[#0969c3]"><Icon name="plus" className="h-4 w-4" strokeWidth={2} />New campaign</Link>} />
      {data && !data.mailReady && <MailNotReady user={user} />}
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : (
          <Table columns={columns} rows={data?.rows} loading={loading} onRow={(r) => nav(`/admin/campaigns/${r.id}`)}
            empty={<Empty icon="mail" title="No campaigns yet" action={<Link to="/admin/campaigns/new" className="text-[14px] font-semibold text-accent">Create your first campaign</Link>}>Write one message, choose who gets it, and the system sends a personal copy to each contact.</Empty>} />
        )}
      </Card>
    </>
  );
}
