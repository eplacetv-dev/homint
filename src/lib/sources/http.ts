// עזר משותף לפניות למקורות חיצוניים: timeout, retry ומטמון קצר.

const cache = new Map<string, { at: number; data: unknown }>();
const TTL_MS = 1000 * 60 * 60 * 6; // 6 שעות

export async function fetchJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number; cacheKey?: string } = {},
): Promise<T> {
  const key = init.cacheKey ?? `${init.method ?? "GET"} ${url} ${init.body ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T;

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 12_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
      const data = (await res.json()) as T;
      cache.set(key, { at: Date.now(), data });
      return data;
    } catch (e) {
      lastErr = e;
    } finally {
      clearTimeout(t);
    }
  }
  throw lastErr;
}

export const now = () => new Date().toISOString();
