/* Smart Stack Developers logo: the hexagon "S" mark plus the two-line wordmark,
   as on smartstackdevelopers.com. `light` = white text for dark backgrounds. */
export default function Logo({ light = true, size = 'md' }) {
  const big = size === 'lg';
  return (
    <span className="inline-flex items-center gap-3">
      <img src="/images/brand/logo-mark-160.png" alt="" width="80" height="88" className={big ? 'h-12 w-auto' : 'h-9 w-auto'} />
      <span className="flex flex-col leading-none">
        <span className={`font-sans font-semibold tracking-[-0.02em] ${big ? 'text-[21px]' : 'text-[17px]'} ${light ? 'text-white' : 'text-[#0d1b2a]'}`}>Smart Stack</span>
        <span className={`mt-1 font-sans font-medium uppercase tracking-[0.18em] ${big ? 'text-[12px]' : 'text-[10.5px]'} ${light ? 'text-[#94a3b8]' : 'text-[#64748b]'}`}>Developers</span>
      </span>
      <span className="sr-only">Smart Stack Developers</span>
    </span>
  );
}
