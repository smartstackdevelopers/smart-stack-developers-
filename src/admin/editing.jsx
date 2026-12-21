/* Shared pieces for the content editors: load/save a record, list and FAQ fields,
   image picker (media library), and the text editor with live preview. */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Prose from '../components/Prose';
import { U } from '../data/content';
import { del, get, post, put, upload } from './api';
import { Badge, Button, Card, Field, Input, LoadError, Modal, PageHeader, Spinner, TextArea, fmtDateTime, useConfirm, useLoad, useToast } from './ui';

/* Loads /section/:id (or starts empty for "new"), tracks changes, saves and deletes. */
export function useRecord(section, blank, label) {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState(isNew ? blank : null);
  const [saved, setSaved] = useState(isNew ? null : undefined);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isNew) { setForm(blank); setSaved(null); return; }
    get(`/${section}/${id}`).then((r) => { setForm(r); setSaved(r); }).catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const dirty = !!form && JSON.stringify(pick(form, blank)) !== JSON.stringify(saved ? pick(saved, blank) : blank);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v && v.target ? (v.target.type === 'checkbox' ? v.target.checked : v.target.value) : v }));

  async function save(extra = {}) {
    setBusy(true); setErrors({});
    const body = { ...pick(form, blank), ...extra };
    try {
      const r = isNew ? await post(`/${section}`, body) : await put(`/${section}/${id}`, body);
      setForm(r); setSaved(r);
      toast(`${label} saved`);
      if (isNew) nav(`/admin/${section}/${r.id}`, { replace: true });
      return r;
    } catch (e) {
      setErrors(e.fields || {});
      toast(e.message, 'error');
      return null;
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!(await confirm({ title: `Delete this ${label.toLowerCase()}?`, text: `"${form.title}" will be removed from the admin and the website. This cannot be undone.`, ok: 'Delete', danger: true }))) return;
    try { await del(`/${section}/${id}`); toast(`${label} deleted`); nav(`/admin/${section}`); } catch (e) { toast(e.message, 'error'); }
  }
  return { id, isNew, form, set, save, remove, busy, errors, dirty, error, saved };
}
const pick = (o, blank) => Object.fromEntries(Object.keys(blank).map((k) => [k, o?.[k] ?? blank[k]]));

