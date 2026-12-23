import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../AdminApp';
import { get, patch } from '../api';
import { can } from '../roles';
import { Card, Drawer, LoadError, PageHeader, Spinner, fmtDate, useLoad, useToast } from '../ui';
import { Detail } from './Enquiries';
import { LeadSources } from './Growth';

const STAGES = [['new', 'New'], ['contacted', 'Contacted'], ['qualified', 'Qualified'], ['proposal', 'Proposal sent'], ['won', 'Won'], ['lost', 'Lost']];
const money = (n) => `£${Number(n || 0).toLocaleString('en-GB')}`;

/* The sales pipeline as a board: one column per stage, a card per deal. */
export default function Pipeline() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useLoad('/enquiries/pipeline');
  const team = useLoad('/team').data || [];
  const [open, setOpen] = useState(null);
  if (error) return <LoadError error={error} retry={reload} />;
  if (loading && !data) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  const t = data.totals;
  const today = new Date().toISOString().slice(0, 10);

  const move = async (r, status) => {
    try {
      const x = await patch(`/enquiries/${r.id}`, { status });
      setData((d) => ({ ...d, rows: d.rows.map((y) => (y.id === r.id ? { ...y, ...x } : y)) }));
      toast(`${r.name} → ${STAGES.find(([s]) => s === status)[1]}`);
    } catch (e) { toast(e.message, 'error'); }
  };
  const openRow = async (r) => { try { setOpen(await get(`/enquiries/${r.id}`)); } catch (e) { toast(e.message, 'error'); } };

  return (
    <>
      <PageHeader title="Pipeline" sub="Every open deal by stage. Move a card when the deal moves; set a value and a follow-up date on each."
        back={<Link to="/admin/enquiries" className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#66758a] hover:text-accent"><Icon name="left" className="h-4 w-4" />Enquiries list</Link>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Open pipeline', money(t.openValue), 'Sum of deal values not yet won or lost'], ['Won this month', money(t.wonMonth), `${t.wonMonthCount} deal${t.wonMonthCount === 1 ? '' : 's'}`],
          ['Win rate, 90 days', t.winRate == null ? '—' : `${t.winRate}%`, 'Won out of won + lost'], ['Follow-ups due', t.due, t.due ? 'Shown in red below' : 'Nothing overdue']].map(([k, v, s]) => (
          <Card key={k}><p className="text-[13px] font-medium text-[#66758a]">{k}</p><p className="mt-2 text-[26px] leading-none font-bold text-[#0f1f36]">{v}</p><p className="mt-2 text-[12px] text-[#7a8798]">{s}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map(([s, label], i) => {
          const rows = data.rows.filter((r) => r.status === s);
          const sum = rows.reduce((n, r) => n + (r.value_gbp || 0), 0);
          return (
            <section key={s} className="min-w-[220px] rounded-xl bg-[#eef2f7] p-2.5">
              <header className="mb-2 flex items-baseline justify-between px-1.5">
                <h2 className="text-[13px] font-bold text-[#0f1f36]">{label} <span className="font-semibold text-[#66758a]">{rows.length}</span></h2>
                <span className="text-[12px] text-[#66758a]">{sum ? money(sum) : ''}</span>
              </header>
              <ul className="grid gap-2">
                {rows.map((r) => {
                  const late = r.follow_up_on && String(r.follow_up_on).slice(0, 10) <= today && !['won', 'lost'].includes(r.status);
                  return (
                    <li key={r.id} className="rounded-lg border border-[#e3e8ef] bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,.05)]">
                      <button type="button" onClick={() => openRow(r)} className="block w-full text-left">
                        <p className="truncate text-[14px] font-semibold text-[#0f1f36]">{r.name}</p>
                        <p className="truncate text-[12px] text-[#66758a]">{r.service || 'General'}{r.assigned_name ? ` · ${r.assigned_name}` : ''}</p>
                        <p className="mt-1.5 flex items-center justify-between text-[12px]">
                          <b className="text-[#0f1f36]">{r.value_gbp != null ? money(r.value_gbp) : <span className="font-normal text-[#98a4b3]">No value</span>}</b>
                          {r.follow_up_on && !['won', 'lost'].includes(r.status) && <span className={late ? 'font-semibold text-[#b0352a]' : 'text-[#66758a]'}>{late ? 'Due ' : ''}{fmtDate(r.follow_up_on)}</span>}
                        </p>
                      </button>
                      <div className="mt-2 flex justify-between border-t border-[#f1f4f8] pt-2">
                        <button type="button" disabled={i === 0} onClick={() => move(r, ['won', 'lost'].includes(s) ? 'proposal' : STAGES[i - 1][0])} className="rounded px-1.5 text-[12px] font-semibold text-[#66758a] hover:bg-[#eef2f7] disabled:opacity-30" aria-label={`Move ${r.name} back`}>{['won', 'lost'].includes(s) ? '← Reopen' : '← Back'}</button>
                        {s === 'proposal' && <button type="button" onClick={() => move(r, 'lost')} className="rounded px-1.5 text-[12px] font-semibold text-[#66758a] hover:bg-[#eef2f7]" aria-label={`Mark ${r.name} as lost`}>Lost</button>}
                        {!['won', 'lost'].includes(s) && <button type="button" onClick={() => move(r, STAGES[i + 1][0])} className="rounded px-1.5 text-[12px] font-semibold text-accent hover:bg-[#eaf3fd]" aria-label={`Move ${r.name} forward`}>{s === 'proposal' ? 'Won →' : 'Next →'}</button>}
                      </div>
                    </li>
                  );
                })}
                {!rows.length && <li className="px-2 py-4 text-center text-[12px] text-[#98a4b3]">Nothing here</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="mt-6"><LeadSources /></div>
      <Drawer open={!!open} onClose={() => { setOpen(null); reload(); }} title={open ? `Enquiry from ${open.name}` : ''}>
        {open && <Detail row={open} team={team} onChange={(r) => (r ? setOpen(r) : (setOpen(null), reload()))} onClose={() => { setOpen(null); reload(); }} canDelete={can(user, 'settings')} canClient={can(user, 'clients')} />}
      </Drawer>
    </>
  );
}
