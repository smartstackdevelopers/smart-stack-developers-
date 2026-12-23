/* Building blocks for the admin screens: buttons, fields, tables, dialogs, toasts, charts. */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../components/Icon';
import { get } from './api';

/* ---------- formatting ---------- */
// a plain calendar day ('2026-12-31') is shown as that day wherever the browser is
export const fmtDate = (d) => (!d ? '' : /^\d{4}-\d{2}-\d{2}$/.test(d)
  ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export function timeAgo(d) {
  if (!d) return '';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24); if (days < 30) return `${days} d ago`;
  return fmtDate(d);
}
export const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('') || '?';

/* ---------- data loading ---------- */
export function useLoad(path, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let on = true;
    set((s) => ({ ...s, loading: true, error: null }));
    get(path).then((data) => on && set({ data, error: null, loading: false }))
      .catch((error) => on && set({ data: null, error, loading: false }));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, ...deps]);
  return { ...state, reload: () => setTick((t) => t + 1), setData: (data) => set((s) => ({ ...s, data: typeof data === 'function' ? data(s.data) : data })) };
}

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, text, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[80] grid gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-lg px-4 py-3 text-[14px] font-medium text-white shadow-lg ${t.tone === 'error' ? 'bg-[#c0392b]' : 'bg-[#0f2a4f]'}`}>
            <Icon name={t.tone === 'error' ? 'x' : 'check'} className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} />{t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- buttons ---------- */
const BTN = {
  primary: 'bg-accent text-white hover:bg-[#0969c3] border-accent',
  secondary: 'bg-white text-[#1d2b3f] border-[#d5dce6] hover:bg-[#f3f6fa]',
  danger: 'bg-white text-[#c0392b] border-[#efc4bf] hover:bg-[#fdf1ef]',
  ghost: 'bg-transparent text-[#3b4a5e] border-transparent hover:bg-[#eef2f7]',
};
export function Button({ variant = 'secondary', size = 'md', icon, loading, className = '', children, ...rest }) {
  const sz = size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-[14px]';
  return (
    <button type="button" disabled={loading || rest.disabled} className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${BTN[variant]} ${sz} ${className}`} {...rest}>
      {loading ? <Spinner className="h-4 w-4" /> : icon && <Icon name={icon} className="h-4 w-4" strokeWidth={2} />}
      {children}
    </button>
  );
}
export const Spinner = ({ className = 'h-5 w-5' }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" /><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
);

/* ---------- fields ---------- */
const INPUT = 'w-full rounded-lg border border-[#d5dce6] bg-white px-3 py-2 text-[14px] text-[#1d2b3f] outline-none transition-[border-color,box-shadow] placeholder:text-[#98a4b3] focus:border-accent focus:ring-3 focus:ring-accent/15 aria-[invalid=true]:border-[#d9534f] disabled:bg-[#f5f7fa]';
export function Field({ label, hint, error, count, max, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold text-[#3b4a5e]">{label}</span>
          {max ? <span className={`text-[12px] ${count > max ? 'text-[#c0392b]' : 'text-[#98a4b3]'}`}>{count}/{max}</span> : null}
        </div>
      )}
      {children}
      {error ? <p className="mt-1 text-[12px] font-medium text-[#c0392b]">{error}</p> : hint ? <p className="mt-1 text-[12px] text-[#7a8798]">{hint}</p> : null}
    </div>
  );
}
function useFieldId(id) { const auto = useId(); return id || auto; }
export function Input({ label, hint, error, max, className, value, ...rest }) {
  const id = useFieldId(rest.id);
  return (
    <Field label={label && <label htmlFor={id}>{label}</label>} hint={hint} error={error} max={max} count={String(value ?? '').length} className={className}>
      <input id={id} value={value ?? ''} aria-invalid={!!error} className={INPUT} {...rest} />
    </Field>
  );
}
export function TextArea({ label, hint, error, max, className, value, rows = 4, ...rest }) {
  const id = useFieldId(rest.id);
  return (
    <Field label={label && <label htmlFor={id}>{label}</label>} hint={hint} error={error} max={max} count={String(value ?? '').length} className={className}>
      <textarea id={id} rows={rows} value={value ?? ''} aria-invalid={!!error} className={`${INPUT} leading-[1.55]`} {...rest} />
    </Field>
  );
}
export function Select({ label, hint, error, options, className, ...rest }) {
  const id = useFieldId(rest.id);
  return (
    <Field label={label && <label htmlFor={id}>{label}</label>} hint={hint} error={error} className={className}>
      <select id={id} aria-invalid={!!error} className={`${INPUT} cursor-pointer pr-8`} {...rest}>
        {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
      </select>
    </Field>
  );
}
export function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <span className="relative mt-0.5 inline-flex">
        <input type="checkbox" className="peer sr-only" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-[#cfd7e2] transition-colors peer-checked:bg-accent peer-focus-visible:ring-3 peer-focus-visible:ring-accent/30" />
        <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
      <span><span className="block text-[14px] font-semibold text-[#1d2b3f]">{label}</span>{hint && <span className="block text-[12px] text-[#7a8798]">{hint}</span>}</span>
    </label>
  );
}
export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  const [v, setV] = useState(value || '');
  useEffect(() => { const t = setTimeout(() => v !== (value || '') && onChange(v), 300); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#98a4b3]" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className={`${INPUT} pl-9`} type="search" />
    </label>
  );
}

