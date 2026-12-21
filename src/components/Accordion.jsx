import { useState } from 'react';
import Icon from './Icon';

/**
 * items: [{ title, body, extra? }]
 * numbered: big "Core Capabilities" style (01, 02… with 46px toggle)
 * dark: FAQ style on navy (chevron, 20px bold question)
 * size 'sm': compact list used inside slides
 * onOpen(index) fires when an item opens (used to swap side images)
 */
export default function Accordion({ items, numbered = false, dark = false, defaultOpen = 0, onOpen, size = 'md' }) {
  const [open, setOpen] = useState(defaultOpen);
  const toggle = (k, isOpen) => { const n = isOpen ? -1 : k; setOpen(n); if (n >= 0) onOpen?.(n); };

  if (dark) {
    return (
      <ul>
        {items.map((it, k) => {
          const isOpen = open === k;
          return (
            <li key={k} className="border-b-[0.67px] border-white/15 py-6">
              <button aria-expanded={isOpen} onClick={() => toggle(k, isOpen)} className="flex w-full items-start justify-between gap-6 text-left">
                <span className="text-[20px] font-bold leading-[26px] text-white">{it.title}</span>
                <Icon name="down" className={`mt-1 h-5 w-5 shrink-0 text-white/80 transition-transform duration-[250ms] ${isOpen ? 'rotate-180' : ''}`} strokeWidth={2} />
              </button>
              <div className={`acc-panel faq ${isOpen ? 'open' : ''}`}>
                <div><p className="pt-4 text-[18px] leading-[23.4px] text-white/85">{it.body}</p></div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  /* Reference "Core Capabilities" list: one row is always open (big black number, text and
     a 155×149 thumbnail that zooms on hover); closed rows show a grey number and a round
     chevron button. Opening another row replaces the open one. */
  if (numbered) {
    return (
      <div>
        {items.map((it, k) => {
          const isOpen = open === k;
          const num = String(k + 1).padStart(2, '0');
          return (
            <article key={k} className="border-t border-[#dfdfdf]">
              {isOpen ? (
                <div className="group flex items-start pt-5 pb-8">
                  <span className="w-[51px] shrink-0 text-[30px] font-medium leading-[30px] tracking-[-1.5px] text-black">{num}</span>
                  <div className="flex min-w-0 flex-1 animate-fade-up flex-col gap-5">
                    <p className="font-head text-[22px] font-medium leading-[30px] text-black lg:text-[30px]">{it.title}</p>
                    <p className="text-[18px] leading-[1.6] text-black">{it.body}</p>
                  </div>
                  {it.extra && <div className="ml-5 w-[155px] shrink-0 overflow-hidden max-md:hidden">{it.extra}</div>}
                </div>
              ) : (
                <button aria-expanded="false" onClick={() => toggle(k, false)} className="flex w-full items-center py-5 text-left">
                  <span className="w-[51px] shrink-0 text-[24px] font-medium leading-[30px] tracking-[-1.2px] text-[#a2a2a2]">{num}</span>
                  <span className="flex-1 font-head text-[22px] font-medium leading-[30px] text-black lg:text-[30px]">{it.title}</span>
                  <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-[#ecedf3] text-black">
                    <Icon name="down" className="h-[15px] w-[15px]" strokeWidth={2} />
                  </span>
                </button>
              )}
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="border-t-[0.67px] border-line">
      {items.map((it, k) => {
        const isOpen = open === k;
        return (
          <div key={k} className="border-b-[0.67px] border-line">
            <button aria-expanded={isOpen} onClick={() => toggle(k, isOpen)} className={`flex w-full items-center justify-between gap-4 text-left font-body font-bold text-black ${size === 'sm' ? 'py-[18px] text-[18px]' : 'py-5 text-[20px]'}`}>
              <span>{it.title}</span>
              <Icon name={isOpen ? 'minus' : 'plus'} className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
            </button>
            <div className={`acc-panel ${isOpen ? 'open' : ''}`}>
              <div><p className="pb-[18px] text-[18px] leading-[28.8px] text-heading">{it.body}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
