/* Brand logos of the tools the team builds with (Simple Icons, CC0 path data).
   Only the icons imported here end up in the bundle. */
import {
  siAnthropic, siCloudflare, siDocker, siFigma, siLangchain, siN8n, siNodedotjs, siPostgresql,
  siReact, siTailwindcss, siTypescript, siVercel, siVite,
} from 'simple-icons';

export const LOGOS = {
  React: siReact, TypeScript: siTypescript, Node: siNodedotjs, 'Node.js': siNodedotjs, PostgreSQL: siPostgresql,
  Tailwind: siTailwindcss, 'Tailwind CSS': siTailwindcss, Vite: siVite, Cloudflare: siCloudflare, Vercel: siVercel,
  Docker: siDocker, Anthropic: siAnthropic, LangChain: siLangchain, LangGraph: siLangchain, n8n: siN8n, Figma: siFigma,
};

// Footer tiles, in display order
export const FOOTER_STACK = ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS', 'Vite', 'Cloudflare', 'Vercel', 'Anthropic', 'n8n'];

export default function TechLogo({ name, className = 'h-7 w-7', title }) {
  const icon = LOGOS[name];
  if (!icon) return null;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" {...(title === '' ? { 'aria-hidden': true } : { role: 'img', 'aria-label': title ?? icon.title })}>
      <path d={icon.path} />
    </svg>
  );
}

// brand colour, lifted for dark backgrounds when the brand colour is black or very dark
export const brandColor = (name) => {
  const hex = LOGOS[name]?.hex;
  if (!hex) return '#ffffff';
  const n = parseInt(hex, 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum < 60 ? '#ffffff' : `#${hex}`;
};
