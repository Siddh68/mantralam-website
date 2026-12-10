// The live catalogue API (engine/worker): Drive changes reach the site through it without
// republishing. If it is unset or unreachable, the copy bundled with the site is used.
const API = (import.meta.env.VITE_CATALOGUE_API as string | undefined)?.replace(/\/$/, '') || '';

export async function fetchLive<T>(name: 'media-manifest' | 'catalogue-products' | 'product-media', fallback: () => Promise<T>): Promise<T> {
  if (API) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`${API}/v1/${name}`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) return (await res.json()) as T;
    } catch {
      /* fall back to the bundled copy */
    }
  }
  return fallback();
}
