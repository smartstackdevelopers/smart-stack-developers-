/* Website analytics (no cookies) and the SEO checker. */
import { useState } from 'react';
import { post } from '../api';
import { BarChart, Badge, Button, Card, HBars, LoadError, PageHeader, Spinner, Tabs, fmtDateTime, useLoad, useToast } from '../ui';

export function Analytics() {
  const [days, setDays] = useState('30');
  const { data, error, loading, reload } = useLoad(`/analytics?days=${days}`);
  if (error) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Website analytics" sub="Counted without cookies or personal data: daily totals only, and unique visitors from a hash that changes every day. Visitors with Do Not Track or Global Privacy Control are not counted." />
      <div className="mb-5"><Tabs value={days} onChange={setDays} items={[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months']]} /></div>
      {loading && !data ? <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title={`Page views · ${data.totals.views.toLocaleString('en-GB')}`}><BarChart data={data.views} label="Page views per day" /></Card>
          <Card title={`Visitors · ${data.totals.visitors.toLocaleString('en-GB')}`}><BarChart data={data.visitors} color="#0d3f8a" label="Unique visitors per day" /><p className="mt-2 text-[12px] text-[#98a4b3]">A visitor counts once per day.</p></Card>
          <Card title="Top pages"><HBars items={data.pages.map((p) => ({ label: p.path, n: p.n }))} /></Card>
          <div className="grid content-start gap-6">
            <Card title="Where visitors came from"><HBars color="#7fb6f1" items={data.refs.map((r) => ({ label: r.host, n: r.n }))} /><p className="mt-3 text-[12px] text-[#98a4b3]">Direct visits and your own pages are not listed.</p></Card>
            <Card title="Devices"><HBars color="#0d3f8a" items={data.devices.map((d) => ({ label: d.device, n: d.n }))} /></Card>
            <Card title="Buttons pressed">
              {data.actions?.length ? <HBars color="#1b7a43" items={data.actions.map((a) => ({ label: a.label, n: a.n }))} />
                : <p className="text-[13px] text-[#66758a]">Nothing yet. WhatsApp, the notice bar, phone and email taps, the cost calculator and case study PDFs are counted here.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export function Seo() {
  const toast = useToast();
  const { data, error, reload, setData } = useLoad('/seo');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const run = async () => {
    setBusy(true);
    try { const r = await post('/seo/run'); setData({ running: false, last: r }); toast(`Checked ${r.pages.length} pages`); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  if (error) return <LoadError error={error} retry={reload} />;
  const last = data?.last;
  const tone = (n) => (n >= 85 ? 'text-[#1b7a43]' : n >= 60 ? 'text-[#8a5a00]' : 'text-[#b0352a]');
  return (
    <>
      <PageHeader title="SEO checker" sub="Reads the live sitemap and checks each page: title and description length, one H1, canonical link, share image, image alt text, thin content, noindex, duplicate titles and broken internal links."
        actions={<Button variant="primary" icon="refresh" loading={busy} onClick={run}>{last ? 'Check again' : 'Run the check'}</Button>} />
      {busy && <p className="mb-4 text-[13px] text-[#66758a]">Checking every page; this takes up to a minute…</p>}
      {!last ? <Card><p className="text-[14px] text-[#3b4a5e]">No check yet. Press Run the check.</p></Card> : (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card><p className="text-[13px] text-[#66758a]">Score</p><p className={`mt-2 text-[30px] leading-none font-bold ${tone(last.score)}`}>{last.score}<span className="text-[16px] text-[#98a4b3]">/100</span></p></Card>
            <Card><p className="text-[13px] text-[#66758a]">Pages checked</p><p className="mt-2 text-[30px] leading-none font-bold text-[#0f1f36]">{last.pages.length}</p></Card>
            <Card><p className="text-[13px] text-[#66758a]">Problems</p><p className="mt-2 text-[30px] leading-none font-bold text-[#b0352a]">{last.errors}</p></Card>
            <Card><p className="text-[13px] text-[#66758a]">Suggestions</p><p className="mt-2 text-[30px] leading-none font-bold text-[#8a5a00]">{last.warnings}</p></Card>
          </div>
          <p className="text-[12px] text-[#98a4b3]">Checked {fmtDateTime(last.at)} · {last.site}</p>
          {last.broken.length > 0 && (
            <Card title="Broken links">
              <ul className="grid gap-2 text-[14px]">{last.broken.map((b) => <li key={b.path}><b className="text-[#b0352a]">{b.path}</b> answers {b.status}, linked from {b.from.join(', ')}</li>)}</ul>
            </Card>
          )}
          <Card title="Pages" pad={false}>
            <ul className="divide-y divide-[#eef1f5]">
              {last.pages.map((p) => {
                const errors = p.issues.filter((i) => i[0] === 'error').length;
                return (
                  <li key={p.path}>
                    <button type="button" className="flex w-full items-center gap-3 px-5 py-3 text-left text-[14px] hover:bg-[#f6f8fb]" aria-expanded={open === p.path} onClick={() => setOpen(open === p.path ? null : p.path)}>
                      <span className="min-w-0 flex-1 truncate font-semibold">{p.path}</span>
                      {errors > 0 && <Badge tone="red">{errors} problem{errors > 1 ? 's' : ''}</Badge>}
                      {p.issues.length - errors > 0 && <Badge tone="amber">{p.issues.length - errors} tip{p.issues.length - errors > 1 ? 's' : ''}</Badge>}
                      {!p.issues.length && <Badge tone="green">Good</Badge>}
                    </button>
                    {open === p.path && (
                      <div className="grid gap-2 bg-[#f9fbfd] px-5 pb-4 text-[13px]">
                        {p.title && <p><span className="text-[#66758a]">Title:</span> {p.title}</p>}
                        {p.desc && <p><span className="text-[#66758a]">Description:</span> {p.desc}</p>}
                        <ul className="grid gap-1">{p.issues.map(([lvl, t]) => <li key={t} className={lvl === 'error' ? 'text-[#b0352a]' : 'text-[#8a5a00]'}>• {t}</li>)}</ul>
                        <a href={p.path} target="_blank" rel="noreferrer" className="font-semibold text-accent">Open page ↗</a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
