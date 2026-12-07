// Funciones comunes de las opiniones: firma de los enlaces de aprobación (HMAC) y validación
import crypto from 'node:crypto';

export const SECRET = process.env.OPINIONES_SECRET || '';
export const ADMIN_EMAIL = process.env.OPINIONES_EMAIL || 'luceamediaes@gmail.com';

// La sección solo se muestra cuando todo lo necesario está configurado en Vercel
export const configured = () => Boolean(SECRET && process.env.RESEND_API_KEY && process.env.BLOB_READ_WRITE_TOKEN);

const b64u = (buf) => Buffer.from(buf).toString('base64url');
export const sign = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');

export function packReview(r) {
  const d = b64u(JSON.stringify(r));
  return { d, s: sign(d) };
}

export function unpackReview(d, s) {
  if (!SECRET || !d || !s) return null;
  const good = sign(String(d));
  const a = Buffer.from(good), b = Buffer.from(String(s));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(String(d), 'base64url').toString('utf8')); } catch { return null; }
}

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function clean(body) {
  const name = String(body?.name || '').trim().slice(0, 60);
  const comment = String(body?.comment || '').trim().slice(0, 600);
  const rating = Math.round(Number(body?.rating));
  if (!name || !comment || !(rating >= 1 && rating <= 5)) return null;
  return { name, comment, rating };
}

export const baseUrl = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
