import { FilterValidationError } from '@/lib/apiError';

// Values accepted by GET /bikes (see the API docs)
export const CATEGORIES = ['kids', 'mountain', 'urban', 'beach', 'foldable'] as const;
export const WHEEL_SIZES = ['12', '14', '16', '20', '24', '26', '27.5', '29', '700c'] as const;
export const FRAME_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const GEARS_COUNTS = ['6', '7', '8', '9', '10', '11', '12', '16', '18', '21', '24', '27', '30'] as const;
export const SORTS = ['newest', 'price_asc', 'price_desc'] as const;

export type Category = (typeof CATEGORIES)[number];
export type WheelSize = (typeof WHEEL_SIZES)[number];
export type FrameSize = (typeof FRAME_SIZES)[number];
export type GearsCount = (typeof GEARS_COUNTS)[number];
export type BikeSort = (typeof SORTS)[number];

/** What callers may pass (strings from inputs, numbers, booleans…) */
export interface BikeFiltersInput {
  q?: string | null;
  category?: string | null;
  wheelSize?: string | number | null;
  frameSize?: string | null;
  gearsCount?: string | number | null;
  brakeType?: string | null;
  gearsBrand?: string | null;
  hasGears?: boolean | string | null;
  sort?: string | null;
  page?: number | string | null;
  pageSize?: number | string | null;
}

/** Clean params, ready to send */
export interface BikeFilters {
  q?: string;
  category?: Category;
  wheelSize?: WheelSize;
  frameSize?: FrameSize;
  gearsCount?: GearsCount;
  brakeType?: string;
  gearsBrand?: string;
  hasGears?: boolean;
  sort?: BikeSort;
  page?: number;
  pageSize?: number;
}

