import { Rich } from './Rich';
import { toBlocks } from '../lib/mdlite';

// heading id for "In this guide" links
export const anchor = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function Block({ b }) {
  const [type, val] = b;
  if (type === 'h2') return <h2 id={anchor(val)} className="mt-12 mb-4 scroll-mt-28 text-[clamp(1.5rem,2.3vw,1.9rem)] font-semibold leading-[1.25] tracking-[-0.5px] text-black first:mt-0">{val}</h2>;
  if (type === 'h3') return <h3 className="mt-8 mb-3 text-[21px] font-semibold leading-[28px] text-heading first:mt-0">{val}</h3>;
  if (type === 'ul' || type === 'ol') {
    const Tag = type;
    return (
      <Tag className={`my-5 grid gap-2.5 pl-0 ${type === 'ol' ? '[counter-reset:li]' : ''}`}>
        {val.map((x, i) => (
          <li key={i} className={`relative pl-7 text-[17px] leading-[28px] text-heading ${type === 'ol'
            ? 'before:absolute before:left-0 before:font-semibold before:text-accent before:[counter-increment:li] before:content-[counter(li)"."]'
            : 'before:absolute before:left-1.5 before:top-[12px] before:h-1.5 before:w-1.5 before:rounded-full before:bg-accent'}`}><Rich text={x} /></li>
        ))}
      </Tag>
    );
  }
  return <p className="my-5 text-[17px] leading-[29px] text-heading first:mt-0"><Rich text={val} /></p>;
}

/** Draws text written in the simple format (## headings, - bullets, [links](url)). */
export default function Prose({ text, blocks }) {
  const list = blocks || toBlocks(text);
  return list.map((b, i) => <Block key={i} b={b} />);
}
