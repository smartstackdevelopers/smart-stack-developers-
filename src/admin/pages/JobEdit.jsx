import { EditorFrame, ListField, TextEditor, useRecord } from '../editing';
import { Button, Card, Input, Select, TextArea } from '../ui';

const BLANK = {
  title: '', slug: '', department: '', location: 'London, UK', work_type: 'Remote', employment_type: 'Full-time', experience: '', salary: '',
  summary: '', description: '', requirements: [], benefits: [], status: 'draft', closes_at: null,
};

export default function JobEdit() {
  const rec = useRecord('jobs', BLANK, 'Job post');
  const { form: f, set, errors: e } = rec;
  return (
    <EditorFrame rec={rec} section="jobs" label="Job post" viewUrl={f?.status === 'open' ? `/careers/${f.slug}` : null}
      actions={f && <>
        {f.status !== 'open' && <Button variant="primary" loading={rec.busy} onClick={() => rec.save({ status: 'open' })}>Save and open</Button>}
        <Button variant={f.status === 'open' ? 'primary' : 'secondary'} loading={rec.busy} onClick={() => rec.save()}>Save</Button>
      </>}
      main={f && <>
        <Card title="The role">
          <div className="grid gap-4">
            <Input label="Job title" value={f.title} onChange={set('title')} error={e.title} max={120} placeholder="e.g. Senior React Developer" />
            <TextArea label="Short summary" rows={2} value={f.summary} onChange={set('summary')} error={e.summary} max={400} hint="One or two sentences, shown in the jobs list and search results" />
            <TextEditor label="Full description" value={f.description} onChange={set('description')} error={e.description} rows={14} />
          </div>
        </Card>
        <Card title="Requirements and benefits">
          <div className="grid gap-6 lg:grid-cols-2">
            <ListField label="What they will need" value={f.requirements} onChange={set('requirements')} placeholder="e.g. 5+ years with React" error={e.requirements} />
            <ListField label="What they get" value={f.benefits} onChange={set('benefits')} placeholder="e.g. Remote-first, flexible hours" error={e.benefits} />
          </div>
        </Card>
      </>}
      side={f && <>
        <Card title="Publishing">
          <div className="grid gap-4">
            <Select label="Status" value={f.status} onChange={set('status')} options={[['draft', 'Draft (hidden)'], ['open', 'Open (taking applications)'], ['closed', 'Closed']]} />
            <Input label="Closing date" type="date" value={f.closes_at || ''} onChange={(ev) => set('closes_at')(ev.target.value || null)} error={e.closes_at} hint="Optional. After this date the role stops taking applications." />
            <Input label="Link name" value={f.slug} onChange={set('slug')} error={e.slug} hint={`/careers/${f.slug || 'made-from-the-title'}`} />
          </div>
        </Card>
        <Card title="Details">
          <div className="grid gap-4">
            <Input label="Department" value={f.department} onChange={set('department')} placeholder="Engineering" />
            <Input label="Location" value={f.location} onChange={set('location')} />
            <Select label="Work style" value={f.work_type} onChange={set('work_type')} options={['Remote', 'Hybrid', 'On-site']} />
            <Select label="Contract" value={f.employment_type} onChange={set('employment_type')} options={['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship']} />
            <Input label="Experience" value={f.experience} onChange={set('experience')} placeholder="5+ years" />
            <Input label="Salary or rate" value={f.salary} onChange={set('salary')} placeholder="£60,000–£75,000 or Competitive" />
          </div>
        </Card>
      </>}
    />
  );
}
