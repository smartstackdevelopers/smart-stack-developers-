import { useEffect, useRef, useState } from 'react';

/* Plain wrapper. The reference site shows sections as they are, with no fade-in on
   scroll, so this keeps the markup (and the `as`/className props) without animating. */
export function Reveal({ as: Tag = 'div', delay, className = '', children, ...rest }) {
  return <Tag className={className} {...rest}>{children}</Tag>;
}

/* Animated number */
export function Counter({ to, suffix = '' }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);
  useEffect(() => {
    const el = ref.current;
    let raf;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min((now - t0) / 1700, 1);
        setVal(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return (
    <span ref={ref}>
      {val}
      <span className="text-gold">{suffix}</span>
    </span>
  );
}

const Cursor = ({ done }) => (
  <span
    aria-hidden="true"
    className={`ml-[6px] -mb-[.05em] inline-block h-[.85em] w-[.33em] bg-current ${done ? 'opacity-0 transition-opacity duration-[350ms]' : 'animate-blink'}`}
  />
);

/**
 * Headline typed line by line, as on the reference heroes. Each line keeps its final
 * size through an invisible copy, so nothing around it moves while the text appears.
 * lines: ['We Help Businesses', 'Grow.']  ·  colors: optional class per line
 * hideCursor: fade the caret out once typing ends (home slides); inner heroes keep it blinking
 */
export function TypeLines({ lines, colors = [], speed = 55, delay = 250, hideCursor = false, onDone, className = '' }) {
  const key = lines.join('|');
  const total = lines.reduce((a, l) => a + l.length, 0);
  const [n, setN] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    setN(0);
    let i = 0;
    let t;
    const step = () => {
      i += 1;
      setN(i);
      if (i < total) t = setTimeout(step, speed);
      else done.current?.();
    };
    t = setTimeout(step, delay);
    return () => clearTimeout(t);
  }, [key, total, speed, delay]);

  // the caret sits on the line being typed, then stays at the end of the last one
  let left = n;
  let cursorLine = lines.length - 1;
  for (let k = 0, sum = 0; k < lines.length; k++) {
    sum += lines[k].length;
    if (n < sum) { cursorLine = k; break; }
  }
  const finished = n >= total;

  return (
    <span className={className}>
      {/* the full heading as real text for search engines and screen readers */}
      <span className="sr-only">{lines.join(' ')}</span>
      {lines.map((l, k) => {
        const shown = l.slice(0, Math.max(0, Math.min(l.length, left)));
        left -= l.length;
        return (
          <span key={k} aria-hidden="true" className="relative block min-h-[1em] lg:whitespace-nowrap">
            <span className="invisible">{l}<span className="ml-[6px] inline-block w-[.33em]" /></span>
            <span className={`absolute inset-0 ${colors[k] || ''}`}>
              {shown}
              {k === cursorLine && <Cursor done={hideCursor && finished} />}
            </span>
          </span>
        );
      })}
    </span>
  );
}
