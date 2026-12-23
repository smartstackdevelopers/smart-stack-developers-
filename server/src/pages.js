/* Plain HTML pages the API shows to people outside the team: quotes, invoices, offer
   letters, the client portal, the review form and booking pages. They print cleanly
   (Print → Save as PDF gives the PDF), run no scripts except the print button, and are
   never indexed. */
import { createHash } from 'node:crypto';
import { config } from './config.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
export const longDate = (d) => (d ? new Date(typeof d === 'string' && d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' }) : '');
export const dateTime = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
export const gbp = (pence) => `£${(Number(pence || 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const PRINT_JS = "document.getElementById('print').addEventListener('click',function(){window.print()})";
const PRINT_HASH = createHash('sha256').update(PRINT_JS).digest('base64');

export function sendPage(res, html, status = 200) {
  res.status(status).set({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; img-src * data:; script-src 'sha256-${PRINT_HASH}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
  }).send(html);
}

const CSS = `
*{box-sizing:border-box}body{margin:0;background:#eef2f7;font:15px/1.6 Arial,Helvetica,sans-serif;color:#1d2b3f}
.page{max-width:860px;margin:28px auto;background:#fff;border-radius:14px;padding:40px;box-shadow:0 2px 12px rgba(5,25,59,.08)}
.top{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;border-bottom:2px solid #0a76db;padding-bottom:20px;margin-bottom:24px}
.brand{display:flex;gap:12px;align-items:center}.brand img{width:44px;height:44px}.brand b{font-size:18px;color:#05193b;display:block}
.muted{color:#66758a;font-size:13px}h1{font-size:26px;margin:0 0 4px;color:#05193b}h2{font-size:17px;margin:28px 0 10px;color:#05193b}
table{width:100%;border-collapse:collapse;margin-top:8px}th{text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:#66758a;border-bottom:1px solid #dfe5ee;padding:8px 6px}
td{border-bottom:1px solid #eef1f5;padding:10px 6px;vertical-align:top}.r{text-align:right;white-space:nowrap}
.tot td{border:0;padding:4px 6px}.tot .big td{font-size:18px;font-weight:700;color:#05193b;border-top:2px solid #05193b;padding-top:10px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.box{background:#f6f8fb;border-radius:10px;padding:14px 16px}
.banner{border-radius:10px;padding:12px 16px;margin-bottom:20px;font-weight:700}.ok{background:#e5f6ec;color:#1b7a43}.no{background:#fde9e7;color:#b0352a}.info{background:#e6f1fc;color:#0a5fb0}
.btn{display:inline-block;background:#0a76db;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none}
.btn.alt{background:#fff;color:#1d2b3f;border:1px solid #cfd7e2}input,textarea,select{width:100%;font:inherit;padding:10px 12px;border:1px solid #cfd7e2;border-radius:8px}
label{display:block;font-size:13px;font-weight:700;margin:12px 0 4px}.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.bar{height:8px;background:#e3e8ef;border-radius:8px;overflow:hidden}.bar i{display:block;height:8px;background:#0a76db}
.tools{max-width:860px;margin:16px auto 0;text-align:right}.tools button{font:inherit;font-size:13px;font-weight:700;background:#fff;border:1px solid #cfd7e2;border-radius:8px;padding:8px 14px;cursor:pointer}
@media (max-width:640px){.page{padding:22px;margin:0;border-radius:0}.grid{grid-template-columns:1fr}}
@media print{body{background:#fff}.page{box-shadow:none;margin:0;padding:0;max-width:none}.tools,.noprint{display:none!important}}`;

/* company: settings.company; opts.print adds a Print / Save as PDF button */
export function layout({ title, company, body, print = false }) {
  const c = company || {};
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} | ${esc(c.name || 'Smart Stack Developers')}</title><style>${CSS}</style></head><body>
${print ? `<div class="tools noprint"><button id="print" type="button">Print / Save as PDF</button></div>` : ''}
<main class="page">${body}</main>
${print ? `<script>${PRINT_JS}</script>` : ''}</body></html>`;
}

export function letterhead(company, billing = {}, right = '') {
  const c = company || {};
  return `<div class="top"><div class="brand"><img src="${config.siteUrl}/images/brand/logo-mark-160.png" alt=""><div><b>${esc(c.name)}</b><span class="muted">${esc(c.address)}<br>${esc(c.email)}${c.phone ? ` · ${esc(c.phone)}` : ''}<br>Smart Stack Developers Ltd · Company no. 16757913${billing.vatRegistered && billing.vatNumber ? ` · VAT ${esc(billing.vatNumber)}` : ''}</span></div></div><div class="r">${right}</div></div>`;
}

export const simplePage = (company, title, text, extra = '') => layout({
  title, company,
  body: `<div class="brand" style="margin-bottom:18px"><img src="${config.siteUrl}/images/brand/logo-mark-160.png" alt=""><b>${esc(company?.name || 'Smart Stack Developers')}</b></div><h1>${esc(title)}</h1><p>${text}</p>${extra}`,
});
