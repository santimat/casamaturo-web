import type { APIRoute } from 'astro';
import { clearAdminCookie, getAdminToken, getApiBaseUrl } from '@/lib/adminAuth';

export const prerender = false;

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/gif',
]);

export const POST: APIRoute = async ({ request, cookies }) => {
  const token = getAdminToken(cookies);
  if (!token) {
    return Response.json({ message: 'No autenticado.' }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ message: 'Enviá el archivo como multipart/form-data.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ message: 'Seleccioná una imagen válida.' }, { status: 400 });
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return Response.json(
      { message: 'Formato de imagen no soportado. Usá JPG, PNG, WebP, AVIF, HEIC o GIF.' },
      { status: 400 },
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return Response.json({ message: 'La imagen supera el límite de 15 MB.' }, { status: 400 });
  }

  const optimized = formData.get('optimized') === 'true';

  let apiResponse: Response;
  try {
    const buffer = await file.arrayBuffer();
    const headers: Record<string, string> = {
      'Content-Type': file.type,
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (optimized && file.type.toLowerCase() === 'image/webp') {
      headers['X-Image-Optimized'] = 'true';
    }

    apiResponse = await fetch(`${getApiBaseUrl()}/admin/bikes/images`, {
      method: 'POST',
      headers,
      body: buffer,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return Response.json({ message: 'No pudimos subir la imagen al servidor.' }, { status: 502 });
  }

  if (apiResponse.status === 401) {
    clearAdminCookie(cookies);
  }

  const data = await apiResponse.json().catch(() => ({ message: 'Respuesta inválida del servidor.' }));
  return Response.json(data, { status: apiResponse.status });
};
