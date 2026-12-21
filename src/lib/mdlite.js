/* The simple text format used for guide bodies and job descriptions:

   ## Heading            ### Smaller heading
   - bullet item          1. numbered item
   Plain lines are paragraphs (a blank line starts a new one). Links: [text](https://...)

   toBlocks() turns it into [type, value] blocks the pages draw; fromBlocks() goes back. */

export function toBlocks(text) {
  const blocks = [];
  let para = [];
  let list = null;
  const flushPara = () => { if (para.length) blocks.push(['p', para.join(' ')]); para = []; };
  const flushList = () => { if (list) blocks.push(list); list = null; };
  for (const raw of String(text || '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    let m;
    if (!line) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) { flushPara(); flushList(); blocks.push([m[1].length === 2 ? 'h2' : 'h3', m[2].trim()]); continue; }
    if ((m = line.match(/^[-*•]\s+(.+)$/))) { flushPara(); if (list?.[0] !== 'ul') { flushList(); list = ['ul', []]; } list[1].push(m[1]); continue; }
    if ((m = line.match(/^\d+[.)]\s+(.+)$/))) { flushPara(); if (list?.[0] !== 'ol') { flushList(); list = ['ol', []]; } list[1].push(m[1]); continue; }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return blocks;
}

export function fromBlocks(blocks) {
  return (blocks || []).map(([type, v]) => {
    if (type === 'h2') return `## ${v}`;
    if (type === 'h3') return `### ${v}`;
    if (type === 'ul') return v.map((x) => `- ${x}`).join('\n');
    if (type === 'ol') return v.map((x, i) => `${i + 1}. ${x}`).join('\n');
    return v;
  }).join('\n\n');
}
