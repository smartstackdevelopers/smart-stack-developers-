import { Children, useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

function usePerView(per) {
  const calc = () => {
    if (typeof per === 'number') return per;
    const w = window.innerWidth;
    if (w >= 1024) return per.lg ?? per.md ?? per.base ?? 1;
    if (w >= 768) return per.md ?? per.base ?? 1;
    return per.base ?? 1;
  };
  // Start from the same value on the server and in the browser (pre-rendered pages must
  // hydrate cleanly), then measure the real width once mounted.
  const [n, setN] = useState(() => (typeof per === 'number' ? per : per.base ?? 1));
  useEffect(() => {
    const on = () => setN(calc());
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return n;
}

const TONES = {
  // on navy (home hero)
  light: { idle: 'bg-white/35 hover:bg-white/60', border: 'border-[#87c5ff]', inner: 'bg-[#87c5ff]', track: 'rgba(255,255,255,.25)', ring: '#fff' },
  // on white (sliders)
  dark: { idle: 'bg-accent/25 hover:bg-accent/55', border: 'border-accent', inner: 'bg-accent', track: 'rgba(10,118,219,.2)', ring: '#0a76db' },
};

/**
 * Slide picker from the reference: small round dots; the active one grows, shows an inner
 * dot and a ring that fills over the autoplay interval.
 */
export function Dots({ count, active, onPick, duration = 0, paused = false, tone = 'dark', size = 13, activeSize = 26, border = false, className = '' }) {
  const t = TONES[tone];
  const ringBox = activeSize + 6;
  const r = ringBox / 2 - 1;
  const len = 2 * Math.PI * r;
  return (
    <div role="group" aria-label="Slide picker" className={`flex items-center gap-2.5 ${className}`} style={{ minHeight: activeSize }}>
      {Array.from({ length: count }).map((_, k) => {
        const on = k === active;
        return (
          <button
            key={k}
            type="button"
            aria-label={`Go to slide ${k + 1}`}
            aria-current={on || undefined}
            onClick={() => onPick(k)}
            className={`relative shrink-0 rounded-full transition-[width,height,background-color] duration-[250ms] ease-[var(--ease-ref)] ${on ? `bg-transparent ${border ? `border ${t.border}` : ''}` : t.idle}`}
            style={{ width: on ? activeSize : size, height: on ? activeSize : size }}
          >
            {on && <span className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${t.inner}`} style={{ width: activeSize * 0.35, height: activeSize * 0.35 }} />}
            {on && duration > 0 && (
              <svg key={active} aria-hidden="true" width={ringBox} height={ringBox} className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 overflow-visible">
                <circle cx={ringBox / 2} cy={ringBox / 2} r={r} fill="none" stroke={t.track} strokeWidth="1.5" />
                <circle
                  cx={ringBox / 2} cy={ringBox / 2} r={r} fill="none" stroke={t.ring} strokeWidth="1.5" strokeDasharray={len}
                  style={{ '--ring-len': len, strokeDashoffset: len, animation: `ringFill ${duration}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}

const arrowCls = 'grid place-items-center rounded-full border-[1.5px] border-[#1a1a1a] bg-white text-[#1a1a1a] transition-colors duration-200 hover:border-accent hover:text-accent active:border-[#0960c1] active:text-[#0960c1]';

/**
 * Carousel.
 * Single-slide mode copies the reference: the next slide slides in over the current one
 * (0.85s) instead of the whole strip moving. Multi-card mode moves the strip (0.45s).
 * per = number | { base, md, lg }  ·  auto = ms between slides
 */
export default function Slider({ children, per = 1, auto = 0, index, onChange, className = '' }) {
  const items = Children.toArray(children);
  const perView = usePerView(per);
  const single = perView === 1;
  const pages = Math.max(1, items.length - perView + 1);
  const [inner, setInner] = useState(0);
  const i = index ?? inner;
  const [paused, setPaused] = useState(false);
  const x0 = useRef(null);

  // single mode: `base` stays underneath while `over` slides in from one side
  const [base, setBase] = useState(i);
  const [over, setOver] = useState(null);
  const [run, setRun] = useState(false);
  const dir = useRef(1);

  const go = useCallback((k) => {
    const n = ((k % pages) + pages) % pages;
    dir.current = k < i ? -1 : 1;
    setInner(n);
    onChange?.(n);
  }, [pages, onChange, i]);

  useEffect(() => { if (i > pages - 1) go(pages - 1); }, [pages, i, go]);

  // start the overlay animation whenever the target slide changes
  useEffect(() => {
    if (!single || i === base) return;
    setOver(i);
    setRun(false);
    const f = requestAnimationFrame(() => requestAnimationFrame(() => setRun(true)));
    const t = setTimeout(() => { setBase(i); setOver(null); setRun(false); }, 870);
    return () => { cancelAnimationFrame(f); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, single]);

  useEffect(() => {
    if (!auto || paused) return;
    const t = setTimeout(() => go(i + 1), auto);
    return () => clearTimeout(t);
  }, [auto, paused, i, go]);

  const swipe = {
    onPointerDown: (e) => (x0.current = e.clientX),
    onPointerUp: (e) => {
      if (x0.current !== null && Math.abs(e.clientX - x0.current) > 50) go(i + (e.clientX < x0.current ? 1 : -1));
      x0.current = null;
    },
  };

  const side = `${arrowCls} absolute top-1/2 z-10 h-[41px] w-[41px] -translate-y-1/2 max-md:hidden`;
  const pos = single ? ['left-0', 'right-0'] : ['-left-3 lg:-left-[58px]', '-right-3 lg:-right-[58px]'];

  return (
    <div className={`relative ${className}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <button aria-label="Previous slide" onClick={() => go(i - 1)} className={`${side} ${pos[0]}`}><Icon name="left" className="h-[22px] w-[22px]" strokeWidth={1.8} /></button>

      {single ? (
        <div className="grid touch-pan-y overflow-hidden md:mx-12 lg:mx-[57px] [grid-template-areas:'stack']" {...swipe}>
          {items.map((c, k) => {
            const isBase = k === base;
            const isOver = k === over;
            if (!isBase && !isOver) return <div key={k} aria-hidden="true" className="invisible [grid-area:stack]">{c}</div>;
            return (
              <div
                key={k}
                className={`min-w-0 bg-white [grid-area:stack] ${isOver ? 'z-[2] transition-transform duration-[850ms] ease-[var(--ease-slide)] [backface-visibility:hidden]' : 'z-[1]'}`}
                style={isOver ? { transform: run ? 'translateX(0)' : `translateX(${dir.current * 100}%)` } : undefined}
              >
                {c}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="-mx-2.5 overflow-hidden">
          <div className="flex touch-pan-y transition-transform duration-[450ms] ease-in-out" style={{ transform: `translateX(-${(i * 100) / perView}%)` }} {...swipe}>
            {items.map((c, k) => (
              <div key={k} className="min-w-0 shrink-0 px-2.5" style={{ flexBasis: `${100 / perView}%` }}>{c}</div>
            ))}
          </div>
        </div>
      )}

      <button aria-label="Next slide" onClick={() => go(i + 1)} className={`${side} ${pos[1]}`}><Icon name="right" className="h-[22px] w-[22px]" strokeWidth={1.8} /></button>

      {pages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4 md:mt-[46px]">
          {/* phones: the arrows sit beside the dots so they never cover the slide */}
          <button aria-label="Previous slide" onClick={() => go(i - 1)} className={`${arrowCls} h-9 w-9 md:hidden`}><Icon name="left" className="h-4 w-4" strokeWidth={2} /></button>
          <Dots count={pages} active={i} onPick={go} duration={auto} paused={paused} />
          <button aria-label="Next slide" onClick={() => go(i + 1)} className={`${arrowCls} h-9 w-9 md:hidden`}><Icon name="right" className="h-4 w-4" strokeWidth={2} /></button>
        </div>
      )}
    </div>
  );
}
