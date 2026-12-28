import type { APIRoute } from 'astro';
import { clearAdminCookie, getAdminToken, getApiBaseUrl } from '@/lib/adminAuth';

export const prerender = false;

export const POST: APIRoute = async ({ cookies }) => {
  const token = getAdminToken(cookies);

  if (token) {
    try {
      await fetch(`${getApiBaseUrl()}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      // Limpiamos la cookie local aunque el back no responda
    }
  }

  clearAdminCookie(cookies);
  return Response.json({ ok: true });
};
