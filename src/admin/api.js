/* Calls to the admin API. The session lives in an HttpOnly cookie, so nothing secret
   is kept in the page. Every change carries the header the API requires. */
const BASE = '/api/v1/admin';

export class ApiError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

let onSignedOut = () => {};
export const setSignedOutHandler = (fn) => { onSignedOut = fn; };

export async function api(path, { method = 'GET', body, form, raw } = {}) {
  const headers = { accept: 'application/json' };
  if (method !== 'GET') headers['x-requested-with'] = 'ss-admin';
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
  if (r.status === 401 && !path.startsWith('/auth/login')) onSignedOut();
  if (!r.ok) throw new ApiError(r.status, data.error || `Request failed (${r.status})`, data.fields);
  return data;
}

export const get = (p) => api(p);
export const post = (p, body) => api(p, { method: 'POST', body });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });
export const upload = (p, file, name = 'file') => { const f = new FormData(); f.append(name, file); return api(p, { method: 'POST', form: f }); };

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
