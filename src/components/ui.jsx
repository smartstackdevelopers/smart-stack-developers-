import { Link } from 'react-router-dom';
import Icon from './Icon';
import TechLogo, { LOGOS } from './TechLogo';
import { Reveal } from './motion';
import { U } from '../data/content';

/* Rounded content-type label, e.g. "Whitepaper" (Nunito 14/600, pill) */
export function Kicker({ children, tone = 'blue', className = '' }) {
  const tones = {
    blue: 'bg-tint text-accent',
    slate: 'bg-[#eef1f6] text-heading',
    dark: 'bg-white/10 text-white',
  };
  return (
    <span className={`inline-block self-start rounded-[20px] px-2.5 py-1 font-body text-[14px] font-semibold leading-[19px] ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

/* Hero eyebrow: solid accent strip, Nunito 15/500 caps, square corners */
export function Badge({ children }) {
  return <span className="inline-block bg-accent px-3 font-body text-[15px] font-medium uppercase leading-[28px] tracking-[1.5px] text-white">{children}</span>;
}

// long labels may wrap on small phones instead of pushing the page sideways
const base = 'inline-flex max-w-full items-center justify-center gap-2 text-center sm:whitespace-nowrap transition-[background-color,border-color,color,opacity] duration-200 group';
// hover colours read from the reference buttons
const variants = {
  primary: 'rounded-lg border border-accent bg-accent text-white hover:border-[#0969c3] hover:bg-[#0969c3]',
  ghost: 'rounded-lg border border-white text-white hover:bg-white/10',
  outline: 'rounded-md border border-accent bg-white/70 text-accent hover:border-[#0969c3] hover:bg-[#0969c3] hover:text-white',
  dark: 'rounded-lg bg-navy text-white hover:bg-[#0b2a5c]',
};
const sizes = {
  lg: 'px-6 py-[14px] text-[16px] font-semibold',
  md: 'px-5 py-3 text-[15px] font-medium font-body',
  sm: 'px-[22px] py-3 text-[14px] font-semibold font-body',
};

export function Btn({ to, href, variant = 'primary', size = 'md', arrow = false, className = '', children, ...rest }) {
  const cls = `${base} ${variants[variant]} ${sizes[size]} ${className}`;
  const inner = (
    <>
      {children}
      {arrow && <Icon name="arrow" className="h-4 w-4 shrink-0 transition-transform duration-200 ease-[var(--ease-ref)] group-hover:translate-x-[3px]" strokeWidth={2} />}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{inner}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{inner}</a>;
  return <button className={cls} {...rest}>{inner}</button>;
}

/* "Explore" style link: colour change on hover, arrow nudges 3px */
export function ArrowLink({ to, children, light = false, className = '' }) {
  return (
    <Link to={to} className={`group inline-flex items-center gap-2.5 text-[15px] font-semibold transition-colors duration-200 ${light ? 'text-white hover:text-hl' : 'text-black hover:text-accent'} ${className}`}>
      {children}<Icon name="arrow" className="h-4 w-4 text-accent transition-transform duration-200 ease-[var(--ease-ref)] group-hover:translate-x-[3px]" strokeWidth={2} />
    </Link>
  );
}

/* Card CTA from the reference case-study cards: on hover the text turns blue, the gap grows
   10px to 14px, the arrow moves 4px and an underline draws from the left (0.35s) */
export function CardCta({ children, icon = 'arrow', className = '' }) {
  return (
    <span className={`inline-flex w-fit items-center gap-2.5 transition-[color,gap] duration-[350ms] ease-[var(--ease-out-soft)] group-hover:gap-3.5 group-hover:text-accent ${className}`}>
      <span className="relative after:absolute after:inset-x-0 after:-bottom-[3px] after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-[350ms] after:ease-[var(--ease-out-soft)] group-hover:after:scale-x-100">{children}</span>
      <Icon name={icon} className="h-4 w-4 shrink-0 transition-transform duration-[350ms] ease-[var(--ease-out-soft)] group-hover:translate-x-1" strokeWidth={2} />
    </span>
  );
}

/* Tags. Default: square-ish grey tags (insights). caps: outlined caps pills (case studies). */
export function Pills({ items, caps = false, light = false }) {
  return (
    <div className="flex flex-wrap gap-2.5 font-body">
      {items.map((x) => (
        <span key={x} className={caps
          ? 'rounded-full border-[0.67px] border-[#d5dde8] px-3 py-[7px] text-[11px] font-semibold uppercase leading-[11px] tracking-[1.1px] text-[#3c4a5e]'
          : light
            ? 'rounded border-[0.67px] border-white/25 px-2.5 py-1 text-[14px] text-white/85'
            : 'rounded border-[0.67px] border-line bg-soft px-2.5 py-1 text-[14px] text-muted'}>{x}</span>
      ))}
    </div>
  );
}

export function SectionHead({ title, sub, link, linkText, light = false, className = '' }) {
  return (
    <Reveal className={`mb-[30px] flex flex-wrap items-end justify-between gap-5 ${className}`}>
      <div>
        <h2 className={`h-sec ${light ? 'text-white' : 'text-black'}`}>{title}</h2>
        {sub && <p className={`mt-2.5 max-w-[75ch] text-[18px] leading-[1.3] ${light ? 'text-white/80' : 'text-black'}`}>{sub}</p>}
      </div>
      {link && <ArrowLink to={link} light={light}>{linkText}</ArrowLink>}
    </Reveal>
  );
}

/* Case-study card: 16px radius, navy visual, outlined industry pill, divider above CTA */
export function StoryCard({ s, i = 0 }) {
  return (
    <Reveal delay={i % 3} as="article" className="group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="relative h-[264px] overflow-hidden bg-navy-2">
        <img loading="lazy" decoding="async" src={U(s.img, 800)} alt={`${s.t.split(':')[0]}: ${s.l.toLowerCase()} preview`} className="zoom-img h-full w-full object-cover opacity-90" />
        <span className="absolute right-[22px] top-[22px] rounded-full border-[0.67px] border-white/70 bg-navy/30 px-[13px] py-2 font-body text-[11px] font-semibold uppercase leading-[11px] tracking-[1.1px] text-white">{s.i}</span>
      </div>
      <div className="flex flex-1 flex-col px-7 pt-6">
        <p className="mb-2 font-body text-[13px] font-semibold uppercase tracking-[1px] text-muted">{s.l} · {s.y}</p>
        <h3 className="mb-3 text-[20px] font-medium leading-[29px] text-[#1f2a3a] transition-colors duration-200 group-hover:text-accent">{s.t}</h3>
        {s.d && <p className="mb-4 text-[15px] leading-[22px] text-[#4a5668] line-clamp-3">{s.d}</p>}
        <div className="mb-6"><Pills items={s.s} caps /></div>
        {/* the whole card is the link target */}
        <Link to={`/success-stories/${s.slug}`} aria-label={`${s.t}: view the project`} className="mt-auto border-t-[0.67px] border-[#e8edf3] pt-[18px] pb-6 text-[15px] font-semibold text-black after:absolute after:inset-0">
          <CardCta>{s.url ? 'View case study' : 'View the build'}</CardCta>
        </Link>
      </div>
    </Reveal>
  );
}

/* Insight card: 12px radius, 1px line border, soft shadow, 148px image, outlined "Read more" */
export function InsightCard({ s, i = 0 }) {
  return (
    <Reveal delay={i % 3} as="article" className="group flex flex-col overflow-hidden rounded-xl border-[0.67px] border-line bg-white shadow-card">
      {/* image is tinted navy until the card is hovered, then zooms 3% */}
      <div className="tint h-[148px] shrink-0 border-b-[5px] border-accent bg-soft">
        <img loading="lazy" decoding="async" src={U(s.img, 700)} alt="" className="zoom-img h-full w-full object-cover" />
      </div>
      <div className="flex flex-1 flex-col gap-2.5 px-4 pt-4 pb-5">
        <div className="flex items-center justify-between gap-2"><Kicker tone={s.k === 'Buyer Guide' ? 'blue' : 'slate'}>{s.tp}</Kicker><span className="font-body text-[12px] text-muted">{s.date}</span></div>
        <h3 className="text-[15px] font-semibold leading-[19.5px] text-[#1d303a]"><Link to={`/insights/${s.slug}`} className="transition-colors duration-200 hover:text-accent">{s.t}</Link></h3>
        <p className="text-[14px] leading-5 text-[#1d303a] line-clamp-4">{s.d}</p>
        <Pills items={s.tags} />
        <div className="mt-auto flex items-center justify-between pt-5">
          <span className="font-body text-[11px] text-muted">{s.read}</span>
          <Link to={`/insights/${s.slug}`} aria-label={`Read the guide: ${s.t}`} className="group/cta inline-flex items-center gap-2.5 rounded border border-accent bg-white/70 px-5 py-2.5 font-body text-[15px] font-medium leading-6 text-accent transition-colors duration-200 hover:border-[#0969c3] hover:bg-[#0969c3] hover:text-white">
            Read guide <Icon name="arrow" className="h-4 w-4 transition-transform duration-200 group-hover/cta:translate-x-[3px]" strokeWidth={2} />
          </Link>
        </div>
      </div>
    </Reveal>
  );
}

/* Badge-style tile (Awards & Recognitions grid on the reference) */
export function Tile({ icon, title, sub }) {
  // a real brand logo when the tile names a known tool, otherwise the line icon
  const logo = LOGOS[title];
  return (
    <div className="flex min-h-[122px] flex-col items-center justify-center rounded-[10px] border-[0.67px] border-accent bg-[#f6fbff] p-3 text-center shadow-badge">
      {logo
        ? <span className="mb-2" style={{ color: `#${logo.hex}` }}><TechLogo name={title} title="" className="h-8 w-8" /></span>
        : <Icon name={icon} className="mb-2 h-8 w-8 text-accent" strokeWidth={1.6} />}
      <b className="block text-[14px] font-semibold leading-[18px] text-[#0a192f]">{title}</b>
      {sub && <small className="mt-0.5 block font-body text-[12px] leading-4 text-muted">{sub}</small>}
    </div>
  );
}

