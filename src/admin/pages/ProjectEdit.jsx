import { EditorFrame, GalleryField, ImageField, ListField, TextEditor, useRecord } from '../editing';
import { Button, Card, Input, Select, TextArea } from '../ui';

const BLANK = {
  title: '', slug: '', industry: '', tags: [], kind: 'demo', year: new Date().getFullYear(), cover: null, live_url: '', video_url: '',
  summary: '', challenge: '', solution: '', results: [], gallery: [], status: 'published', sort: 0,
};

export default function ProjectEdit() {
  const rec = useRecord('projects', BLANK, 'Project');
  const { form: f, set, errors: e } = rec;
  return (
    <EditorFrame rec={rec} section="projects" label="Project" viewUrl={f?.status === 'published' ? `/success-stories/${f.slug}` : null}
      actions={f && <Button variant="primary" loading={rec.busy} onClick={() => rec.save()}>Save</Button>}
      main={f && <>
        <Card>
          <div className="grid gap-4">
            <Input label="Project name" value={f.title} onChange={set('title')} error={e.title} max={160} hint='Tip: "Name: what it is", e.g. "CareFlow: Home Care Scheduling"' />
            <TextArea label="Summary" rows={3} value={f.summary} onChange={set('summary')} error={e.summary} max={600} hint="Shown on the project card and at the top of its page" />
          </div>
        </Card>
        <Card title="Case study">
          <div className="grid gap-5">
            <TextEditor label="The challenge" value={f.challenge} onChange={set('challenge')} error={e.challenge} rows={6} max={5000} />
            <TextEditor label="What we built" value={f.solution} onChange={set('solution')} error={e.solution} rows={8} max={5000} />
            <ListField label={f.kind === 'live' ? 'Results' : 'What it does'} value={f.results} onChange={set('results')} max={12} error={e.results}
              hint="Only real, checkable results. Leave empty rather than guessing numbers." placeholder="e.g. Online bookings replaced phone-only booking" />
          </div>
        </Card>
        <Card title="Screens and video">
          <div className="grid gap-5">
            <GalleryField value={f.gallery} onChange={set('gallery')} />
            <Input label="Demo video link" value={f.video_url} onChange={set('video_url')} error={e.video_url} placeholder="https://www.youtube.com/watch?v=… or Vimeo, or a direct .mp4 link" hint="YouTube and Vimeo links play inside the page" />
          </div>
        </Card>
      </>}
      side={f && <>
        <Card title="Publishing">
          <div className="grid gap-4">
            <Select label="Status" value={f.status} onChange={set('status')} options={[['published', 'Published'], ['draft', 'Draft (hidden)']]} />
            <Input label="Sort number" type="number" value={f.sort} onChange={(ev) => set('sort')(ev.target.value === '' ? 0 : Number(ev.target.value))} error={e.sort} hint="Lower numbers are shown first" />
            <Input label="Link name" value={f.slug} onChange={set('slug')} error={e.slug} hint={`/success-stories/${f.slug || 'made-from-the-name'}`} />
          </div>
        </Card>
        <Card title="Cover"><ImageField value={f.cover} onChange={set('cover')} error={e.cover} /></Card>
        <Card title="Details">
          <div className="grid gap-4">
            <Select label="Type" value={f.kind} onChange={set('kind')} options={[['demo', 'Product demo'], ['live', 'Live client site']]} />
            <Input label="Live site link" value={f.live_url} onChange={set('live_url')} error={e.live_url} placeholder="https://" hint="Adds a Visit button on the page" />
            <Input label="Industry" value={f.industry} onChange={set('industry')} placeholder="Healthcare" />
            <Input label="Year" type="number" value={f.year ?? ''} onChange={(ev) => set('year')(ev.target.value === '' ? null : Number(ev.target.value))} error={e.year} />
            <ListField label="Services and tech" value={f.tags} onChange={set('tags')} max={10} placeholder="e.g. Web Development" />
          </div>
        </Card>
      </>}
    />
  );
}
