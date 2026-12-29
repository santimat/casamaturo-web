/** The API answered, but with data that doesn't match the expected shape */
export class InvalidResponseError extends Error {
  constructor(
    public readonly endpoint: string,
    cause: unknown
  ) {
    super(`Respuesta inválida de ${endpoint}`, { cause });
    this.name = 'InvalidResponseError';
  }
}

/** A caller passed invalid filter values or an invalid slug */
export class FilterValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FilterValidationError';
  }
}

/** The API returned a non-2xx HTTP status */
export class ApiHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly endpoint: string
  ) {
    super(`HTTP ${status} en ${endpoint}`);
    this.name = 'ApiHttpError';
  }
}

/** The request exceeded the configured timeout */
export class ApiTimeoutError extends Error {
  constructor(public readonly endpoint: string) {
    super(`Timeout al consultar ${endpoint}`);
    this.name = 'ApiTimeoutError';
  }
}

/** Fetch failed before receiving an HTTP response (offline, DNS, CORS, connection refused) */
export class ApiNetworkError extends Error {
  constructor(
    public readonly endpoint: string,
    cause: unknown
  ) {
    super(`Error de red al consultar ${endpoint}`, { cause });
    this.name = 'ApiNetworkError';
  }
}

export function isRequestCancelled(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export type ApiErrorKind = 'offline' | 'unreachable' | 'timeout' | 'server' | 'request' | 'invalid' | 'filters' | 'unknown';

const MESSAGES: Record<ApiErrorKind, string> = {
  offline: 'Parece que no tenés conexión. Revisá tu internet e intentá de nuevo.',
  unreachable: 'No pudimos obtener las bicicletas en este momento. Intentá de nuevo en unos minutos.',
  timeout: 'El servidor está tardando demasiado en responder. Intentá de nuevo.',
  server: 'El servidor tuvo un problema. Intentá de nuevo en unos minutos.',
  request: 'No pudimos procesar esa búsqueda. Probá con otros filtros.',
  invalid: 'Recibimos datos que no pudimos leer. Intentá de nuevo más tarde.',
  filters: 'Alguno de los filtros no es válido. Revisalos e intentá de nuevo.',
  unknown: 'Algo salió mal al cargar las bicicletas. Intentá de nuevo.',
};

/** Classifies a failed request so the UI can say what actually went wrong */
export function describeApiError(error: unknown): { kind: ApiErrorKind; message: string } {
  const kind = classify(error);
  return { kind, message: MESSAGES[kind] };
}

function classify(error: unknown): ApiErrorKind {
  if (error instanceof InvalidResponseError) return 'invalid';
  if (error instanceof FilterValidationError) return 'filters';
  if (error instanceof ApiTimeoutError) return 'timeout';
  if (error instanceof ApiHttpError) {
    if (error.status >= 500) return 'server';
    if (error.status === 400 || error.status === 422) return 'request';
    return 'unreachable';
  }
  if (error instanceof ApiNetworkError) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    return 'unreachable';
  }
  return 'unknown';
}
