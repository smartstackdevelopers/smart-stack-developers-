import { useParams } from 'react-router-dom';
import ApplyForm from '../components/ApplyForm';
import Icon from '../components/Icon';
import JobList from '../components/JobList';
import Prose from '../components/Prose';
import { Crumbs } from '../components/Rich';
import { Badge, Btn } from '../components/ui';
import { useLive, useLiveItem } from '../data/live';
import NotFound, { PageLoading } from './NotFound';

const longDate = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

export default function JobPage() {
  const { slug } = useParams();
  const jobs = useLive('jobs');
  const [j, state] = useLiveItem('jobs', slug, jobs.find((x) => x.slug === slug));
  if (state === 'loading') return <PageLoading />;
  if (!j) return <NotFound />;

  const facts = [['pin', 'Location', j.location], ['globe', 'Work style', j.workType], ['clock', 'Type', j.employmentType], ['user', 'Experience', j.experience], ['coin', 'Salary', j.salary], ['file', 'Apply by', longDate(j.closesAt)]].filter(([, , v]) => v);
  const lists = [['What you will need', j.requirements], ['What you get', j.benefits]].filter(([, v]) => v?.length);

  return (
    <>
      <section className="bg-navy pt-[120px] pb-14 text-white lg:pt-[136px]">
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Careers', '/careers'], [j.title]]} />
          <div className="enter enter-1"><Badge>{j.department || 'Open role'}</Badge></div>
          <h1 className="enter enter-2 mt-3 max-w-[24ch] text-[clamp(2.2rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-[-1.5px]">{j.title}</h1>
          {j.summary && <p className="enter enter-3 mt-5 max-w-[62ch] text-[19px] leading-[30px] text-white/90">{j.summary}</p>}
          <dl className="enter enter-4 mt-8 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/15 pt-6">
            {facts.map(([ic, k, v]) => (
              <div key={k} className="flex items-center gap-2.5">
                <Icon name={ic} className="h-5 w-5 text-hl" />
                <div><dt className="font-body text-[12px] uppercase tracking-[1px] text-white/60">{k}</dt><dd className="text-[16px] font-semibold">{v}</dd></div>
              </div>
            ))}
          </dl>
          <Btn href="#apply" className="enter enter-4 mt-8" arrow>Apply for this role</Btn>
        </div>
      </section>

      <section className="py-[80px]">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
          <article className="min-w-0 max-w-[72ch]">
            {j.description && <Prose text={j.description} />}
            {lists.map(([h, items]) => (
              <div key={h} className="mt-10">
                <h2 className="mb-4 text-[clamp(1.5rem,2.3vw,1.9rem)] font-semibold leading-[1.25] text-black">{h}</h2>
                <ul className="grid gap-2.5">
                  {items.map((x) => <li key={x} className="flex items-start gap-3 text-[17px] leading-[27px] text-heading"><Icon name="check" className="mt-1 h-5 w-5 shrink-0 text-accent" strokeWidth={2} />{x}</li>)}
                </ul>
              </div>
            ))}
          </article>
          <aside className="h-fit rounded-xl bg-soft p-6 lg:sticky lg:top-28">
            <p className="font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">How hiring works</p>
            <ol className="mt-3 grid gap-3 text-[15px] leading-[22px] text-heading">
              <li><b>1. Apply.</b> CV, links and a short note.</li>
              <li><b>2. Review.</b> A person reads it within five business days.</li>
              <li><b>3. Intro call.</b> 20 minutes on your craft and availability.</li>
              <li><b>4. Paid trial.</b> Strong fits get a short paid task.</li>
            </ol>
          </aside>
        </div>
      </section>

      <section id="apply" className="scroll-mt-20 bg-band py-[80px] text-white">
        <div className="wrap max-w-[860px]!"><ApplyForm job={j.slug} jobTitle={j.title} /></div>
      </section>

      {jobs.length > 1 && (
        <section className="py-[80px]">
          <div className="wrap">
            <h2 className="h-sec mb-[30px] text-black">Other Open Roles</h2>
            <JobList jobs={jobs} exclude={j.slug} />
          </div>
        </section>
      )}
    </>
  );
}
