// POST /api/contacto – recibe el formulario de la web (contacto y cuestionario)
// y lo envía al formulario «Contacto - Lucea Media España» de GoHighLevel,
// así el contacto entra en GHL igual que con el formulario incrustado.
const FORM_ID = 'd2p3m1nQQKCB7zFtfqcv';
const LOCATION_ID = 'sxekZ07X0jTm3LASBgec';
const MSG_FIELD = 'qKNsqU4d9aGn6IavynG3'; // campo «Mensaje»

const s = (v, n) => String(v ?? '').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = req.body || {};
  if (b.website) return res.status(200).json({ ok: true }); // trampa para bots
  const name = s(b.name, 80), email = s(b.email, 120), phone = s(b.phone, 40), msg = s(b.message, 2000);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !b.consent) return res.status(400).json({ error: 'invalid' });
  const [first, ...rest] = name.split(/\s+/);
  const page = s(b.page, 300) || 'https://www.luceamedia.es/';

  const formData = {
    formId: FORM_ID, location_id: LOCATION_ID,
    first_name: first, last_name: rest.join(' '), email, phone,
    [MSG_FIELD]: msg, terms_and_conditions: 'true',
    eventData: { source: 'direct', referrer: '', page: { url: page, title: 'Lucea Media · Marketing para asesorías y gestorías' }, url_params: {}, type: 'page-visit', domain: 'www.luceamedia.es', version: 'v3', parentName: '', parentId: FORM_ID, documentURL: page },
    sessionId: '', sessionFingerprint: '',
  };
  const fd = new FormData();
  fd.append('formData', JSON.stringify(formData));
  fd.append('locationId', LOCATION_ID);
  fd.append('formId', FORM_ID);
  try {
    const r = await fetch('https://backend.leadconnectorhq.com/forms/submit', { method: 'POST', body: fd, headers: { Origin: 'https://links.luceamedia.pl', Referer: `https://links.luceamedia.pl/widget/form/${FORM_ID}` } });
    const t = await r.text();
    if (!r.ok) { console.error('GHL', r.status, t.slice(0, 500)); return res.status(502).json({ error: 'ghl' }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e); return res.status(502).json({ error: 'ghl' });
  }
}
