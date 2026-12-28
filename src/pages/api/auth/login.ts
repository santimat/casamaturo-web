import type { APIRoute } from 'astro';
import { getApiBaseUrl, setAdminCookie } from '@/lib/adminAuth';

export const prerender = false;

interface LoginApiResponse {
  token?: string;
  expiresAt?: string;
  maxAgeSeconds?: number;
  message?: string;
  error?: string;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return Response.json({ message: 'Cuerpo de la solicitud inválido.' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return Response.json({ message: 'Ingresá la contraseña de administración.' }, { status: 400 });
  }

  let apiResponse: Response;
  try {
    apiResponse = await fetch(`${getApiBaseUrl()}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return Response.json(
      { message: 'No pudimos conectarnos con el servidor de autenticación.' },
      { status: 502 },
    );
  }

  const data = (await apiResponse.json().catch(() => ({}))) as LoginApiResponse;

  if (!apiResponse.ok) {
    return Response.json(
      { message: data.message || data.error || 'No se pudo iniciar sesión.' },
      { status: apiResponse.status },
    );
  }

  if (!data.token || typeof data.maxAgeSeconds !== 'number') {
    return Response.json({ message: 'Respuesta inválida del servidor.' }, { status: 502 });
  }

  setAdminCookie(cookies, data.token, data.maxAgeSeconds);

  return Response.json({
    ok: true,
    expiresAt: data.expiresAt ?? null,
  });
};
