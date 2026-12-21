import Icon from './Icon';
import { Reveal } from './motion';
import { COMMITMENTS } from '../data/content';

/* "Trust & Recognition" band: blue gradient, 90px padding, white 165×189 cards with a
   labelled footer strip. Our commitments stand in for third-party badges. */
export default function TrustBand({ id, className = '', title = 'Our Commitments', sub = 'Promises we put in every contract. Not badges, just how we work.' }) {
  return (
    <section id={id} className={`relative isolate overflow-hidden bg-[linear-gradient(to_bottom_right,#0a2472,#12379f,#1a56db)] py-[90px] text-white ${className}`}>
      <span className="pointer-events-none absolute -bottom-40 right-[-80px] -z-10 h-[420px] w-[420px] rounded-full bg-white/10" />
      <div className="wrap">
        <Reveal><h2 className="h-sec">{title}</h2></Reveal>
        <Reveal><p className="mt-3 text-[18px] leading-[28.8px] text-white/80">{sub}</p></Reveal>
        <Reveal className="mt-12 flex flex-wrap justify-center gap-5">
          {COMMITMENTS.map(([ic, t]) => (
            <div key={t} className="flex h-[189px] w-[165px] flex-col overflow-hidden rounded-xl border-[0.67px] border-white/15 bg-white">
              <div className="grid flex-1 place-items-center text-accent"><Icon name={ic} className="h-11 w-11" strokeWidth={1.5} /></div>
              <div className="grid h-[75px] place-items-center border-t-[0.67px] border-[#e0eaf5] bg-[#f0f5fb] p-2.5 text-center text-[14px] font-semibold leading-[18.2px] text-[#0a192f]">{t}</div>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