export interface BikeColor {
  id: string;
  bikeId: string;
  name: string;
  hex: string;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

export interface Bike {
  id: string;
  bikeNumber?: number | null;
  brand: string;
  model: string;
  wheelSize: string;
  category: Category;
  slug: string;
  salePrice: number | null;
  description: string | null;
  frameType: string | null;
  frameSize: string | null;
  brakeType: string | null;
  /** true: has gears, false: explicitly none, null: unknown (not "none") */
  hasGears: boolean | null;
  gearsBrand: string | null;
  gearsCount: string | null;
  weightKg: number | null;
  maxWeightKg: number | null;
  /** Image URLs (e.g. Backblaze presigned URLs), in order (the first one is the cover) */
  images: string[] | null;
  keywords?: string[] | null;
  isActive: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
  colors: BikeColor[] | null;
}

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface BikesResponse {
  items: Bike[];
  pagination: Pagination;
}

export interface BikeFilterOptions {
  categories: Category[];
  wheelSizes: string[];
  frameSizes: string[];
  gearsCounts: string[];
  brakeTypes: string[];
  gearsBrands: string[];
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

// ── Shared tiny guards ────────────────────────────────────────────────────────

const CATEGORY_SET = new Set<string>(CATEGORIES);
const WHEEL_SIZE_SET = new Set<string>(WHEEL_SIZES);
const FRAME_SIZE_SET = new Set<string>(FRAME_SIZES);
const GEARS_COUNT_SET = new Set<string>(GEARS_COUNTS);
const SORT_SET = new Set<string>(SORTS);
const SLUG_RE = /^[a-z0-9][a-z0-9._-]*$/i;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isNullOr = <T>(v: unknown, guard: (x: unknown) => x is T): v is T | null => v === null || guard(v);
const isStrArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

/** The API treats an empty param (?category=) as missing: trim strings and drop empty values */
function blankToUndefined(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value ?? undefined;
}

function asString(value: unknown): unknown {
  return typeof value === 'number' ? String(value) : value;
}

function parseOptionalEnum<T extends string>(value: unknown, allowed: Set<string>, field: string): T | undefined {
  const clean = blankToUndefined(value);
  if (clean === undefined) return undefined;
  if (!isStr(clean) || !allowed.has(clean)) {
    throw new FilterValidationError(`Filtro inválido: ${field}`);
  }
  return clean as T;
}

function parseOptionalInt(value: unknown, field: string, min: number, max?: number): number | undefined {
  const clean = blankToUndefined(value);
  if (clean === undefined) return undefined;
  const n = typeof clean === 'number' ? clean : typeof clean === 'string' ? Number(clean) : NaN;
  if (!Number.isInteger(n) || n < min || (max !== undefined && n > max)) {
    throw new FilterValidationError(`Filtro inválido: ${field}`);
  }
  return n;
}

// ── Query params & slug parsers ───────────────────────────────────────────────

export function parseBikeFilters(input: BikeFiltersInput = {}): BikeFilters {
  const out: BikeFilters = {};

  const q = blankToUndefined(input.q);
  if (q !== undefined) {
    if (!isStr(q) || q.length > 100) throw new FilterValidationError('Filtro inválido: q');
    out.q = q;
  }

  const category = parseOptionalEnum<Category>(input.category, CATEGORY_SET, 'category');
  if (category !== undefined) out.category = category;

  const wheelSize = parseOptionalEnum<WheelSize>(asString(input.wheelSize), WHEEL_SIZE_SET, 'wheelSize');
  if (wheelSize !== undefined) out.wheelSize = wheelSize;

  const frameSize = parseOptionalEnum<FrameSize>(input.frameSize, FRAME_SIZE_SET, 'frameSize');
  if (frameSize !== undefined) out.frameSize = frameSize;

  const gearsCount = parseOptionalEnum<GearsCount>(asString(input.gearsCount), GEARS_COUNT_SET, 'gearsCount');
  if (gearsCount !== undefined) out.gearsCount = gearsCount;

  const brakeType = blankToUndefined(input.brakeType);
  if (brakeType !== undefined) {
    if (!isStr(brakeType)) throw new FilterValidationError('Filtro inválido: brakeType');
    out.brakeType = brakeType;
  }

  const gearsBrand = blankToUndefined(input.gearsBrand);
  if (gearsBrand !== undefined) {
    if (!isStr(gearsBrand)) throw new FilterValidationError('Filtro inválido: gearsBrand');
    out.gearsBrand = gearsBrand;
  }

  const hasGears = blankToUndefined(input.hasGears);
  if (hasGears !== undefined) {
    if (isBool(hasGears)) out.hasGears = hasGears;
    else if (hasGears === 'true' || hasGears === 'false') out.hasGears = hasGears === 'true';
    else throw new FilterValidationError('Filtro inválido: hasGears');
  }

  const sort = parseOptionalEnum<BikeSort>(input.sort, SORT_SET, 'sort');
  if (sort !== undefined) out.sort = sort;

  const page = parseOptionalInt(input.page, 'page', 1);
  if (page !== undefined) out.page = page;

  const pageSize = parseOptionalInt(input.pageSize, 'pageSize', 1, 50);
  if (pageSize !== undefined) out.pageSize = pageSize;

  return out;
}

/** A bike's slug (brand + model + wheel size), as it comes in the detail page URL */
export function parseBikeSlug(raw: unknown): string {
  if (!isStr(raw)) throw new FilterValidationError('Slug inválido');
  const slug = raw.trim();
  if (slug.length < 1 || slug.length > 200 || !SLUG_RE.test(slug)) {
    throw new FilterValidationError('Slug inválido');
  }
  return slug;
}

// ── Response validators ───────────────────────────────────────────────────────

function isBikeColor(v: unknown): v is BikeColor {
  return (
    isRecord(v) &&
    isStr(v.id) &&
    isStr(v.bikeId) &&
    isStr(v.name) &&
    isStr(v.hex) &&
    isNum(v.stock) &&
    isStr(v.createdAt) &&
    isStr(v.updatedAt)
  );
}

export function parsePagination(raw: unknown): ParseResult<Pagination> {
  if (!isRecord(raw)) return { ok: false, error: 'pagination debe ser un objeto' };
  if (
    !isNum(raw.page) ||
    !isNum(raw.pageSize) ||
    !isNum(raw.totalItems) ||
    !isNum(raw.totalPages) ||
    !isBool(raw.hasNextPage) ||
    !isBool(raw.hasPreviousPage)
  ) {
    return { ok: false, error: 'pagination con campos faltantes o de tipo inválido' };
  }
  return {
    ok: true,
    data: {
      page: raw.page,
      pageSize: raw.pageSize,
      totalItems: raw.totalItems,
      totalPages: raw.totalPages,
      hasNextPage: raw.hasNextPage,
      hasPreviousPage: raw.hasPreviousPage,
    },
  };
}

export function parseBikesEnvelope(raw: unknown): ParseResult<{ items: unknown[]; pagination: Pagination }> {
  if (!isRecord(raw) || !Array.isArray(raw.items)) {
    return { ok: false, error: 'la respuesta debe contener items[] y pagination' };
  }
  const pagination = parsePagination(raw.pagination);
  if (!pagination.ok) return pagination;
  return { ok: true, data: { items: raw.items, pagination: pagination.data } };
}

export function parseBike(raw: unknown): ParseResult<Bike> {
  if (!isRecord(raw)) return { ok: false, error: 'la bicicleta debe ser un objeto' };

  if (!isStr(raw.id)) return { ok: false, error: 'id inválido' };
  if (raw.bikeNumber !== undefined && raw.bikeNumber !== null && (!isNum(raw.bikeNumber) || !Number.isInteger(raw.bikeNumber))) {
    return { ok: false, error: 'bikeNumber inválido' };
  }
  if (!isStr(raw.brand)) return { ok: false, error: 'brand inválido' };
  if (!isStr(raw.model)) return { ok: false, error: 'model inválido' };
  if (!isStr(raw.wheelSize)) return { ok: false, error: 'wheelSize inválido' };
  if (!isStr(raw.category) || !CATEGORY_SET.has(raw.category)) return { ok: false, error: 'category inválido' };
  if (!isStr(raw.slug)) return { ok: false, error: 'slug inválido' };

  if (!isNullOr(raw.salePrice, isNum)) return { ok: false, error: 'salePrice inválido' };
  if (!isNullOr(raw.description, isStr)) return { ok: false, error: 'description inválido' };
  if (!isNullOr(raw.frameType, isStr)) return { ok: false, error: 'frameType inválido' };
  if (!isNullOr(raw.frameSize, isStr)) return { ok: false, error: 'frameSize inválido' };
  if (!isNullOr(raw.brakeType, isStr)) return { ok: false, error: 'brakeType inválido' };
  if (!isNullOr(raw.hasGears, isBool)) return { ok: false, error: 'hasGears inválido' };
  if (!isNullOr(raw.gearsBrand, isStr)) return { ok: false, error: 'gearsBrand inválido' };
  if (!isNullOr(raw.gearsCount, isStr)) return { ok: false, error: 'gearsCount inválido' };
  if (!isNullOr(raw.weightKg, isNum)) return { ok: false, error: 'weightKg inválido' };
  if (!isNullOr(raw.maxWeightKg, isNum)) return { ok: false, error: 'maxWeightKg inválido' };
  if (!isNullOr(raw.images, isStrArray)) return { ok: false, error: 'images inválido' };
  if (raw.keywords !== undefined && !isNullOr(raw.keywords, isStrArray)) return { ok: false, error: 'keywords inválido' };
  if (!isNullOr(raw.isActive, isBool)) return { ok: false, error: 'isActive inválido' };
  if (!isNullOr(raw.createdAt, isStr)) return { ok: false, error: 'createdAt inválido' };
  if (!isNullOr(raw.updatedAt, isStr)) return { ok: false, error: 'updatedAt inválido' };
  if (raw.colors !== null && (!Array.isArray(raw.colors) || !raw.colors.every(isBikeColor))) {
    return { ok: false, error: 'colors inválido' };
  }

  return {
    ok: true,
    data: {
      id: raw.id,
      ...(raw.bikeNumber !== undefined ? { bikeNumber: raw.bikeNumber } : {}),
      brand: raw.brand,
      model: raw.model,
      wheelSize: raw.wheelSize,
      category: raw.category as Category,
      slug: raw.slug,
      salePrice: raw.salePrice,
      description: raw.description,
      frameType: raw.frameType,
      frameSize: raw.frameSize,
      brakeType: raw.brakeType,
      hasGears: raw.hasGears,
      gearsBrand: raw.gearsBrand,
      gearsCount: raw.gearsCount,
      weightKg: raw.weightKg,
      maxWeightKg: raw.maxWeightKg,
      images: raw.images,
      ...(raw.keywords !== undefined ? { keywords: raw.keywords } : {}),
      isActive: raw.isActive,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      colors: raw.colors,
    },
  };
}

export function parseBikeFilterOptions(raw: unknown): ParseResult<BikeFilterOptions> {
  if (!isRecord(raw)) return { ok: false, error: 'filters debe ser un objeto' };
  if (!Array.isArray(raw.categories) || !raw.categories.every((c): c is Category => isStr(c) && CATEGORY_SET.has(c))) {
    return { ok: false, error: 'categories inválido' };
  }
  if (
    !isStrArray(raw.wheelSizes) ||
    !isStrArray(raw.frameSizes) ||
    !isStrArray(raw.gearsCounts) ||
    !isStrArray(raw.brakeTypes) ||
    !isStrArray(raw.gearsBrands)
  ) {
    return { ok: false, error: 'opciones de filtro inválidas' };
  }
  return {
    ok: true,
    data: {
      categories: raw.categories,
      wheelSizes: raw.wheelSizes,
      frameSizes: raw.frameSizes,
      gearsCounts: raw.gearsCounts,
      brakeTypes: raw.brakeTypes,
      gearsBrands: raw.gearsBrands,
    },
  };
}
