import { getVapidConfig, jsonResponse, saveSubscription } from './_pushStore.mjs';

export default async function handler(req) {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const { configured } = getVapidConfig();
  if (!configured) {
    return jsonResponse({ ok: false, configured: false, error: 'VAPID keys belum diatur di Netlify.' }, 503);
  }
  try {
    const body = await req.json();
    const sub = body?.subscription;
    if (!sub || typeof sub.endpoint !== 'string' || !sub.keys?.p256dh || !sub.keys?.auth) {
      return jsonResponse({ ok: false, error: 'Payload langganan push tidak valid.' }, 400);
    }
    const saved = await saveSubscription({
      subscription: sub,
      role: body?.role,
      deviceLabel: body?.deviceLabel,
      channels: body?.channels,
    });
    return jsonResponse({ ok: true, id: saved.id });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Gagal menyimpan langganan.' }, 500);
  }
}
