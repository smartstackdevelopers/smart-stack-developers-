import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { can } from '../roles';
import { Badge, BarChart, Card, HBars, LoadError, PageHeader, Spinner, timeAgo, useLoad } from '../ui';

const STAGE_ORDER = ['new', 'screening', 'interview', 'offer', 'hired', 'rejected'];
const STAGE_COLOR = { new: '#0a76db', screening: '#6d4fd6', interview: '#0f9488', offer: '#d18a00', hired: '#1f9d55', rejected: '#9aa6b5' };

function Kpi({ icon, label, value, sub, to }) {
  const inner = (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-[#e3e8ef] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,.04)] transition-colors hover:border-accent">
      <div>
        <p className="text-[13px] font-medium text-[#66758a]">{label}</p>
        <p className="mt-2 text-[28px] leading-none font-bold tracking-[-0.5px] text-[#0f1f36]">{value}</p>
        {sub && <p className="mt-2 text-[12px] text-[#7a8798]">{sub}</p>}
      </div>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaf3fd] text-accent"><Icon name={icon} className="h-5 w-5" /></span>
    </div>
  );
  return to ? <Link to={to} className="block">{inner}</Link> : inner;
}

// email marketing at a glance, for people who run campaigns
function Marketing() {
  const { data: m } = useLoad('/marketing/stats');
  if (!m) return null;
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-3">
      <div className="grid content-start gap-4 sm:grid-cols-2 xl:col-span-2">
        <Kpi icon="mail" label="Campaign emails, 7 days" value={m.sent7} sub={`${m.subscribed} contacts can be emailed`} to="/admin/campaigns" />
        <Kpi icon="arrow" label="Clicked a link, 7 days" value={m.clicked7} sub={m.sent7 ? `${Math.round((m.clicked7 / m.sent7) * 100)}% of emails sent` : 'People who opened a link'} to="/admin/campaigns" />
        <Kpi icon="msg" label="Replied, 7 days" value={m.replied7} sub="Marked as replied by the team" to="/admin/campaigns" />
        <Kpi icon="users" label="Newsletter sign-ups, 30 days" value={m.signups30} sub={`${m.newsletter} on the newsletter${m.pending ? ` · ${m.pending} waiting to confirm` : ''}`} to="/admin/contacts" />
      </div>
      <Card title="Campaign emails, last 14 days">
        <BarChart data={m.days.map((x) => ({ ...x, n: x.sent }))} color="#0d3f8a" label="Campaign emails sent per day over the last 14 days" />
      </Card>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, error, loading, reload } = useLoad('/dashboard');
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (loading && !d) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  if (error) return <LoadError error={error} retry={reload} />;
  const k = d.kpis;
  const showSales = can(user, 'enquiries');
  const showHiring = can(user, 'applications');
  const showContent = can(user, 'posts');

  return (
    <>
      <PageHeader title={`${hello}, ${user.name.split(' ')[0]}`} sub="Here is what is happening across the website." />
      {((showSales && (k.followDue || k.callsSoon)) || (showHiring && k.interviewsSoon) || !user.twoFactor) && (
        <div className="mb-5 flex flex-wrap gap-2 text-[13px] font-semibold">
          {showSales && k.followDue > 0 && <Link to="/admin/enquiries?due=1" className="rounded-full bg-[#fde9e7] px-3.5 py-1.5 text-[#b0352a] hover:underline">{k.followDue} follow-up{k.followDue > 1 ? 's' : ''} due today</Link>}
          {showSales && k.callsSoon > 0 && <Link to="/admin/bookings" className="rounded-full bg-[#e6f1fc] px-3.5 py-1.5 text-[#0a5fb0] hover:underline">{k.callsSoon} call{k.callsSoon > 1 ? 's' : ''} booked this week</Link>}
          {showHiring && k.interviewsSoon > 0 && <Link to="/admin/interviews" className="rounded-full bg-[#e1f5f4] px-3.5 py-1.5 text-[#0d766e] hover:underline">{k.interviewsSoon} interview{k.interviewsSoon > 1 ? 's' : ''} this week</Link>}
          {!user.twoFactor && <Link to="/admin/profile" className="rounded-full bg-[#fff3dc] px-3.5 py-1.5 text-[#8a5a00] hover:underline">Turn on 2-step verification</Link>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {showSales && <Kpi icon="msg" label="New enquiries" value={k.enqNew} sub={`${k.enq30} in the last 30 days`} to="/admin/enquiries" />}
        {showHiring && <Kpi icon="file" label="Candidates in pipeline" value={k.appsActive} sub={`${k.apps30} applied in 30 days`} to="/admin/applications" />}
        {showHiring && <Kpi icon="users" label="Open jobs" value={k.jobsOpen} to="/admin/jobs" />}
        {showContent && <Kpi icon="layers" label="Published guides" value={k.postsLive} sub={`${k.projectsLive} projects live`} to="/admin/posts" />}
        {!showSales && !showHiring && !showContent && <Kpi icon="users" label="Active team members" value={k.users} />}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {showSales && (
          <Card title="Enquiries, last 30 days" className="xl:col-span-2">
            <BarChart data={d.enqDays} label="Enquiries per day over the last 30 days" />
          </Card>
        )}
        {showSales && (
          <Card title="Enquiries by service">
            <HBars items={d.services.map((s) => ({ label: s.service, n: s.n }))} />
          </Card>
        )}
        {showHiring && (
          <Card title="Applications, last 30 days" className="xl:col-span-2">
            <BarChart data={d.appDays} color="#0f9488" label="Applications per day over the last 30 days" />
          </Card>
        )}
        {showHiring && (
          <Card title="Hiring pipeline">
            <HBars items={STAGE_ORDER.map((s) => ({ label: s, n: d.stages.find((x) => x.stage === s)?.n || 0, color: STAGE_COLOR[s] }))} />
          </Card>
        )}
      </div>

      {can(user, 'marketing') && <Marketing />}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {showSales && (
          <Card title="Latest enquiries" pad={false} actions={<Link to="/admin/enquiries" className="text-[13px] font-semibold text-accent">View all</Link>}>
            <ul>
              {d.recentEnq.length ? d.recentEnq.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 border-b border-[#f1f4f8] px-5 py-3 last:border-0">
                  <div className="min-w-0"><p className="truncate text-[14px] font-semibold">{e.name}</p><p className="truncate text-[12px] text-[#66758a]">{e.service || 'General'} · {timeAgo(e.created_at)}</p></div>
                  <Badge status={e.status} />
                </li>
              )) : <li className="px-5 py-8 text-center text-[13px] text-[#98a4b3]">No enquiries yet</li>}
            </ul>
          </Card>
        )}
        {showHiring && (
          <Card title="Latest applications" pad={false} actions={<Link to="/admin/applications" className="text-[13px] font-semibold text-accent">View all</Link>}>
            <ul>
              {d.recentApps.length ? d.recentApps.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 border-b border-[#f1f4f8] px-5 py-3 last:border-0">
                  <div className="min-w-0"><p className="truncate text-[14px] font-semibold">{a.name}</p><p className="truncate text-[12px] text-[#66758a]">{a.job_title} · {timeAgo(a.created_at)}</p></div>
                  <Badge status={a.stage} />
                </li>
              )) : <li className="px-5 py-8 text-center text-[13px] text-[#98a4b3]">No applications yet</li>}
            </ul>
          </Card>
        )}
        <Card title="Recent activity" pad={false} actions={can(user, 'audit') && <Link to="/admin/audit" className="text-[13px] font-semibold text-accent">Full log</Link>}>
          <ul>
            {d.activity.length ? d.activity.map((a, i) => (
              <li key={i} className="border-b border-[#f1f4f8] px-5 py-3 last:border-0">
                <p className="text-[13px] text-[#24324a]">{a.summary}</p>
                <p className="mt-0.5 text-[12px] text-[#98a4b3]">{a.user_name || 'Website visitor'} · {timeAgo(a.created_at)}</p>
              </li>
            )) : <li className="px-5 py-8 text-center text-[13px] text-[#98a4b3]">Nothing yet</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
