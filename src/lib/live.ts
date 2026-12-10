// Live catalogue data written by the Drive engine (public data repo, see engine/README.md):
// Drive changes reach the site without republishing. If it is unset or unreachable, the copy
// bundled with the site is used.
const DATA = (import.meta.env.VITE_CATALOGUE_DATA as string | undefined)?.replace(/\/$/, '') || '';

export async function fetchLive<T>(name: 'media-manifest' | 'catalogue-products' | 'product-media', fallback: () => Promise<T>): Promise<T> {
  if (DATA) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`${DATA}/${name}.json`, { signal: ctrl.signal, cache: 'no-cache' });
      clearTimeout(timer);
      if (res.ok) return (await res.json()) as T;
    } catch {
      /* fall back to the bundled copy */
    }
  }
  return fallback();
}