/* ---------- layout pieces ---------- */
export function PageHeader({ title, sub, actions, back }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back}
        <h1 className="text-[24px] font-bold leading-tight tracking-[-0.4px] text-[#0f1f36]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-[#66758a]">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export const Card = ({ title, actions, className = '', pad = true, children }) => (
  <section className={`rounded-xl border border-[#e3e8ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,.04)] ${className}`}>
    {(title || actions) && (
      <header className="flex items-center justify-between gap-3 border-b border-[#eef1f5] px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-[#0f1f36]">{title}</h2>{actions}
      </header>
    )}
    <div className={pad ? 'p-5' : ''}>{children}</div>
  </section>
);

const TONES = {
  gray: 'bg-[#eef1f5] text-[#4a5668]', blue: 'bg-[#e6f1fc] text-[#0a5fb0]', green: 'bg-[#e5f6ec] text-[#1b7a43]',
  amber: 'bg-[#fff3dc] text-[#8a5a00]', red: 'bg-[#fde9e7] text-[#b0352a]', violet: 'bg-[#efeafd] text-[#5b3fc4]', teal: 'bg-[#e1f5f4] text-[#0d766e]',
};
export const STATUS_TONE = {
  new: 'blue', contacted: 'violet', qualified: 'teal', proposal: 'amber', won: 'green', lost: 'gray', spam: 'red',
  screening: 'violet', interview: 'teal', offer: 'amber', hired: 'green', rejected: 'gray',
  draft: 'gray', open: 'green', closed: 'red', published: 'green', archived: 'gray', live: 'green', demo: 'blue',
  sent: 'blue', accepted: 'green', declined: 'red', paid: 'green', void: 'gray', overdue: 'red',
  confirmed: 'blue', cancelled: 'gray', done: 'green', no_show: 'red', scheduled: 'blue',
  invited: 'gray', pending: 'amber', approved: 'green', planning: 'violet', in_progress: 'blue', review: 'amber', on_hold: 'gray',
};
export const Badge = ({ tone, status, children }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap capitalize ${TONES[tone || STATUS_TONE[status] || 'gray']}`}>{children ?? status}</span>
);
export const Avatar = ({ name, size = 'h-8 w-8 text-[12px]' }) => (
  <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#dbe8f7] font-bold text-[#0a4f94] ${size}`} aria-hidden="true">{initials(name)}</span>
);

