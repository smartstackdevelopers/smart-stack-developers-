import { useState } from 'react';
import { del, post, put } from '../api';
import { Button, Card, Empty, Input, LoadError, Modal, PageHeader, Spinner, TextArea, fmtDate, useConfirm, useLoad, useToast } from '../ui';

export const PLACEHOLDERS = [['{{first_name|there}}', 'First name (or "there")'], ['{{name}}', 'Full name'], ['{{company|your team}}', 'Company (or "your team")'], ['{{website}}', 'Website']];

/* clickable placeholder chips that insert into a textarea or input */
export function Placeholders({ onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[12px] text-[#66758a]">Insert:</span>
      {PLACEHOLDERS.map(([p, label]) => (
        <button key={p} type="button" title={label} onClick={() => onPick(p)} className="rounded-md border border-[#d5dce6] bg-white px-2 py-0.5 font-mono text-[12px] text-[#0a5fb0] hover:border-accent">{p}</button>
      ))}
    </div>
  );
}

function Editor({ value, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }));
  async function save() {
    setBusy(true); setErr({});
    try { await (f.id ? put(`/marketing/templates/${f.id}`, f) : post('/marketing/templates', f)); toast('Template saved'); onSaved(); onClose(); }
    catch (e) { setErr(e.fields); toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={f.id ? 'Edit template' : 'New template'} size="max-w-2xl"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save template</Button></>}>
      <div className="grid gap-4">
        <Input label="Template name" value={f.name} onChange={set('name')} error={err.name} placeholder="e.g. First introduction" autoFocus />
        <Input label="Subject" value={f.subject} onChange={set('subject')} error={err.subject} max={200} />
        <TextArea label="Message" rows={12} value={f.body} onChange={set('body')} error={err.body} hint="Plain text. Leave a blank line between paragraphs. The company address and unsubscribe link are added automatically." />
        <Placeholders onPick={(p) => setF((o) => ({ ...o, body: `${o.body}${p}` }))} />
      </div>
    </Modal>
  );
}

const STARTER = {
  name: 'Introduction',
  subject: 'Quick idea for {{company|your team}}',
  body: `Hi {{first_name|there}},

I'm with Smart Stack Developers, a London team that builds websites, custom software and AI automation for growing businesses.

[One line on why you are writing to this company in particular.]

If it would help, I can share two or three ideas for {{company|your team}} on a 20-minute call, with no obligation.

Best regards,
[Your name]
Smart Stack Developers
https://smartstack-developers.vercel.app`,
};

export default function Templates() {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading, reload } = useLoad('/marketing/templates');
  const [edit, setEdit] = useState(null);
  const remove = async (t) => {
    if (!(await confirm({ title: `Delete "${t.name}"?`, text: 'Campaigns already made from it keep their text.', ok: 'Delete', danger: true }))) return;
    try { await del(`/marketing/templates/${t.id}`); toast('Template deleted'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <>
      <PageHeader title="Email templates" sub="Reusable messages to start campaigns from."
        actions={<Button variant="primary" icon="plus" onClick={() => setEdit({ name: '', subject: '', body: '' })}>New template</Button>} />
      {error ? <LoadError error={error} retry={reload} /> : loading && !data ? <div className="flex justify-center py-16 text-accent"><Spinner /></div> : !data.length ? (
        <Card><Empty icon="mail" title="No templates yet" action={<Button variant="primary" onClick={() => setEdit(STARTER)}>Start from an example</Button>}>Write a message once and reuse it for many campaigns.</Empty></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((t) => (
            <Card key={t.id}>
              <p className="text-[15px] font-semibold text-[#0f1f36]">{t.name}</p>
              <p className="mt-1 truncate text-[13px] text-[#3b4a5e]">{t.subject || <span className="text-[#98a4b3]">No subject</span>}</p>
              <p className="mt-2 line-clamp-3 text-[13px] whitespace-pre-line text-[#66758a]">{t.body}</p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#98a4b3]">Edited {fmtDate(t.updated_at)}</span>
                <span className="flex gap-1.5"><Button size="sm" icon="edit" onClick={() => setEdit(t)}>Edit</Button><Button size="sm" variant="ghost" icon="trash" onClick={() => remove(t)} aria-label={`Delete ${t.name}`} /></span>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && <Editor value={edit} onClose={() => setEdit(null)} onSaved={reload} />}
    </>
  );
}
