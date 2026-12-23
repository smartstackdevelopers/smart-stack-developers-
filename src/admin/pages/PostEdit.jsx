import { SERVICES } from '../../data/content';
import { EditorFrame, FaqField, ImageField, ListField, SearchPreview, TextEditor, useRecord } from '../editing';
import { SeoHelper, ShareKit } from '../postTools';
import { Button, Card, Input, Select, TextArea, Toggle } from '../ui';

const BLANK = {
  title: '', slug: '', kicker: 'Buyer Guide', topic: '', excerpt: '', cover: null, tags: [], service: null,
  seo_title: '', seo_desc: '', body: '', faqs: [], status: 'draft', featured: false, published_at: null, focus_kw: '', share_image: null,
};
const KICKERS = ['Buyer Guide', 'Featured Guide', 'Checklist', 'Article', 'News', 'Case Study'];

export default function PostEdit() {
  const rec = useRecord('posts', BLANK, 'Post');
  const { form: f, set, errors: e } = rec;
  return (
    <EditorFrame rec={rec} section="posts" label="Post" viewUrl={f?.status === 'published' ? `/insights/${f.slug}` : null}
      actions={f && <>
        {f.status !== 'published' && <Button variant="primary" loading={rec.busy} onClick={() => rec.save({ status: 'published' })}>Publish</Button>}
        <Button variant={f.status === 'published' ? 'primary' : 'secondary'} loading={rec.busy} onClick={() => rec.save()}>{f.status === 'published' ? 'Update' : 'Save draft'}</Button>
      </>}
      main={f && <>
        <Card>
          <div className="grid gap-4">
            <Input label="Title" value={f.title} onChange={set('title')} error={e.title} max={160} placeholder="e.g. How much does a business website cost in the UK?" />
            <TextArea label="Excerpt" rows={2} value={f.excerpt} onChange={set('excerpt')} error={e.excerpt} max={400} hint="Shown on the post card and as the search description if you leave the SEO description empty" />
            <TextEditor label="Article" value={f.body} onChange={set('body')} error={e.body} rows={22} />
          </div>
        </Card>
        <Card title="Questions and answers" actions={<span className="text-[12px] text-[#7a8798]">Shown at the end and sent to Google as FAQ data</span>}>
          <FaqField value={f.faqs} onChange={set('faqs')} />
        </Card>
        <Card title="Search engines">
          <div className="grid gap-4">
            <SearchPreview title={f.seo_title || f.title} desc={f.seo_desc || f.excerpt} path={`/insights/${f.slug || '…'}`} />
            <Input label="SEO title" value={f.seo_title} onChange={set('seo_title')} error={e.seo_title} max={90} hint="About 50–60 characters works best. Empty = the post title." />
            <TextArea label="SEO description" rows={2} value={f.seo_desc} onChange={set('seo_desc')} error={e.seo_desc} max={200} hint="About 140–160 characters. Empty = the excerpt." />
          </div>
        </Card>
      </>}
      side={f && <>
        <Card title="Publishing">
          <div className="grid gap-4">
            <Select label="Status" value={f.status} onChange={set('status')} options={[['draft', 'Draft (hidden)'], ['published', 'Published'], ['archived', 'Archived (hidden)']]} />
            <Input label="Publish date" type="date" value={f.published_at || ''} onChange={(ev) => set('published_at')(ev.target.value || null)} error={e.published_at} hint="Filled in when first published" />
            <Toggle label="Feature on the Insights page" hint="Shown large at the top" checked={f.featured} onChange={set('featured')} />
            <Input label="Link name" value={f.slug} onChange={set('slug')} error={e.slug} hint={`/insights/${f.slug || 'made-from-the-title'}`} />
          </div>
        </Card>
        <SeoHelper f={f} set={set} />
        <Card title="Cover"><ImageField value={f.cover} onChange={set('cover')} error={e.cover} /></Card>
        <ShareKit f={f} set={set} published={rec.saved?.status === 'published'} />
        <Card title="Organise">
          <div className="grid gap-4">
            <Select label="Label" value={f.kicker} onChange={set('kicker')} options={KICKERS} />
            <Input label="Topic" value={f.topic} onChange={set('topic')} placeholder="e.g. Website Cost" hint="Used for the topic filter" />
            <Select label="Related service" value={f.service || ''} onChange={(ev) => set('service')(ev.target.value || null)} options={[['', 'None'], ...SERVICES.map((s) => [s.id, s.short || s.t])]} />
            <ListField label="Tags" value={f.tags} onChange={set('tags')} max={10} placeholder="Add a tag" />
          </div>
        </Card>
      </>}
    />
  );
}
