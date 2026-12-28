import axios from 'axios';
import { ZodError } from 'zod';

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
  // The service validates filters before sending them
  if (error instanceof ZodError) return 'filters';
  if (axios.isAxiosError(error)) {
    if (error.response) {
      const { status } = error.response;
      if (status >= 500) return 'server';
      if (status === 400 || status === 422) return 'request';
      return 'unreachable';
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'timeout';
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
    return 'unreachable';
  }
  return 'unknown';
}
