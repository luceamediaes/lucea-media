// GET  /api/opiniones          – opiniones aprobadas para mostrar en la web
// GET  /api/opiniones?estado   – { activo: true/false } según si está configurado en Vercel
// POST /api/opiniones          – recibe una opinión y envía un email con el enlace para aprobarla
//                                (nada se publica en la web sin aprobación)
import { list } from '@vercel/blob';
import { configured, ADMIN_EMAIL, packReview, clean, esc, stars, baseUrl } from './_opiniones-lib.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    if ('estado' in (req.query || {})) {
      res.setHeader('Cache-Control', 's-maxage=60');
      return res.status(200).json({ activo: configured() });
    }
    if (!configured()) return res.status(200).json([]);
    try {
      const { blobs } = await list({ prefix: 'opiniones/', limit: 100 });
      const items = (await Promise.all(blobs.map(async (b) => {
        try { const r = await fetch(b.url); return r.ok ? await r.json() : null; } catch { return null; }
      }))).filter(Boolean).sort((a, b) => (b.approvedAt || 0) - (a.approvedAt || 0));
      res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(items.map(({ name, rating, comment }) => ({ name, rating, comment })));
    } catch (e) {
      console.error(e);
      return res.status(200).json([]);
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (req.body?.website) return res.status(200).json({ ok: true }); // trampa para bots
  const review = clean(req.body);
  if (!review) return res.status(400).json({ error: 'invalid' });
  if (!configured()) { console.error('Faltan OPINIONES_SECRET, RESEND_API_KEY o Vercel Blob'); return res.status(500).json({ error: 'config' }); }

  const { d, s } = packReview({ ...review, createdAt: Date.now() });
  const link = `${baseUrl(req)}/api/opiniones-aceptar?d=${d}&s=${s}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:560px">
    <h2 style="margin:0 0 12px">Nueva opinión en luceamedia.es</h2>
    <p style="margin:0 0 4px"><b>Nombre:</b> ${esc(review.name)}</p>
    <p style="margin:0 0 4px"><b>Valoración:</b> <span style="color:#c98a3c;font-size:18px">${stars(review.rating)}</span> (${review.rating}/5)</p>
    <p style="margin:12px 0;padding:12px 14px;background:#f5f2ec;border-radius:8px;white-space:pre-wrap">${esc(review.comment)}</p>
    <p style="margin:20px 0"><a href="${link}" style="background:#111;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Revisar y aprobar →</a></p>
    <p style="color:#666;font-size:13px">La opinión solo aparecerá en la web cuando pulses «Publicar» en la página de aprobación. Si no la quieres publicar, ignora este email.</p></div>`;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.OPINIONES_FROM || 'Lucea Media <onboarding@resend.dev>',
      to: [ADMIN_EMAIL],
      subject: `Nueva opinión (${review.rating}/5) de ${review.name} – pendiente de aprobar`,
      html,
    }),
  });
  if (!r.ok) { console.error('Resend', r.status, await r.text()); return res.status(502).json({ error: 'mail' }); }
  return res.status(200).json({ ok: true });
}
