import { z } from 'zod';
import { api } from '@/lib/configAxios';
import { InvalidResponseError } from '@/lib/apiError';
import {
  BikeFilterOptionsSchema,
  BikeFiltersSchema,
  BikeSchema,
  BikeSlugSchema,
  PaginationSchema,
  type Bike,
  type BikeFilterOptions,
  type BikeFiltersInput,
  type BikesResponse,
} from '@/schemas/bikes';

// The envelope is checked strictly; each bike is checked on its own (see getBikes)
const BikesEnvelopeSchema = z.object({
  items: z.array(z.unknown()),
  pagination: PaginationSchema,
});

/** Parses a response, turning a shape mismatch into an InvalidResponseError */
function parseResponse<T extends z.ZodType>(schema: T, data: unknown, endpoint: string): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) throw new InvalidResponseError(endpoint, result.error);
  return result.data;
}

/**
 * GET /bikes: one page of active bikes. Filters are validated (and cleaned: empty values are
 * dropped) with zod before the request; an invalid filter throws a ZodError.
 * A bike that doesn't match the schema is skipped (and logged) instead of failing the whole page;
 * `skipped` says how many were left out.
 */
export async function getBikes(
  filters: BikeFiltersInput = {},
  signal?: AbortSignal
): Promise<BikesResponse & { skipped: number }> {
  const params = BikeFiltersSchema.parse(filters);
  const { data } = await api.get('/bikes', { params, signal });
  const { items, pagination } = parseResponse(BikesEnvelopeSchema, data, '/bikes');

  const bikes: Bike[] = [];
  items.forEach((item, index) => {
    const result = BikeSchema.safeParse(item);
    if (result.success) {
      bikes.push(result.data);
    } else {
      const id = (item as { id?: unknown } | null)?.id ?? `#${index}`;
      console.warn(`Bici ${String(id)} omitida: no coincide con el schema.`, z.prettifyError(result.error));
    }
  });

  /** skipped: bikes of this page left out because they didn't match the schema */
  return { items: bikes, pagination, skipped: items.length - bikes.length };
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
 * this walks GET /bikes (50 per page) until it finds it. An invalid slug throws a ZodError.
 */
export async function getBikeBySlug(slug: string, signal?: AbortSignal): Promise<Bike | null> {
  const wanted = BikeSlugSchema.parse(slug);
  for (let page = 1; ; page++) {
    const { items, pagination } = await getBikes({ page, pageSize: 50 }, signal);
    const bike = items.find((item) => item.slug === wanted);
    if (bike) return bike;
    if (!pagination.hasNextPage) return null;
  }
}

/** GET /bikes/filters: the filter values that exist in the active catalog */
export async function getBikeFilterOptions(signal?: AbortSignal): Promise<BikeFilterOptions> {
  const { data } = await api.get('/bikes/filters', { signal });
  return parseResponse(BikeFilterOptionsSchema, data, '/bikes/filters');
}
