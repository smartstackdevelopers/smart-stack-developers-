/* WhatsApp by hand: numbers in the form wa.me needs, filling a template for one person,
   and the link that opens WhatsApp with the message ready to send. Mirrors server/src/whatsapp.js. */
export function waNumber(raw, cc = '44') {
  const s = String(raw || '').trim().replace(/(\+\d{1,3})[\s-]*\(?0\)?\s*(?=\d)/, '$1 ');
  let d = s.replace(/\D/g, '');
  if (!d) return null;
  if (!s.includes('+')) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('0')) d = cc + d.slice(1);
  }
  return d.length >= 10 && d.length <= 15 ? d : null;
}

export const waLink = (digits, text) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
export const prettyPhone = (d) => (d ? `+${d}` : '');

/* {{first_name|there}}, {{name}}, {{company|your team}}: the part after | is used when empty */
export function fillWa(text, p = {}) {
  const v = { first_name: String(p.name || '').trim().split(/\s+/)[0] || '', name: p.name || '', company: p.company || '' };
  return String(text || '').replace(/\{\{\s*(first_name|name|company)\s*(?:\|([^}]*))?\}\}/g, (_, k, alt) => v[k] || (alt ?? '').trim());
}
export const STOP_LINE = 'Reply STOP and we will not message you again.';
