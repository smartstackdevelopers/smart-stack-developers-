/* Where this visit came from (utm_ tags, a client's referral code, the site that linked here),
   read once when the website opens and kept in memory only: nothing is stored in the visitor's
   browser, so no cookie notice is needed. Forms send it along so the admin can show which
   channels bring enquiries. A full page reload starts a new visit. */
let first = null;

export function captureVisit() {
  if (first || typeof window === 'undefined') return;
  const q = new URLSearchParams(window.location.search);
  const pick = (k, max = 80) => (q.get(k) || '').trim().slice(0, max);
  const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer.slice(0, 300) : '';
  first = {
    utm_source: pick('utm_source'), utm_medium: pick('utm_medium'), utm_campaign: pick('utm_campaign'),
    ref: pick('ref', 24).toLowerCase().replace(/[^a-z0-9-]/g, ''), mk: pick('mk', 20).toLowerCase().replace(/[^a-z0-9]/g, ''), referrer: ref, landing: window.location.pathname.slice(0, 200),
  };
}

export const visit = () => first || {};

/* Counts a button press (by name only, no personal data). Skipped with Do Not Track / GPC. */
export function track(event) {
  if (typeof window === 'undefined' || !import.meta.env.PROD || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  fetch('/api/v1/public/hit', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
}
