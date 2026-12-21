/* Build-time renderer: turns one address into finished HTML (see scripts/prerender.mjs). */
import { StrictMode } from 'react';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import App from './App';
import { allRoutes, headHtml, seoFor, SITE } from './seo';

export { allRoutes, SITE };

export async function render(url) {
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
    // keep every section inline in the HTML instead of moving big ones to the end
    // of the file to be swapped in by a script (that is only useful for streaming)
    { progressiveChunkSize: Number.MAX_SAFE_INTEGER },
  );
  const reader = prelude.getReader();
  const dec = new TextDecoder();
  let html = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
  }
  return { html: html + dec.decode(), head: headHtml(seoFor(url)) };
}
