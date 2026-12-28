import { defineMiddleware } from 'astro:middleware';
import { clearAdminCookie, getAdminToken, verifyAdminSession } from '@/lib/adminAuth';

function normalizePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const path = normalizePath(context.url.pathname);
  const isAdminPage = path === '/admin' || path.startsWith('/admin/');
  const isLoginPage = path === '/acceso';

  if (!isAdminPage && !isLoginPage) {
    return next();
  }

  const token = getAdminToken(context.cookies);

  if (isAdminPage) {
    if (!token) {
      return context.redirect('/acceso');
    }

    const session = await verifyAdminSession(token);
    if (!session.valid) {
      if (session.unauthorized) {
        clearAdminCookie(context.cookies);
      }
      return context.redirect('/acceso');
    }

    return next();
  }

  // /acceso: si ya hay sesión válida, redirigimos al panel
  if (token) {
    const session = await verifyAdminSession(token);
    if (session.valid) {
      return context.redirect('/admin');
    }
    if (session.unauthorized) {
      clearAdminCookie(context.cookies);
    }
  }

  return next();
});