/* Dark page hero */
export function Hero({ children, bg, className = '', pb = 'pb-[60px]', pt = 'pt-[136px]' }) {
  return (
    <section className={`relative isolate overflow-hidden bg-navy ${pt} ${pb} text-white ${className}`}>
      {bg && (
        <div className="absolute inset-0 -z-10 bg-cover bg-center opacity-40" style={{ backgroundImage: `url(${bg})` }}>
          <div className="absolute inset-0 bg-gradient-to-r from-navy from-30% to-navy/30" />
        </div>
      )}
      <div className="wrap">{children}</div>
    </section>
  );
}

/* "Trusted by" strip: thin accent rule, small caps label, outlined boxes */
export function TrustedRow({ label, items }) {
  return (
    <div className="enter-rise flex flex-col gap-2.5 border-t-[0.4px] border-accent pt-3 pb-6 md:gap-[13px] md:pt-3.5 md:pb-8">
      <p className="font-sans text-[14px] font-medium leading-[18px] text-white md:text-[16px] md:leading-[21px]">{label}</p>
      <div className="flex flex-wrap gap-3">
        {items.map((x) => (
          <span key={x} className="rounded border-[0.67px] border-white/25 px-5 py-2.5 text-[15px] font-semibold text-white transition-colors duration-200 hover:border-transparent hover:bg-white/15">{x}</span>
        ))}
      </div>
    </div>
  );
}
