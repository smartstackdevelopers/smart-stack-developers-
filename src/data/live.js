/* Fresh content from the admin API. Pages first draw the copy saved at build time
   (so the pre-rendered HTML and the first browser render match), then swap in the
   latest published version once it arrives. */
import { useEffect, useState } from 'react';
import { EVENTS, INSIGHTS, JOBS, LANDING, LEGAL, SITE_SETTINGS, STORIES } from './content';

export const API = '/api/v1';
const BASE = { posts: INSIGHTS, projects: STORIES, jobs: JOBS, landing: LANDING, events: EVENTS };
const cache = new Map();

function load(path) {
  if (!cache.has(path)) {
    const p = fetch(`${API}/public/${path}`, { headers: { accept: 'application/json' } })
      .then(async (r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject(new Error(`HTTP ${r.status}`))));
    cache.set(path, p);
    // a failed request may be retried on the next page
    p.catch(() => cache.delete(path));
  }
  return cache.get(path);
}

/** A list (posts, projects or jobs), starting from the build-time copy. */
export function useLive(kind) {
  const [list, setList] = useState(BASE[kind]);
  useEffect(() => {
    let on = true;
    load(kind).then((x) => { if (on && Array.isArray(x)) setList(x); }).catch(() => {});
    return () => { on = false; };
  }, [kind]);
  return list;
}

/** One item by slug. state: 'ready' | 'loading' | 'missing'. */
export function useLiveItem(kind, slug, initial) {
  const [item, setItem] = useState(initial || null);
  const [state, setState] = useState(initial ? 'ready' : 'loading');
  useEffect(() => {
    let on = true;
    setItem(initial || null);
    setState(initial ? 'ready' : 'loading');
    load(`${kind}/${encodeURIComponent(slug)}`)
      .then((x) => { if (!on) return; if (x) { setItem(x); setState('ready'); } else if (!initial) setState('missing'); })
      .catch(() => { if (on && !initial) setState('missing'); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, slug]);
  return [item, state];
}

/** Privacy / Cookie / Security texts: the build-time copy first, then the latest from the admin. */
export function useLegal() {
  const [s, set] = useState(LEGAL);
  useEffect(() => { load('legal').then((x) => x && set(x)).catch(() => {}); }, []);
  return s;
}

export function useSettings() {
  const [s, set] = useState(SITE_SETTINGS);
  useEffect(() => { load('settings').then((x) => x && set(x)).catch(() => {}); }, []);
  return s;
}
