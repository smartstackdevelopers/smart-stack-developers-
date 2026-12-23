/* Blog editor helpers: an SEO checklist for a focus keyword (no AI, plain rules) and a share
   kit: a 1200×630 picture drawn in the browser, a LinkedIn post draft and share links. */
import { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { SERVICES, U } from '../data/content';
import { upload } from './api';
import { Badge, Button, Card, Input, TextArea, useLoad, useToast } from './ui';

const SITE = typeof window !== 'undefined' ? window.location.origin : '';
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const has = (text, kw) => !!kw && norm(text).includes(kw);
const plain = (md) => String(md || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^#+\s*/gm, '').replace(/^[-*]\s+|^\d+\.\s+/gm, '');
const syllables = (w) => { const m = w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g); return Math.max(1, m ? m.length : 1); };
const STOP = new Set('the a an and or of to in for on with your you our we is are be how what why when this that it as at by from can do does will more most best uk'.split(' '));

/* Flesch reading ease: 60+ is plain English for most readers */
function readability(text) {
  const sentences = plain(text).split(/[.!?]+\s|\n{2,}/).filter((s) => s.trim().split(/\s+/).length > 2);
  const words = plain(text).split(/\s+/).filter((w) => /[a-z]/i.test(w));
  if (words.length < 50 || !sentences.length) return null;
  const syl = words.reduce((n, w) => n + syllables(w.replace(/[^a-z]/gi, '') || 'a'), 0);
  return Math.round(206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syl / words.length));
}