export function Empty({ icon = 'file', title, children, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#eef3f9] text-accent"><Icon name={icon} className="h-6 w-6" /></span>
      <p className="mt-4 text-[15px] font-semibold text-[#0f1f36]">{title}</p>
      {children && <p className="mt-1 max-w-sm text-[14px] text-[#66758a]">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function LoadError({ error, retry }) {
  return <Empty icon="x" title="Could not load this" action={retry && <Button onClick={retry} icon="refresh">Try again</Button>}>{error?.message}</Empty>;
}

/* ---------- table ---------- */
export function Table({ columns, rows, onRow, loading, empty, rowKey = 'id' }) {
  if (loading && !rows) return <div className="flex justify-center py-16 text-accent"><Spinner className="h-7 w-7" /></div>;
  if (!rows?.length) return empty || <Empty title="Nothing here yet" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-[#eef1f5] bg-[#fafbfd]">
            {columns.map((c) => <th key={c.key} scope="col" className={`px-4 py-2.5 text-[12px] font-semibold tracking-[.3px] text-[#66758a] uppercase ${c.className || ''}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody className={loading ? 'opacity-60' : ''}>
          {rows.map((r) => (
            <tr key={r[rowKey]} onClick={onRow ? () => onRow(r) : undefined} className={`border-b border-[#f1f4f8] last:border-0 ${onRow ? 'cursor-pointer hover:bg-[#f7faff]' : ''}`}>
              {columns.map((c) => <td key={c.key} className={`px-4 py-3 align-middle text-[#24324a] ${c.className || ''}`}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Pager({ page, size, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#eef1f5] px-4 py-3 text-[13px] text-[#66758a]">
      <span>{(page - 1) * size + 1}–{Math.min(total, page * size)} of {total}</span>
      <div className="flex gap-2">
        <Button size="sm" icon="left" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <Icon name="right" className="h-4 w-4" strokeWidth={2} /></Button>
      </div>
    </div>
  );
}
/* status filter pills with counts */
export function Tabs({ items, value, onChange }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
      {items.map(([v, label, n]) => (
        <button key={v} role="tab" aria-selected={value === v} type="button" onClick={() => onChange(v)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${value === v ? 'border-accent bg-accent text-white' : 'border-[#d5dce6] bg-white text-[#3b4a5e] hover:border-accent hover:text-accent'}`}>
          {label}{n != null && <span className={`rounded-full px-1.5 text-[11px] ${value === v ? 'bg-white/25' : 'bg-[#eef1f5]'}`}>{n}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- dialogs ---------- */
function useLockScroll(open) {
  useEffect(() => { if (!open) return undefined; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, [open]);
}
function useEsc(open, onClose) {
  useEffect(() => { if (!open) return undefined; const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
}
export function Drawer({ open, onClose, title, children, footer, wide }) {
  useLockScroll(open); useEsc(open, onClose);
  const ref = useRef(null);
  useEffect(() => { if (open) ref.current?.focus(); }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-[#0b1a33]/40" onClick={onClose} />
      <aside ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`absolute top-0 right-0 flex h-full w-full flex-col bg-white shadow-2xl outline-none ${wide ? 'max-w-[760px]' : 'max-w-[560px]'}`}>
        <header className="flex items-center justify-between gap-3 border-b border-[#eef1f5] px-5 py-4">
          <h2 className="min-w-0 truncate text-[17px] font-bold text-[#0f1f36]">{title}</h2>
          <Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="Close" />
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-[#eef1f5] px-5 py-3">{footer}</footer>}
      </aside>
    </div>, document.body);
}
export function Modal({ open, onClose, title, children, footer, size = 'max-w-lg' }) {
  useLockScroll(open); useEsc(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#0b1a33]/45" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative flex max-h-[90vh] w-full flex-col rounded-xl bg-white shadow-2xl ${size}`}>
        <header className="flex items-center justify-between border-b border-[#eef1f5] px-5 py-4">
          <h2 className="text-[17px] font-bold text-[#0f1f36]">{title}</h2>
          <Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label="Close" />
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-[#eef1f5] px-5 py-3">{footer}</footer>}
      </div>
    </div>, document.body);
}

const ConfirmCtx = createContext(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setAsk({ ...opts, resolve })), []);
  const close = (v) => { ask?.resolve(v); setAsk(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!ask} onClose={() => close(false)} title={ask?.title || 'Are you sure?'} size="max-w-md"
        footer={<><Button onClick={() => close(false)}>Cancel</Button><Button variant={ask?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{ask?.ok || 'Confirm'}</Button></>}>
        <p className="text-[14px] leading-[1.6] text-[#3b4a5e]">{ask?.text}</p>
      </Modal>
    </ConfirmCtx.Provider>
  );
}

/* ---------- small charts (SVG, no library) ---------- */
export function BarChart({ data, height = 140, color = '#0a76db', label }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const w = 100 / data.length;
  return (
    <figure>
      <svg viewBox={`0 0 100 ${height / 3}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={label}>
        {data.map((d, i) => {
          const h = (d.n / max) * (height / 3 - 2);
          return <rect key={d.day || i} x={i * w + w * 0.15} y={height / 3 - h} width={w * 0.7} height={Math.max(h, d.n ? 0.6 : 0.25)} rx="0.6" fill={d.n ? color : '#dfe6ee'}><title>{`${fmtDate(d.day)}: ${d.n}`}</title></rect>;
        })}
      </svg>
      <figcaption className="mt-2 flex justify-between text-[11px] text-[#98a4b3]"><span>{fmtDate(data[0]?.day)}</span><span>{fmtDate(data[data.length - 1]?.day)}</span></figcaption>
    </figure>
  );
}
export function HBars({ items, color = '#0a76db' }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  if (!items.length) return <p className="py-6 text-center text-[13px] text-[#98a4b3]">No data yet</p>;
  return (
    <ul className="grid gap-2.5">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1 flex justify-between text-[13px]"><span className="text-[#3b4a5e] capitalize">{i.label}</span><span className="font-semibold text-[#0f1f36]">{i.n}</span></div>
          <div className="h-2 rounded-full bg-[#eef1f5]"><div className="h-2 rounded-full" style={{ width: `${(i.n / max) * 100}%`, background: i.color || color }} /></div>
        </li>
      ))}
    </ul>
  );
}
