/**
 * Short-TTL client cache for presigned image URLs (e.g. Backblaze B2 / S3).
 *
 * The API signs a fresh presigned URL (new X-Amz-Date & X-Amz-Signature) on every request.
 * Because browsers key their HTTP cache by the full URL including query string, a rotating
 * signature causes a 100% cache miss on every reload, filter change, or page navigation—even
 * though B2 serves the object with `Cache-Control: public, max-age=31536000, immutable`.
 *
 * Reusing the same presigned URL per object path (`origin + pathname`) for a short window
 * lets the browser's native HTTP cache serve the image immediately.
 */

const STORAGE_KEY = 'cm:presigned-image-cache:v1';
/** Keep presigned URLs cached for up to 24 hours (well under the 7-day signature expiry) */
const PRESIGNED_TTL_MS = 24 * 60 * 60 * 1000;
/** Stop reusing a cached URL this long before its own X-Amz-Expires deadline */
const EXPIRY_BUFFER_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 200;

interface CacheEntry {
  url: string;
  expiresAt: number;
}

let memoryCache: Map<string, CacheEntry> | null = null;
const preconnectedOrigins = new Set<string>();
let saveScheduled = false;

function loadCache(): Map<string, CacheEntry> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map();
  if (typeof localStorage === 'undefined') return memoryCache;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryCache;
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (entry && typeof entry.url === 'string' && typeof entry.expiresAt === 'number' && entry.expiresAt > now) {
        memoryCache.set(key, entry);
      }
    }
  } catch {
    // Ignore storage errors (private browsing, corrupted data, etc.)
  }
  return memoryCache;
}

function flushCache(cache: Map<string, CacheEntry>): void {
  saveScheduled = false;
  if (typeof localStorage === 'undefined') return;
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
  } catch {
    // Ignore quota / storage errors
  }
}

/** Coalesces bursts of cache writes (e.g. rendering 12 catalog cards) into one localStorage write */
function saveCache(cache: Map<string, CacheEntry>): void {
  if (typeof localStorage === 'undefined' || saveScheduled) return;
  saveScheduled = true;
  queueMicrotask(() => flushCache(cache));
}

/** Parses `X-Amz-Date` + `X-Amz-Expires` from an S3/B2 presigned URL into a UTC epoch ms timestamp */
function parseSignedExpiry(parsed: URL): number | null {
  const amzDate = parsed.searchParams.get('X-Amz-Date');
  const amzExpires = parsed.searchParams.get('X-Amz-Expires');
  if (!amzDate || !amzExpires) return null;

  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(amzDate);
  const expiresSec = Number(amzExpires);
  if (!match || !Number.isFinite(expiresSec) || expiresSec <= 0) return null;

  const [, year, month, day, hour, minute, second] = match;
  const signedAt = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );
  return signedAt + expiresSec * 1000;
}

function getObjectKey(rawUrl: string): { key: string; parsed: URL } | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.search) return null;
    return { key: `${parsed.origin}${parsed.pathname}`, parsed };
  } catch {
    return null;
  }
}

/**
 * Returns a stable presigned URL for the given object path when a recent non-expired one is
 * cached, so the browser HTTP cache hits. Also returns `fallbackUrl` (the fresh URL) if the
 * cached one differs, in case the cached signature ever fails.
 */
export function resolvePresignedUrl(freshUrl: string): { url: string; fallbackUrl?: string } {
  const info = getObjectKey(freshUrl);
  if (!info) return { url: freshUrl };

  const cache = loadCache();
  const now = Date.now();
  const existing = cache.get(info.key);
  if (existing && existing.expiresAt > now) {
    return {
      url: existing.url,
      fallbackUrl: existing.url !== freshUrl ? freshUrl : undefined,
    };
  }

  const signedExpiry = parseSignedExpiry(info.parsed);
  const maxExpiry = now + PRESIGNED_TTL_MS;
  const expiresAt = signedExpiry != null ? Math.min(maxExpiry, signedExpiry - EXPIRY_BUFFER_MS) : maxExpiry;

  if (expiresAt > now) {
    cache.set(info.key, { url: freshUrl, expiresAt });
    saveCache(cache);
  }

  return { url: freshUrl };
}

/** Removes a cached presigned URL (e.g. if an image failed to load with a stale signature) */
export function invalidatePresignedUrl(rawUrl: string): void {
  const info = getObjectKey(rawUrl);
  if (!info) return;
  const cache = loadCache();
  if (cache.delete(info.key)) {
    saveCache(cache);
  }
}

/** Injects a `<link rel="preconnect">` once per image origin to warm up DNS + TLS early */
export function preconnectImageOrigin(rawUrl: string): void {
  if (typeof document === 'undefined') return;
  try {
    const { origin } = new URL(rawUrl);
    if (origin === location.origin || preconnectedOrigins.has(origin)) return;
    preconnectedOrigins.add(origin);
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    document.head.append(link);
  } catch {
    // Ignore invalid URLs
  }
}

/**
 * Assigns a presigned image URL to an `<img>` using the short-TTL cache.
 * If a cached URL fails to load and a fresh URL is available, it invalidates the cache
 * entry and retries once with the fresh URL before invoking `onFinalError`.
 */
export function loadCachedBikeImage(img: HTMLImageElement, freshUrl: string, onFinalError: () => void): void {
  const { url, fallbackUrl } = resolvePresignedUrl(freshUrl);
  preconnectImageOrigin(url);

  if (fallbackUrl) {
    img.addEventListener(
      'error',
      () => {
        invalidatePresignedUrl(url);
        img.addEventListener('error', onFinalError, { once: true });
        img.src = fallbackUrl;
      },
      { once: true }
    );
  } else {
    img.addEventListener('error', onFinalError, { once: true });
  }

  img.src = url;
}
