import { useRef, useState } from 'react';
import Icon from '../../components/Icon';
import { del, upload } from '../api';
import { Button, Card, Empty, LoadError, Pager, PageHeader, Spinner, fmtDate, useConfirm, useLoad, useToast } from '../ui';

const kb = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export default function Media() {
  const toast = useToast();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const file = useRef(null);
  const { data, error, loading, reload } = useLoad(`/media?page=${page}&size=48`);

  async function send(files) {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setBusy(list.length);
    let ok = 0;
    for (const f of list) {
      try { await upload('/media', f); ok += 1; } catch (e) { toast(`${f.name}: ${e.message}`, 'error'); }
      setBusy((n) => n - 1);
    }
    if (ok) toast(`${ok} image${ok > 1 ? 's' : ''} uploaded`);
    reload();
  }
  const copy = async (m) => {
    try { await navigator.clipboard.writeText(m.url); toast('Image address copied'); } catch { toast(m.url); }
  };
  const remove = async (m) => {
    if (!(await confirm({ title: 'Delete this image?', text: `${m.original_name} will be deleted. Any post or project still using it will show no picture.`, ok: 'Delete', danger: true }))) return;
    try { await del(`/media/${m.id}`); toast('Image deleted'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Media library" sub="Images for posts, projects and pages. Uploads are converted to WebP and resized for speed."
        actions={<Button variant="primary" icon="upload" loading={busy > 0} onClick={() => file.current?.click()}>{busy ? `Uploading ${busy}…` : 'Upload images'}</Button>} />
      <input ref={file} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => { send(e.target.files); e.target.value = ''; }} />
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files); }}
        className={`mb-5 flex items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-[14px] transition-colors ${drag ? 'border-accent bg-[#eaf3fd] text-accent' : 'border-[#d5dce6] text-[#66758a]'}`}>
        <Icon name="upload" className="h-5 w-5" />Drop images here to upload (up to 8 MB each)
      </div>
      <Card pad={false}>
        {error ? <LoadError error={error} retry={reload} /> : loading && !data ? <div className="flex justify-center py-16 text-accent"><Spinner /></div> : !data?.rows.length ? (
          <Empty icon="image" title="No images yet">Upload screenshots and photos here, then pick them in any editor.</Empty>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {data.rows.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-lg border border-[#e3e8ef]">
                  <a href={m.url} target="_blank" rel="noopener"><img src={m.url} alt={m.original_name} loading="lazy" className="aspect-[4/3] w-full bg-[#f4f6fa] object-cover" /></a>
                  <div className="p-2.5">
                    <p className="truncate text-[12px] font-semibold" title={m.original_name}>{m.original_name}</p>
                    <p className="text-[11px] text-[#98a4b3]">{m.width}×{m.height} · {kb(m.size)} · {fmtDate(m.created_at)}</p>
                    <div className="mt-2 flex gap-1">
                      <Button size="sm" icon="copy" onClick={() => copy(m)}>Copy link</Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(m)} aria-label={`Delete ${m.original_name}`}><Icon name="trash" className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Pager page={data.page} size={data.size} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