export function SeoHelper({ f, set }) {
  const posts = useLoad('/posts?size=100&status=published').data?.rows || [];
  const kw = norm(f.focus_kw);
  const r = useMemo(() => {
    const body = f.body || '';
    const words = plain(body).split(/\s+/).filter(Boolean).length;
    const first = plain(body.split(/\n{2,}/).find((p) => p.trim() && !p.trim().startsWith('#')) || '');
    const heads = body.split('\n').filter((l) => /^#{2,3}\s/.test(l)).join(' ');
    const title = f.seo_title || f.title;
    const desc = f.seo_desc || f.excerpt;
    const inner = (body.match(/\]\(\/(?!\/)/g) || []).length;
    const outer = (body.match(/\]\(https?:\/\//g) || []).length;
    const count = kw ? (norm(plain(body)).match(new RegExp(`\\b${kw.replace(/[-]/g, '\\-')}\\b`, 'g')) || []).length : 0;
    const density = words ? (count * kw.split(' ').length * 100) / words : 0;
    const ease = readability(body);
    const checks = [
      kw && [has(title, kw), 'Keyword in the SEO title'],
      kw && [has(desc, kw), 'Keyword in the description'],
      kw && [has(first, kw), 'Keyword in the first paragraph'],
      kw && [has(heads, kw), 'Keyword in a ## heading'],
      kw && [kw.split(' ').every((w) => STOP.has(w) || (f.slug || '').includes(w)), 'Keyword in the link name'],
      kw && [density > 0 && density <= 3, count ? `Keyword used ${count}× (${density.toFixed(1)}%)${density > 3 ? ': too often, reads as spam' : ''}` : 'Keyword not in the article yet'],
      [title.length >= 30 && title.length <= 60, `SEO title ${title.length} characters (30–60)`],
      [desc.length >= 120 && desc.length <= 160, `Description ${desc.length} characters (120–160)`],
      [words >= 600, `${words} words${words < 600 ? ' (600+ usually ranks better for guides)' : ''}`],
      [inner >= 2, `${inner} link${inner === 1 ? '' : 's'} to your own pages (aim for 2+)`],
      [outer >= 1, `${outer} link${outer === 1 ? '' : 's'} to trusted outside sources`],
      ease != null && [ease >= 50, `Reading ease ${ease}/100${ease < 50 ? ': use shorter sentences and words' : ' (plain English)'}`],
      [!!f.cover, f.cover ? 'Has a cover picture' : 'Add a cover picture'],
      [(f.faqs || []).length >= 2, `${(f.faqs || []).length} questions and answers (2+ can show in Google)`],
    ].filter(Boolean);
    // pages worth linking to: share words with this article and are not linked yet
    const mine = new Set(norm(`${f.title} ${(f.tags || []).join(' ')} ${f.topic} ${f.focus_kw}`).split(' ').filter((w) => w.length > 3 && !STOP.has(w)));
    const ideas = [
      ...SERVICES.map((s) => ({ t: s.t, path: `/services/${s.id}`, words: norm(`${s.t} ${s.short} ${s.id}`) })),
      ...posts.filter((p) => p.slug !== f.slug).map((p) => ({ t: p.title, path: `/insights/${p.slug}`, words: norm(`${p.title} ${(p.tags || []).join(' ')} ${p.topic || ''}`) })),
    ].map((x) => ({ ...x, n: x.words.split(' ').filter((w) => mine.has(w)).length }))
      .filter((x) => x.n > 0 && !body.includes(`](${x.path})`)).sort((a, b) => b.n - a.n).slice(0, 5);
    return { checks, ideas };
  }, [f, kw, posts]);
  const score = Math.round((r.checks.filter(([ok]) => ok).length / r.checks.length) * 100);
  return (
    <Card title="SEO helper" actions={<Badge tone={score >= 80 ? 'green' : score >= 55 ? 'amber' : 'red'}>{score}%</Badge>}>
      <Input label="Focus keyword" value={f.focus_kw || ''} onChange={set('focus_kw')} max={80} placeholder="e.g. website cost uk" hint="The phrase people type into Google that this article should answer" />
      <ul className="mt-4 grid gap-2 text-[13px]">
        {r.checks.map(([ok, text]) => (
          <li key={text} className="flex items-start gap-2"><Icon name={ok ? 'check' : 'x'} className={`mt-0.5 h-4 w-4 shrink-0 ${ok ? 'text-[#1b7a43]' : 'text-[#c0392b]'}`} strokeWidth={2.4} /><span className={ok ? 'text-[#66758a]' : 'text-[#1d2b3f]'}>{text}</span></li>
        ))}
      </ul>
      {r.ideas.length > 0 && (
        <div className="mt-4 border-t border-[#eef1f5] pt-3">
          <p className="mb-2 text-[12px] font-bold text-[#1d2b3f] uppercase">Link ideas</p>
          <ul className="grid gap-1.5 text-[13px]">
            {r.ideas.map((x) => (
              <li key={x.path} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate" title={x.path}>{x.t}</span>
                <button type="button" className="shrink-0 text-[12px] font-semibold text-accent" onClick={() => set('body')(`${f.body || ''}\n\nRead more: [${x.t}](${x.path})`)}>Add link</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[12px] text-[#98a4b3]">A guide, not a rule book: write for the reader first.</p>
    </Card>
  );
}

/* ---------- share kit ---------- */
const loadImg = (src) => new Promise((ok, fail) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = fail; i.src = src; });
function wrap(ctx, text, max) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
async function drawShare({ title, kicker }) {
  await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1200, 630); g.addColorStop(0, '#05193b'); g.addColorStop(1, '#0d3f8a');
  x.fillStyle = g; x.fillRect(0, 0, 1200, 630);
  x.fillStyle = 'rgba(127,182,241,.10)'; x.beginPath(); x.arc(1110, 70, 260, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#0a76db'; x.fillRect(80, 92, 64, 6);
  x.fillStyle = '#7fb6f1'; x.font = '700 26px "Nunito Variable", Nunito, system-ui, sans-serif';
  x.fillText(String(kicker || 'Insights').toUpperCase(), 80, 140);
  let size = 64; let lines;
  for (;;) { x.font = `600 ${size}px "Inter Variable", Inter, system-ui, sans-serif`; lines = wrap(x, title, 1040); if (lines.length <= 4 || size <= 40) break; size -= 4; }
  lines = lines.slice(0, 4);
  x.fillStyle = '#ffffff';
  lines.forEach((l, i) => x.fillText(l, 80, 220 + i * size * 1.18));
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(80, 520, 1040, 1);
  try { const logo = await loadImg('/images/brand/logo-mark-160.png'); x.drawImage(logo, 80, 545, 44, 48); } catch { /* the name alone is fine */ }
  x.fillStyle = '#ffffff'; x.font = '600 26px "Inter Variable", Inter, system-ui, sans-serif'; x.fillText('Smart Stack Developers', 140, 580);
  x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '600 22px "Nunito Variable", Nunito, system-ui, sans-serif';
  const host = SITE.replace(/^https?:\/\//, ''); x.fillText(host, 1120 - x.measureText(host).width, 580);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
}

export function ShareKit({ f, set, published }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const url = `${SITE}/insights/${f.slug}`;
  const tagged = `${url}?utm_source=linkedin&utm_medium=social&utm_campaign=${encodeURIComponent(f.slug || 'post')}`;
  const tags = (f.tags || []).slice(0, 4).map((t) => `#${t.replace(/[^a-z0-9]/gi, '')}`).filter((t) => t.length > 1).join(' ');
  const [draft, setDraft] = useState(null);
  const text = draft ?? `${f.title}\n\n${f.excerpt || ''}\n\nRead it here: ${tagged}${tags ? `\n\n${tags}` : ''}`;
  const make = async () => {
    setBusy(true);
    try {
      const blob = await drawShare({ title: f.title, kicker: f.kicker });
      const file = new File([blob], `${f.slug || 'post'}-share.jpg`, { type: 'image/jpeg' });
      const r = await upload('/media?format=jpeg', file);
      set('share_image')(r.url); toast('Share picture made. Save the post to keep it.');
    } catch (e) { toast(e.message || 'Could not make the picture', 'error'); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('Post text copied'); } catch { toast('Select the text and copy it by hand', 'error'); } };
  const enc = encodeURIComponent;
  const links = [
    ['LinkedIn', 'li', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(tagged)}`],
    ['X', 'x', `https://twitter.com/intent/tweet?url=${enc(`${url}?utm_source=x&utm_medium=social`)}&text=${enc(f.title)}`],
    ['Facebook', 'fb', `https://www.facebook.com/sharer/sharer.php?u=${enc(`${url}?utm_source=facebook&utm_medium=social`)}`],
  ];
  return (
    <Card title="Share">
      <div className="grid gap-4">
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-[#1d2b3f]">Share picture (LinkedIn, X, WhatsApp previews)</p>
          {f.share_image
            ? <img src={U(f.share_image, 800)} alt="" className="aspect-[1200/630] w-full rounded-lg border border-[#e3e8ef] object-cover" />
            : <p className="text-[12px] text-[#66758a]">None yet: the cover photo is used.</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" icon="image" loading={busy} disabled={!f.title.trim()} onClick={make}>{f.share_image ? 'Make again' : 'Make from the title'}</Button>
            {f.share_image && <Button size="sm" variant="ghost" onClick={() => set('share_image')(null)}>Remove</Button>}
          </div>
        </div>
        <TextArea label="LinkedIn post" rows={7} value={text} onChange={(e) => setDraft(e.target.value)} hint="Edit it to sound like you, then copy and post it from your own LinkedIn. The link is tagged so leads show as LinkedIn." />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon="copy" onClick={copy}>Copy post</Button>
          {draft != null && <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Reset</Button>}
        </div>
        {published ? (
          <div className="flex flex-wrap gap-2 border-t border-[#eef1f5] pt-3">
            {links.map(([n, icon, href]) => <a key={n} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dce6] px-3 text-[13px] font-semibold hover:bg-[#f3f6fa]"><Icon name={icon} className="h-3.5 w-3.5" />{n}</a>)}
          </div>
        ) : <p className="text-[12px] text-[#98a4b3]">Share buttons appear once the post is published.</p>}
      </div>
    </Card>
  );
}
