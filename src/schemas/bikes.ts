import { z } from 'zod';

// Values accepted by GET /bikes (see the API docs)
export const CATEGORIES = ['kids', 'mountain', 'urban', 'beach', 'foldable'] as const;
export const WHEEL_SIZES = ['12', '14', '16', '20', '24', '26', '27.5', '29', '700c'] as const;
export const FRAME_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const GEARS_COUNTS = ['6', '7', '8', '9', '10', '11', '12', '16', '18', '21', '24', '27', '30'] as const;
export const SORTS = ['newest', 'price_asc', 'price_desc'] as const;

/** The API treats an empty param (?category=) as missing: trim strings and drop empty values */
const blankToUndefined = (value: unknown) => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value ?? undefined;
};

const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());

/** gearsCount and wheelSize travel as strings ("21", "27.5"), but accept numbers too */
const asString = (value: unknown) => (typeof value === 'number' ? String(value) : value);

// ── Query params of GET /bikes ────────────────────────────────────────────────

export const BikeFiltersSchema = z.object({
  q: optional(z.string().max(100)),
  category: optional(z.enum(CATEGORIES)),
  wheelSize: optional(z.preprocess(asString, z.enum(WHEEL_SIZES))),
  frameSize: optional(z.enum(FRAME_SIZES)),
  gearsCount: optional(z.preprocess(asString, z.enum(GEARS_COUNTS))),
  brakeType: optional(z.string()),
  gearsBrand: optional(z.string()),
  hasGears: optional(z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])),
  sort: optional(z.enum(SORTS)),
  page: optional(z.coerce.number().int().min(1)),
  pageSize: optional(z.coerce.number().int().min(1).max(50)),
});

/** A bike's slug (brand + model + wheel size), as it comes in the detail page URL */
export const BikeSlugSchema = z.string().trim().min(1).max(200).regex(/^[a-z0-9][a-z0-9._-]*$/i);

/** What callers may pass (strings from inputs, numbers, booleans…) */
export type BikeFiltersInput = z.input<typeof BikeFiltersSchema>;
/** Clean params, ready to send */
export type BikeFilters = z.output<typeof BikeFiltersSchema>;

// ── Responses ─────────────────────────────────────────────────────────────────

export const BikeColorSchema = z.object({
  id: z.string(),
  bikeId: z.string(),
  name: z.string(),
  hex: z.string(),
  stock: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const BikeSchema = z.object({
  id: z.string(),
  bikeNumber: z.number().int().nullable().optional(),
  brand: z.string(),
  model: z.string(),
  wheelSize: z.string(),
  category: z.enum(CATEGORIES),
  slug: z.string(),
  // Everything below may come as null when it wasn't filled in
  salePrice: z.number().nullable(),
  description: z.string().nullable(),
  frameType: z.string().nullable(),
  frameSize: z.string().nullable(),
  brakeType: z.string().nullable(),
  /** true: has gears, false: explicitly none, null: unknown (not "none") */
  hasGears: z.boolean().nullable(),
  gearsBrand: z.string().nullable(),
  gearsCount: z.string().nullable(),
  weightKg: z.number().nullable(),
  maxWeightKg: z.number().nullable(),
  /** Image URLs (e.g. Backblaze presigned URLs), in order (the first one is the cover) */
  images: z.array(z.string()).nullable(),
  keywords: z.array(z.string()).nullable().optional(),
  isActive: z.boolean().nullable(),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
  colors: z.array(BikeColorSchema).nullable(),
});

export const PaginationSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalItems: z.number(),
  totalPages: z.number(),
  hasNextPage: z.boolean(),
  hasPreviousPage: z.boolean(),
});

export const BikesResponseSchema = z.object({
  items: z.array(BikeSchema),
  pagination: PaginationSchema,
});

/** GET /bikes/filters: only values that exist in the active catalog */
export const BikeFilterOptionsSchema = z.object({
  categories: z.array(z.enum(CATEGORIES)),
  wheelSizes: z.array(z.string()),
  frameSizes: z.array(z.string()),
  gearsCounts: z.array(z.string()),
  brakeTypes: z.array(z.string()),
  gearsBrands: z.array(z.string()),
});

export type Category = (typeof CATEGORIES)[number];
export type Bike = z.infer<typeof BikeSchema>;
export type BikeColor = z.infer<typeof BikeColorSchema>;
export type Pagination = z.infer<typeof PaginationSchema>;
export type BikesResponse = z.infer<typeof BikesResponseSchema>;
export type BikeFilterOptions = z.infer<typeof BikeFilterOptionsSchema>;
