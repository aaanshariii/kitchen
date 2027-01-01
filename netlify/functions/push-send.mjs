import {
  getVapidConfig,
  jsonResponse,
  listSubscriptions,
  removeSubscriptionIds,
  webpush,
} from './_pushStore.mjs';

export default async function handler(req) {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  const { configured } = getVapidConfig();
  if (!configured) {
    return jsonResponse(
      { ok: false, configured: false, sent: 0, error: 'VAPID keys belum diatur di Netlify.' },
      503
    );
  }

  try {
    const body = await req.json();
    const channel = String(body?.channel || 'newOrder').slice(0, 40);
    const title = String(body?.title || 'Kitchen Helper').slice(0, 80);
    const message = String(body?.body || 'Ada pembaruan penting di dapur.').slice(0, 220);
    const url = String(body?.url || '/#kds').slice(0, 200);
    const tag = String(body?.tag || `kh-${channel}`).slice(0, 60);
    const urgent = Boolean(body?.urgent);
    const targetEndpoint = typeof body?.targetEndpoint === 'string' ? body.targetEndpoint : null;

    const allSubs = await listSubscriptions();
    const entries = Object.values(allSubs);
    const payload = JSON.stringify({ channel, title, body: message, url, tag, urgent });

    let sent = 0;
    let skipped = 0;
    const expiredIds = [];

    await Promise.all(
      entries.map(async (entry) => {
        if (!entry?.subscription?.endpoint) return;
        if (targetEndpoint && entry.subscription.endpoint !== targetEndpoint) {
          skipped += 1;
          return;
        }
        if (
          !targetEndpoint &&
          entry.channels &&
          Object.prototype.hasOwnProperty.call(entry.channels, channel) &&
          entry.channels[channel] === false
        ) {
          skipped += 1;
          return;
        }
        try {
          await webpush.sendNotification(entry.subscription, payload, {
            TTL: 60 * 60,
            urgency: urgent ? 'high' : 'normal',
          });
          sent += 1;
        } catch (err) {
          const statusCode = err?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(entry.id);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await removeSubscriptionIds(expiredIds);
    }

    return jsonResponse({
      ok: true,
      sent,
      skipped,
      cleanedExpired: expiredIds.length,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Gagal mengirim Web Push.' }, 500);
  }
}
