/* Calls to the admin API. The session lives in an HttpOnly cookie, so nothing secret
   is kept in the page. Every change carries the header the API requires. */
// the marketer portal (/partner) reuses these screens' building blocks with its own API and header
const inPortal = () => typeof window !== 'undefined' && /^\/partner(\/|$)/.test(window.location.pathname);

export class ApiError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

let onSignedOut = () => {};
export const setSignedOutHandler = (fn) => { onSignedOut = fn; };

export async function api(path, { method = 'GET', body, form, raw } = {}) {
  const portal = inPortal();
  const BASE = portal ? '/api/v1/partner' : '/api/v1/admin';
  const headers = { accept: 'application/json' };
  if (method !== 'GET') headers['x-requested-with'] = portal ? 'ss-partner' : 'ss-admin';
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  let r;
  try {
    r = await fetch(BASE + path, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (raw && r.ok) return r;
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && !/^\/(auth\/(login|2fa)|login|password)/.test(path)) onSignedOut();
  if (!r.ok) throw new ApiError(r.status, data.error || `Request failed (${r.status})`, data.fields);
  return data;
}

export const get = (p) => api(p);
export const post = (p, body) => api(p, { method: 'POST', body });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });
export const upload = (p, file, name = 'file', extra = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(extra)) if (v != null && v !== '') f.append(k, v);
  f.append(name, file); // after the other fields, so the server reads them first
  return api(p, { method: 'POST', form: f });
};

/* Saves a download (CSV, CV) without opening a new tab */
export async function download(path, fallbackName) {
  const r = await api(path, { raw: true });
  const cd = r.headers.get('content-disposition') || '';
  const name = (cd.match(/filename="([^"]+)"/) || [])[1] || fallbackName;
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
