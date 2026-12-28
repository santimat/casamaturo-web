import type { APIRoute } from 'astro';
import { clearAdminCookie, getAdminToken, getApiBaseUrl } from '@/lib/adminAuth';

export const prerender = false;

export const GET: APIRoute = async ({ url, cookies }) => {
  const token = getAdminToken(cookies);
  if (!token) {
    return Response.json({ message: 'No autenticado.' }, { status: 401 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${getApiBaseUrl()}/admin/bikes${url.search}`, {
      method: 'GET',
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

export const POST: APIRoute = async ({ request, cookies }) => {
  const token = getAdminToken(cookies);
  if (!token) {
    return Response.json({ message: 'No autenticado.' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ message: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${getApiBaseUrl()}/admin/bikes`, {
      method: 'POST',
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
