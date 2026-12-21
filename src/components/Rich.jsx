import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

/* Text with links written as [text](url). Site links use the router; outside links
   open in a new tab. Old-site paths (/blog/..., /work) are mapped to the new pages. */
const mapPath = (href) => href.replace(/^\/blog\//, '/insights/').replace(/^\/blog$/, '/insights').replace(/^\/work$/, '/success-stories');

export function Rich({ text, linkClass = 'font-medium text-accent underline decoration-accent/40 underline-offset-[3px] transition-colors hover:decoration-accent' }) {
  const parts = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const [, label, href] = m;
    parts.push(href.startsWith('/')
      ? <Link key={m.index} to={mapPath(href)} className={linkClass}>{label}</Link>
      : <a key={m.index} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{label}</a>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

/* Visible breadcrumb trail; the same trail is given to search engines in the page data. */
export function Crumbs({ items, light = true }) {
  return (
    <nav aria-label="Breadcrumb" className="enter enter-1 mb-5">
      <ol className={`flex flex-wrap items-center gap-1.5 font-body text-[14px] ${light ? 'text-white/70' : 'text-muted'}`}>
        {items.map(([label, to], i) => (
          <li key={label} className="flex items-center gap-1.5">
            {i > 0 && <Icon name="right" className="h-3 w-3 opacity-60" strokeWidth={2} />}
            {to && i < items.length - 1
              ? <Link to={to} className={`underline-offset-2 transition-colors hover:underline ${light ? 'hover:text-white' : 'hover:text-accent'}`}>{label}</Link>
              : <span aria-current="page" className={light ? 'text-white' : 'text-heading'}>{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
