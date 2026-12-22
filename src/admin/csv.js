/* Reads a CSV export (Excel, Google Sheets, LinkedIn) into rows of { email, name, company, website, tags }. */
export function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  // Excel in some regions saves with semicolons
  const first = s.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

const GUESS = {
  email: /e-?mail/i,
  name: /^(full ?name|name|contact( name)?)$/i,
  first: /first ?name|given/i,
  last: /last ?name|surname|family/i,
  company: /company|organi[sz]ation|business|employer/i,
  website: /website|url|domain|site/i,
  tags: /tags?|group|segment|category|industry/i,
};
// which column holds what, guessed from the header row
export function guessColumns(header) {
  const map = {};
  for (const [k, re] of Object.entries(GUESS)) {
    const i = header.findIndex((h, j) => re.test(h) && !Object.values(map).includes(j));
    if (i >= 0) map[k] = i;
  }
  // no header with "email": use the first column that looks like addresses
  return map;
}
export function toContacts(rows, map, hasHeader = true) {
  const body = hasHeader ? rows.slice(1) : rows;
  const at = (r, k) => (map[k] != null && map[k] >= 0 ? r[map[k]] || '' : '');
  return body.map((r) => ({
    email: at(r, 'email'),
    name: at(r, 'name') || [at(r, 'first'), at(r, 'last')].filter(Boolean).join(' '),
    company: at(r, 'company'),
    website: at(r, 'website'),
    tags: at(r, 'tags'),
  })).filter((c) => c.email || c.name);
}
