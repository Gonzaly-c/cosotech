const TURNSTILE_VERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND_API_URL = 'https://api.resend.com/emails';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[\d\s().-]{7,20}$/;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripControlChars(str) {
  return String(str)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const {
    RESEND_API_KEY,
    TURNSTILE_SECRET_KEY,
    CONTACT_EMAIL,
    SENDER_EMAIL,
  } = process.env;

  if (!RESEND_API_KEY || !TURNSTILE_SECRET_KEY || !CONTACT_EMAIL) {
    console.error('Faltan variables de entorno requeridas en api/contact.js');
    return res.status(500).json({
      ok: false,
      error: 'Error de configuración en el servidor.',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON inválido.' });
    }
  }

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Payload inválido.' });
  }

  // 1. Verificación Honeypot (si viene completo, es un bot: fingimos éxito sin enviar mail)
  if (typeof body.website_url === 'string' && body.website_url.trim() !== '') {
    return res.status(200).json({ ok: true });
  }

  // 2. Validación de tipos y longitudes
  const nombre = typeof body.nombre === 'string' ? stripControlChars(body.nombre) : '';
  const empresa = typeof body.empresa === 'string' ? stripControlChars(body.empresa) : '';
  const contactoDato =
    typeof body.contacto_dato === 'string'
      ? stripControlChars(body.contacto_dato)
      : '';
  const mensaje =
    typeof body.mensaje === 'string' ? stripControlChars(body.mensaje) : '';
  const turnstileToken =
    typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
  const lang = body.lang === 'en' ? 'EN' : 'ES';

  if (nombre.length < 2 || nombre.length > 80) {
    return res.status(400).json({ ok: false, error: 'Nombre inválido.' });
  }
  if (empresa.length < 2 || empresa.length > 100) {
    return res.status(400).json({ ok: false, error: 'Empresa o rubro inválido.' });
  }
  if (
    contactoDato.length < 5 ||
    contactoDato.length > 120 ||
    (!EMAIL_REGEX.test(contactoDato) && !PHONE_REGEX.test(contactoDato))
  ) {
    return res
      .status(400)
      .json({ ok: false, error: 'Email o teléfono inválido.' });
  }
  if (mensaje.length < 10 || mensaje.length > 2000) {
    return res
      .status(400)
      .json({ ok: false, error: 'El mensaje debe tener entre 10 y 2000 caracteres.' });
  }
  if (!turnstileToken || turnstileToken.length > 2048) {
    return res
      .status(400)
      .json({ ok: false, error: 'Token de seguridad faltante.' });
  }

  // 3. Verificación Server-Side con Cloudflare Turnstile
  const clientIp =
    req.headers['cf-connecting-ip'] ||
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    undefined;

  try {
    const formData = new URLSearchParams();
    formData.append('secret', TURNSTILE_SECRET_KEY);
    formData.append('response', turnstileToken);
    if (clientIp) formData.append('remoteip', clientIp);

    const verifyRes = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });

    const verifyData = await verifyRes.json();

    if (!verifyData.success) {
      return res.status(403).json({
        ok: false,
        error: 'Falló la verificación anti-spam. Recargá e intentá de nuevo.',
      });
    }
  } catch (err) {
    console.error('Error conectando con Turnstile:', err);
    return res.status(502).json({
      ok: false,
      error: 'No se pudo validar el captcha. Intentá nuevamente.',
    });
  }

  // 4. Sanitización HTML y armado del correo para Resend
  const safeNombre = escapeHtml(nombre);
  const safeEmpresa = escapeHtml(empresa);
  const safeContacto = escapeHtml(contactoDato);
  const safeMensaje = escapeHtml(mensaje).replace(/\n/g, '<br />');
  const isEmailContact = EMAIL_REGEX.test(contactoDato);

  const fechaAr = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());

  const htmlTemplate = `
    <!doctype html>
    <html lang="es">
      <body style="margin:0;padding:24px;background-color:#0b090c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f9f6f7;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background-color:#141016;border:1px solid #2b1b24;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#6d142a,#2e0711);padding:24px 28px;border-bottom:1px solid #450b1a;">
              <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#fda4af;font-weight:700;">Nuevo Diagnóstico Web • [${lang}]</p>
              <h1 style="margin:6px 0 0;font-size:22px;color:#ffffff;">Consulta desde Cosotech</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.6;">
                <tr>
                  <td style="padding:8px 0;color:#a1a1aa;width:140px;"><strong>Nombre:</strong></td>
                  <td style="padding:8px 0;color:#ffffff;">${safeNombre}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#a1a1aa;"><strong>Empresa / Rubro:</strong></td>
                  <td style="padding:8px 0;color:#ffffff;">${safeEmpresa}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#a1a1aa;"><strong>Contacto:</strong></td>
                  <td style="padding:8px 0;color:#fda4af;font-weight:600;">${safeContacto}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#a1a1aa;"><strong>Recibido (AR):</strong></td>
                  <td style="padding:8px 0;color:#d4d4d8;">${fechaAr}</td>
                </tr>
              </table>

              <div style="margin-top:20px;padding:18px;background-color:#0b090c;border:1px solid #2b1b24;border-left:3px solid #c93459;border-radius:10px;">
                <p style="margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;color:#fda4af;font-weight:700;">El "coso" a resolver:</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#f4f4f5;">${safeMensaje}</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#0b090c;border-top:1px solid #2b1b24;font-size:12px;color:#71717a;">
              Enviado desde el formulario oficial de Cosotech. ${
                isEmailContact
                  ? 'Podés responder directamente a este correo para contactar al cliente.'
                  : 'El cliente dejó un teléfono/WhatsApp como vía de contacto.'
              }
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  const resendPayload = {
    from: SENDER_EMAIL || 'Cosotech Web <contacto@cosotech.com.ar>',
    to: [CONTACT_EMAIL],
    subject: `[Cosotech Web] ${nombre} — ${empresa}`,
    html: htmlTemplate,
    text: `Nueva consulta en Cosotech\n\nNombre: ${nombre}\nEmpresa: ${empresa}\nContacto: ${contactoDato}\nIdioma: ${lang}\nFecha: ${fechaAr}\n\nMensaje:\n${mensaje}`,
  };

  if (isEmailContact) {
    resendPayload.reply_to = contactoDato;
  }

  try {
    const resendRes = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resendPayload),
    });

    if (!resendRes.ok) {
      const errorDetail = await resendRes.text();
      console.error('Error de Resend:', resendRes.status, errorDetail);
      return res.status(502).json({
        ok: false,
        error: 'No se pudo entregar el correo en este momento.',
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Error de red enviando a Resend:', err);
    return res.status(500).json({
      ok: false,
      error: 'Error interno al enviar el mensaje.',
    });
  }
}