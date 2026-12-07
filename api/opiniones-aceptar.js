// GET  /api/opiniones-aceptar?d=..&s=..  – página con la opinión y el botón «Publicar»
// POST /api/opiniones-aceptar            – publica la opinión (la guarda en Vercel Blob)
// Publicar exige pulsar el botón (POST), así que abrir el enlace (p. ej. un escáner de correo) no publica nada.
import crypto from 'node:crypto';
import { put } from '@vercel/blob';
import { unpackReview, sign, esc, stars } from './_opiniones-lib.js';

const page = (title, body) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#12241d;color:#f4ecdc;font:16px/1.6 system-ui,sans-serif;padding:20px}main{max-width:560px;width:100%;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:32px}h1{font-family:Georgia,serif;font-weight:400;margin:0 0 16px}.st{color:#d9b26a;font-size:24px}blockquote{margin:16px 0;padding:14px 16px;background:rgba(255,255,255,.05);border-radius:14px;white-space:pre-wrap}button,a.b{display:inline-block;background:#d9b26a;color:#12241d;border:0;border-radius:999px;padding:14px 24px;font:600 16px system-ui;cursor:pointer;text-decoration:none}small{color:#a9b3aa}</style></head><body><main>${body}</main></body></html>`;

export default async function handler(req, res) {
  const q = req.method === 'POST' ? req.body || {} : req.query || {};
  const review = unpackReview(q.d, q.s);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!review) return res.status(400).send(page('Enlace no válido', '<h1>Enlace no válido</h1><p>Este enlace de aprobación no es correcto.</p>'));

  const view = `<p><b>${esc(review.name)}</b></p><div class="st">${stars(review.rating)}</div><blockquote>${esc(review.comment)}</blockquote>`;

  if (req.method === 'GET') {
    return res.status(200).send(page('Aprobar opinión', `<h1>¿Publicar esta opinión?</h1>${view}
      <form method="post"><input type="hidden" name="d" value="${esc(q.d)}"><input type="hidden" name="s" value="${esc(q.s)}"><button type="submit">Publicar en la web</button></form>
      <p><small>Si no la quieres publicar, simplemente cierra esta página.</small></p>`));
  }
  if (req.method !== 'POST') return res.status(405).send('');

  // Nombre de archivo fijo según la firma: pulsar dos veces no duplica la opinión
  const id = crypto.createHash('sha256').update(sign(String(q.d))).digest('hex').slice(0, 20);
  await put(`opiniones/${id}.json`, JSON.stringify({ ...review, approvedAt: Date.now() }), {
    access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
  });
  return res.status(200).send(page('Opinión publicada', `<h1>Publicada ✓</h1>${view}<p><a class="b" href="/#opiniones">Ver en la web</a></p><p><small>La opinión aparecerá en la web en un minuto aproximadamente.</small></p>`));
}
