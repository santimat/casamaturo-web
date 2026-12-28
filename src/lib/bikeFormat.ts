import type { Bike, Category } from '@/schemas/bikes';

/** Category names in Spanish: plural for the filter pills, uppercase for labels, plain for the spec sheet */
export const CATEGORY_LABELS: Record<Category, { pill: string; label: string; name: string }> = {
  mountain: { pill: 'MTB', label: 'MTB', name: 'MTB' },
  urban: { pill: 'Urbanas', label: 'URBANA', name: 'Urbana' },
  beach: { pill: 'Playeras', label: 'PLAYERA', name: 'Playera' },
  foldable: { pill: 'Plegables', label: 'PLEGABLE', name: 'Plegable' },
  kids: { pill: 'Infantiles', label: 'INFANTIL', name: 'Infantil' },
};

const pesos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const kilos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

/** "$ 1.249.000"; null when the bike has no price */
export const formatPrice = (price: number | null) => (price == null ? null : `$ ${pesos.format(price)}`);

/** Public catalog/detail price label: $0 renders as "Precio sin especificar" */
export const formatPublicPrice = (price: number | null) => {
  if (price == null) return 'Precio a consultar';
  if (price <= 0) return 'Precio sin especificar';
  return `$ ${pesos.format(price)}`;
};

/** "#1"; null when the bike has no number */
export const formatBikeNumber = (bikeNumber: number | null | undefined) => (bikeNumber == null ? null : `#${bikeNumber}`);

/** Valid http(s) image URLs for a bike, in order (the first one is the cover) */
export const bikeImages = (bike: Pick<Bike, 'images'>) =>
  (bike.images ?? []).map((url) => url.trim()).filter((url) => /^https?:\/\//i.test(url));

export const bikeName = (bike: Bike) => `${bike.brand} ${bike.model}`;

/** Detail page of a bike */
export const bikeHref = (bike: Pick<Bike, 'slug'>) => `/bicicleta?slug=${encodeURIComponent(bike.slug)}`;

/** "21 velocidades", "Sin cambios", or null when unknown (hasGears null is unknown, not "no gears") */
function gearsText(bike: Bike) {
  if (bike.gearsCount != null) return `${bike.gearsCount} velocidades`;
  return bike.hasGears === false ? 'Sin cambios' : null;
}

/** "Aluminio · 21 velocidades · Rodado 29": only the data that came filled in */
export function bikeSpecs(bike: Bike) {
  return [bike.frameType, gearsText(bike), `Rodado ${bike.wheelSize}`].filter(Boolean).join(' · ');
}

/** Rows of the spec sheet (Ficha técnica): only the data that came filled in */
export function bikeSpecRows(bike: Bike): [label: string, value: string][] {
  const transmission = [bike.gearsBrand, gearsText(bike)].filter(Boolean).join(' · ');
  const colors = (bike.colors ?? []).map((color) => color.name).join(' · ');
  const rows: [string, string | null][] = [
    ['Número', formatBikeNumber(bike.bikeNumber)],
    ['Categoría', CATEGORY_LABELS[bike.category].name],
    ['Cuadro', bike.frameType],
    ['Transmisión', transmission || null],
    ['Frenos', bike.brakeType],
    ['Rodado', bike.wheelSize],
    ['Talles', bike.frameSize],
    ['Colores', colors || null],
    ['Peso', bike.weightKg != null ? `${kilos.format(bike.weightKg)} kg` : null],
    ['Peso máximo', bike.maxWeightKg != null ? `${kilos.format(bike.maxWeightKg)} kg` : null],
  ];
  return rows.filter((row): row is [string, string] => row[1] != null && row[1] !== '');
}

export const resultsLabel = (total: number) =>
  total === 1 ? '1 modelo disponible' : `${total} modelos disponibles`;