/* page frame for an editor: header with back link and actions, then a main column and a side column */
export function EditorFrame({ rec, section, label, viewUrl, actions, main, side }) {
  if (rec.error) return <LoadError error={rec.error} />;
  if (!rec.form) return <div className="flex justify-center py-24 text-accent"><Spinner className="h-7 w-7" /></div>;
  return (
    <>
      <PageHeader
        back={<Link to={`/admin/${section}`} className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#66758a] hover:text-accent"><Icon name="left" className="h-4 w-4" />All {label.toLowerCase()}s</Link>}
        title={rec.isNew ? `New ${label.toLowerCase()}` : rec.form.title || `Untitled ${label.toLowerCase()}`}
        sub={rec.saved?.updated_at ? <>Last saved {fmtDateTime(rec.saved.updated_at)}{rec.dirty && <span className="ml-2 font-semibold text-[#b26b00]">· Unsaved changes</span>}</> : rec.dirty ? 'Not saved yet' : null}
        actions={<>
          {viewUrl && !rec.isNew && <a href={viewUrl} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#d5dce6] bg-white px-4 text-[14px] font-semibold hover:bg-[#f3f6fa]"><Icon name="ext" className="h-4 w-4" />View on site</a>}
          {actions}
        </>}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-6">{main}</div>
        <div className="grid content-start gap-6">
          {side}
          {!rec.isNew && <Button variant="danger" icon="trash" onClick={rec.remove}>Delete {label.toLowerCase()}</Button>}
        </div>
      </div>
    </>
  );
}

/* a list of short lines (requirements, results, tags) */
export function ListField({ label, hint, value, onChange, placeholder, max = 30, error }) {
  const list = value || [];
  const [draft, setDraft] = useState('');
  const add = () => { const v = draft.trim(); if (!v || list.length >= max) return; onChange([...list, v]); setDraft(''); };
  const move = (i, d) => { const l = [...list]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; onChange(l); };
  return (
    <Field label={label} hint={hint} error={error}>
      <ul className="mb-2 grid gap-1.5">
        {list.map((x, i) => (
          <li key={`${i}-${x}`} className="flex items-center gap-2 rounded-lg border border-[#e3e8ef] bg-[#fafbfd] py-1 pr-1 pl-3">
            <input value={x} onChange={(e) => onChange(list.map((y, k) => (k === i ? e.target.value : y)))} aria-label={`${label} ${i + 1}`} className="min-w-0 flex-1 bg-transparent py-1 text-[14px] outline-none" />
            <Button variant="ghost" size="sm" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}><Icon name="up" className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === list.length - 1}><Icon name="down" className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => onChange(list.filter((_, k) => k !== i))} aria-label="Remove"><Icon name="x" className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder={placeholder || 'Type and press Enter'}
          className="w-full rounded-lg border border-[#d5dce6] px-3 py-2 text-[14px] outline-none focus:border-accent" aria-label={`Add to ${label}`} />
        <Button onClick={add} icon="plus" disabled={!draft.trim() || list.length >= max}>Add</Button>
      </div>
    </Field>
  );
}

/* questions and answers, stored as [[q, a], ...] */
export function FaqField({ value, onChange }) {
  const list = value || [];
  const upd = (i, k, v) => onChange(list.map((p, j) => (j === i ? (k === 0 ? [v, p[1]] : [p[0], v]) : p)));
  return (
    <div className="grid gap-3">
      {list.map((p, i) => (
        <div key={i} className="grid gap-2 rounded-lg border border-[#e3e8ef] p-3">
          <div className="flex items-start gap-2">
            <Input className="flex-1" label={`Question ${i + 1}`} value={p[0]} onChange={(e) => upd(i, 0, e.target.value)} />
            <Button variant="ghost" size="sm" className="mt-6" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label="Remove question"><Icon name="trash" className="h-4 w-4" /></Button>
          </div>
          <TextArea label="Answer" rows={3} value={p[1]} onChange={(e) => upd(i, 1, e.target.value)} />
        </div>
      ))}
      <Button icon="plus" onClick={() => onChange([...list, ['', '']])} className="w-fit">Add a question</Button>
    </div>
  );
}

/* choose from the media library, upload, or paste an address */
export function MediaPicker({ open, onClose, onPick }) {
  const toast = useToast();
  const { data, loading, reload } = useLoad(open ? '/media?size=60' : null);
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const [url, setUrl] = useState('');
  const up = async (f) => {
    if (!f) return;
    setBusy(true);
    try { const r = await upload('/media', f); toast('Image uploaded'); onPick(r.url); onClose(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); reload(); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Choose an image" size="max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" icon="upload" loading={busy} onClick={() => file.current?.click()}>Upload new</Button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => up(e.target.files?.[0])} />
        <span className="text-[12px] text-[#7a8798]">JPG, PNG or WebP up to 8 MB. Saved as WebP, max 2000px wide.</span>
      </div>
      {loading && !data ? <div className="flex justify-center py-10 text-accent"><Spinner /></div> : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {(data?.rows || []).map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { onPick(m.url); onClose(); }} className="group block w-full overflow-hidden rounded-lg border border-[#e3e8ef] hover:border-accent">
                <img src={m.url} alt={m.original_name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <span className="block truncate px-2 py-1 text-left text-[11px] text-[#66758a]">{m.original_name}</span>
              </button>
            </li>
          ))}
          {!data?.rows?.length && <li className="col-span-full py-8 text-center text-[13px] text-[#98a4b3]">No uploads yet.</li>}
        </ul>
      )}
      <div className="mt-5 flex gap-2 border-t border-[#eef1f5] pt-4">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Or paste an image address (https://… or /images/…)" className="w-full rounded-lg border border-[#d5dce6] px-3 py-2 text-[14px] outline-none focus:border-accent" aria-label="Image address" />
        <Button onClick={() => { if (url.trim()) { onPick(url.trim()); onClose(); setUrl(''); } }}>Use</Button>
      </div>
    </Modal>
  );
}
export function ImageField({ label = 'Cover image', value, onChange, error }) {
  const [open, setOpen] = useState(false);
  return (
    <Field label={label} error={error} hint="Shown on cards and at the top of the page">
      {value ? (
        <div className="overflow-hidden rounded-lg border border-[#e3e8ef]">
          <img src={U(value, 800)} alt="" className="aspect-[16/10] w-full object-cover" />
          <div className="flex gap-2 p-2"><Button size="sm" icon="image" onClick={() => setOpen(true)}>Change</Button><Button size="sm" variant="ghost" onClick={() => onChange(null)}>Remove</Button></div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#c5cfdc] text-[13px] font-semibold text-[#66758a] hover:border-accent hover:text-accent">
          <Icon name="image" className="h-7 w-7" />Choose an image
        </button>
      )}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={onChange} />
    </Field>
  );
}
export function GalleryField({ value, onChange }) {
  const list = value || [];
  const [open, setOpen] = useState(false);
  return (
    <Field label="Screens gallery" hint="Screenshots shown on the project page, in this order">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((src, i) => (
          <li key={`${i}-${src}`} className="group relative overflow-hidden rounded-lg border border-[#e3e8ef]">
            <img src={U(src, 600)} alt="" className="aspect-[4/3] w-full object-cover" />
            <div className="absolute top-1 right-1 flex gap-1">
              {i > 0 && <button type="button" onClick={() => { const l = [...list]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; onChange(l); }} className="rounded bg-white/90 p-1 shadow" aria-label="Move earlier"><Icon name="left" className="h-4 w-4" /></button>}
              <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} className="rounded bg-white/90 p-1 shadow" aria-label="Remove image"><Icon name="x" className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
        {list.length < 20 && (
          <li><button type="button" onClick={() => setOpen(true)} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#c5cfdc] text-[13px] font-semibold text-[#66758a] hover:border-accent hover:text-accent"><Icon name="plus" className="h-6 w-6" />Add screen</button></li>
        )}
      </ul>
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={(u) => onChange([...list, u])} />
    </Field>
  );
}

/* long text with a formatting help line, toolbar and a live preview */
const HELP = '## Heading · ### Smaller heading · - bullet · 1. numbered · [link text](https://…) · blank line = new paragraph';
export function TextEditor({ label, value, onChange, rows = 18, error, max }) {
  const [tab, setTab] = useState('write');
  const ref = useRef(null);
  const insert = (before, after = '', sample = '') => {
    const el = ref.current; if (!el) return;
    const s = el.selectionStart; const e = el.selectionEnd; const v = value || '';
    const sel = v.slice(s, e) || sample;
    const lineStart = before.endsWith(' ') && !after ? v.lastIndexOf('\n', s - 1) + 1 : s;
    const next = before.endsWith(' ') && !after ? v.slice(0, lineStart) + before + v.slice(lineStart) : v.slice(0, s) + before + sel + after + v.slice(e);
    onChange(next);
    requestAnimationFrame(() => { el.focus(); const p = s + before.length; el.setSelectionRange(p, p + (after ? sel.length : 0)); });
  };
  const words = String(value || '').split(/\s+/).filter(Boolean).length;
  return (
    <Field label={label} error={error} hint={`${HELP} · ${words} words, about ${Math.max(1, Math.round(words / 220))} min read`} max={max} count={String(value || '').length}>
      <div className="overflow-hidden rounded-lg border border-[#d5dce6] focus-within:border-accent">
        <div className="flex flex-wrap items-center gap-1 border-b border-[#eef1f5] bg-[#fafbfd] px-2 py-1.5">
          {[['write', 'Write'], ['preview', 'Preview']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-md px-3 py-1 text-[13px] font-semibold ${tab === k ? 'bg-white text-[#0f1f36] shadow-sm' : 'text-[#66758a]'}`}>{l}</button>
          ))}
          {tab === 'write' && (
            <span className="ml-auto flex gap-1">
              {[['H2', () => insert('## ')], ['H3', () => insert('### ')], ['• List', () => insert('- ')], ['1. List', () => insert('1. ')], ['Link', () => insert('[', '](https://)', 'link text')]].map(([l, fn]) => (
                <button key={l} type="button" onClick={fn} className="rounded-md px-2 py-1 text-[12px] font-semibold text-[#3b4a5e] hover:bg-white">{l}</button>
              ))}
            </span>
          )}
        </div>
        {tab === 'write'
          ? <textarea ref={ref} rows={rows} value={value || ''} onChange={(e) => onChange(e.target.value)} aria-label={label} className="block w-full resize-y px-4 py-3 font-mono text-[13.5px] leading-[1.7] text-[#1d2b3f] outline-none" />
          : <div className="max-h-[70vh] min-h-[300px] overflow-y-auto bg-white px-6 py-4 font-sans">{value ? <Prose text={value} /> : <p className="text-[14px] text-[#98a4b3]">Nothing to preview yet.</p>}</div>}
      </div>
    </Field>
  );
}

/* how the page may look in Google results */
export function SearchPreview({ title, desc, path }) {
  return (
    <div className="rounded-lg border border-[#e3e8ef] bg-white p-4">
      <p className="truncate text-[12px] text-[#4d5156]">smartstack-developers.vercel.app{path}</p>
      <p className="mt-1 line-clamp-1 text-[18px] leading-[1.3] text-[#1a0dab]">{title || 'Page title'}</p>
      <p className="mt-1 line-clamp-2 text-[13px] leading-[1.5] text-[#4d5156]">{desc || 'Add a short description for search results.'}</p>
    </div>
  );
}

/* list pages: status filter, search, table, new button */
export { Badge, Card };
