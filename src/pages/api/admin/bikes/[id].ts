import type { APIRoute } from 'astro';
import { clearAdminCookie, getAdminToken, getApiBaseUrl } from '@/lib/adminAuth';

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const token = getAdminToken(cookies);
  if (!token) {
    return Response.json({ message: 'No autenticado.' }, { status: 401 });
  }

  const id = params.id;
  if (!id) {
    return Response.json({ message: 'ID de bicicleta requerido.' }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${getApiBaseUrl()}/admin/bikes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return Response.json({ message: 'No pudimos conectarnos con el servidor.' }, { status: 502 });
  }

  if (apiResponse.status === 401) {
    clearAdminCookie(cookies);
  }

  const data = await apiResponse.json().catch(() => ({ message: 'Respuesta inválida del servidor.' }));
  return Response.json(data, { status: apiResponse.status });
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  const token = getAdminToken(cookies);
  if (!token) {
    return Response.json({ message: 'No autenticado.' }, { status: 401 });
  }

  const id = params.id;
  if (!id) {
    return Response.json({ message: 'ID de bicicleta requerido.' }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${getApiBaseUrl()}/admin/bikes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return Response.json({ message: 'No pudimos conectarnos con el servidor.' }, { status: 502 });
  }

  if (apiResponse.status === 401) {
    clearAdminCookie(cookies);
  }

  const data = await apiResponse.json().catch(() => ({ message: 'Respuesta inválida del servidor.' }));
  return Response.json(data, { status: apiResponse.status });
};
