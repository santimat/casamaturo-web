import { api } from '@/lib/apiClient';
import { InvalidResponseError } from '@/lib/apiError';
import {
  parseBike,
  parseBikeFilterOptions,
  parseBikeFilters,
  parseBikesEnvelope,
  parseBikeSlug,
  type Bike,
  type BikeFilterOptions,
  type BikeFilters,
  type BikeFiltersInput,
  type BikesResponse,
  type ParseResult,
} from '@/schemas/bikes';

const CACHE_PREFIX = 'cm:bikes-api:v1:';
/** Short TTL for bike list / detail API responses (2 minutes) */
const BIKES_CACHE_TTL_MS = 2 * 60 * 1000;
/** Short TTL for filter options (5 minutes) */
const FILTERS_CACHE_TTL_MS = 5 * 60 * 1000;

interface TimedEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, TimedEntry<unknown>>();

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const inMemory = memoryCache.get(key) as TimedEntry<T> | undefined;
  if (inMemory) {
    if (inMemory.expiresAt > now) return inMemory.value;
    memoryCache.delete(key);
  }
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TimedEntry<T>;
    if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
      memoryCache.set(key, parsed);
      return parsed.value;
    }
    sessionStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeCache<T>(key: string, value: T, ttlMs: number): void {
  const entry: TimedEntry<T> = { value, expiresAt: Date.now() + ttlMs };
  memoryCache.set(key, entry);
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore quota / storage errors
  }
}

function bikesCacheKey(params: BikeFilters): string {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `list:${JSON.stringify(entries)}`;
}

/** Parses a response, turning a shape mismatch into an InvalidResponseError */
function parseResponse<T>(parser: (data: unknown) => ParseResult<T>, data: unknown, endpoint: string): T {
  const result = parser(data);
  if (!result.ok) throw new InvalidResponseError(endpoint, result.error);
  return result.data;
}

/**
 * GET /bikes: one page of active bikes. Filters are validated (and cleaned: empty values are
 * dropped) before the request; an invalid filter throws a FilterValidationError.
 * A bike that doesn't match the expected shape is skipped (and logged) instead of failing the
 * whole page; `skipped` says how many were left out.
 */
export async function getBikes(
  filters: BikeFiltersInput = {},
  signal?: AbortSignal
): Promise<BikesResponse & { skipped: number }> {
  const params = parseBikeFilters(filters);
  const cacheKey = bikesCacheKey(params);
  const cached = readCache<BikesResponse & { skipped: number }>(cacheKey);
  if (cached) return cached;

  const { data } = await api.get('/bikes', { params: params as Record<string, unknown>, signal });
  const { items, pagination } = parseResponse(parseBikesEnvelope, data, '/bikes');

  const bikes: Bike[] = [];
  items.forEach((item, index) => {
    const result = parseBike(item);
    if (result.ok) {
      bikes.push(result.data);
    } else {
      const id = (item as { id?: unknown } | null)?.id ?? `#${index}`;
      console.warn(`Bici ${String(id)} omitida: no coincide con el schema.`, result.error);
    }
  });

  /** skipped: bikes of this page left out because they didn't match the schema */
  const response = { items: bikes, pagination, skipped: items.length - bikes.length };
  writeCache(cacheKey, response, BIKES_CACHE_TTL_MS);
  for (const bike of bikes) {
    writeCache(`slug:${bike.slug}`, bike, BIKES_CACHE_TTL_MS);
  }
  return response;
}

/** Every active bike matching the filters, walking all pages (50 per request, the API maximum) */
export async function getAllBikes(
  filters: Omit<BikeFiltersInput, 'page' | 'pageSize'> = {},
  signal?: AbortSignal
): Promise<Bike[]> {
  const bikes: Bike[] = [];
  for (let page = 1; ; page++) {
    const { items, pagination } = await getBikes({ ...filters, page, pageSize: 50 }, signal);
    bikes.push(...items);
    if (!pagination.hasNextPage) return bikes;
  }
}

/**
 * One bike by its slug, or null when no active bike has it. The API has no detail endpoint, so
 * this walks GET /bikes (50 per page) until it finds it. An invalid slug throws a FilterValidationError.
 */
export async function getBikeBySlug(slug: string, signal?: AbortSignal): Promise<Bike | null> {
  const wanted = parseBikeSlug(slug);
  const cached = readCache<Bike>(`slug:${wanted}`);
  if (cached) return cached;

  for (let page = 1; ; page++) {
    const { items, pagination } = await getBikes({ page, pageSize: 50 }, signal);
    const bike = items.find((item) => item.slug === wanted);
    if (bike) return bike;
    if (!pagination.hasNextPage) return null;
  }
}

/**
 * Returns the full list of active bikes if it's already cached from a full-page fetch
 * (e.g. `getBikeBySlug` walking pageSize=50), so callers like "Otras bicicletas" avoid
 * making redundant API requests on the same page load.
 */
export function getCachedFullBikeList(): Bike[] | null {
  const full = readCache<BikesResponse & { skipped: number }>(bikesCacheKey({ page: 1, pageSize: 50 }));
  if (full && !full.pagination.hasNextPage) return full.items;
  const catalogPage1 = readCache<BikesResponse & { skipped: number }>(
    bikesCacheKey({ page: 1, pageSize: 12, sort: 'newest' })
  );
  if (catalogPage1 && !catalogPage1.pagination.hasNextPage) return catalogPage1.items;
  return null;
}

/** GET /bikes/filters: the filter values that exist in the active catalog */
export async function getBikeFilterOptions(signal?: AbortSignal): Promise<BikeFilterOptions> {
  const cached = readCache<BikeFilterOptions>('filters');
  if (cached) return cached;

  const { data } = await api.get('/bikes/filters', { signal });
  const parsed = parseResponse(parseBikeFilterOptions, data, '/bikes/filters');
  writeCache('filters', parsed, FILTERS_CACHE_TTL_MS);
  return parsed;
}
