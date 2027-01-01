import { jsonResponse, removeSubscription } from './_pushStore.mjs';

export default async function handler(req) {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const body = await req.json();
    const endpoint = body?.endpoint;
    if (!endpoint || typeof endpoint !== 'string') {
      return jsonResponse({ ok: false, error: 'Endpoint wajib diisi.' }, 400);
    }
    const removed = await removeSubscription(endpoint);
    return jsonResponse({ ok: true, removed });
  } catch (err) {
    return jsonResponse({ ok: false, error: err?.message || 'Gagal menghapus langganan.' }, 500);
  }
}
