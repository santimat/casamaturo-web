import type { AstroCookies } from 'astro';

export const ADMIN_COOKIE_NAME = 'cm_admin_session';

export function getApiBaseUrl(): string {
  const raw = import.meta.env.PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error('PUBLIC_API_URL no está definida en el entorno.');
  }
  return raw.replace(/\/+$/, '');
}

export function setAdminCookie(cookies: AstroCookies, token: string, maxAgeSeconds: number): void {
  cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export function clearAdminCookie(cookies: AstroCookies): void {
  cookies.delete(ADMIN_COOKIE_NAME, {
    path: '/',
  });
}

export function getAdminToken(cookies: AstroCookies): string | null {
  return cookies.get(ADMIN_COOKIE_NAME)?.value?.trim() || null;
}

export interface SessionVerificationResult {
  valid: boolean;
  unauthorized: boolean;
  expiresAt?: string;
}

export async function verifyAdminSession(token: string): Promise<SessionVerificationResult> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/session`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(5_000),
    });

    if (response.ok) {
      const data = (await response.json()) as { authenticated?: boolean; expiresAt?: string };
      return {
        valid: data.authenticated === true,
        unauthorized: data.authenticated !== true,
        expiresAt: data.expiresAt,
      };
    }

    return {
      valid: false,
      unauthorized: response.status === 401 || response.status === 403,
    };
  } catch {
    return {
      valid: false,
      unauthorized: false,
    };
  }
}
