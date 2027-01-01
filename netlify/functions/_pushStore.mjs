import crypto from 'node:crypto';
import webpush from 'web-push';
import { getStore } from '@netlify/blobs';

const STORE_NAME = 'kitchen-helper-push';
const INDEX_KEY = 'subscriptions-index';

export function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@kitchenhelper.app').trim();
  const configured = Boolean(publicKey && privateKey);
  if (configured) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
  }
  return { configured, publicKey: configured ? publicKey : null, subject };
}

export function hashEndpoint(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint || '')).digest('hex').slice(0, 32);
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function getPushStore() {
  return getStore({ name: STORE_NAME, consistency: 'strong' });
}

export async function listSubscriptions() {
  const store = getPushStore();
  const raw = await store.get(INDEX_KEY, { type: 'json' });
  if (!raw || typeof raw !== 'object') return {};
  return raw;
}

export async function saveSubscription(record) {
  const store = getPushStore();
  const map = await listSubscriptions();
  const id = hashEndpoint(record.subscription.endpoint);
  map[id] = {
    id,
    subscription: record.subscription,
    role: String(record.role || 'helper').slice(0, 30),
    deviceLabel: String(record.deviceLabel || 'Perangkat Dapur').slice(0, 80),
    channels: record.channels && typeof record.channels === 'object' ? record.channels : {},
    updatedAt: new Date().toISOString(),
  };
  await store.setJSON(INDEX_KEY, map);
  return map[id];
}

export async function removeSubscription(endpoint) {
  const store = getPushStore();
  const map = await listSubscriptions();
  const id = hashEndpoint(endpoint);
  if (map[id]) {
    delete map[id];
    await store.setJSON(INDEX_KEY, map);
    return true;
  }
  return false;
}

export async function removeSubscriptionIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const store = getPushStore();
  const map = await listSubscriptions();
  let changed = false;
  for (const id of ids) {
    if (map[id]) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) {
    await store.setJSON(INDEX_KEY, map);
  }
}

export { webpush };
