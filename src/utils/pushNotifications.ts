import type { PushNotificationPayload, PushPreferences, UserRole } from '../types/kitchen';

const PUSH_API_BASE = '/.netlify/functions';

export interface PushServerStatus {
  configured: boolean;
  publicKey: string | null;
  checked: boolean;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'serviceWorker' in navigator && 'Notification' in window;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function fetchPushServerStatus(): Promise<PushServerStatus> {
  try {
    const res = await fetch(`${PUSH_API_BASE}/push-config`, { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { configured: false, publicKey: null, checked: true };
    }
    const json = (await res.json()) as { configured?: boolean; publicKey?: string | null };
    return {
      configured: Boolean(json.configured && json.publicKey),
      publicKey: json.publicKey || null,
      checked: true,
    };
  } catch {
    return { configured: false, publicKey: null, checked: true };
  }
}

export async function showLocalKitchenNotification(
  payload: PushNotificationPayload
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(payload.title, {
          body: payload.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: payload.tag,
          requireInteraction: Boolean(payload.urgent),
          data: { url: payload.url, channel: payload.channel },
        });
        return true;
      }
    }
    // Fallback notification on active tab
    new Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      tag: payload.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function subscribeDeviceForPush(
  role: UserRole,
  channels: PushPreferences['channels'],
  publicKey: string | null
): Promise<{ ok: boolean; mode: 'vapid' | 'local'; endpoint?: string; message: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, mode: 'local', message: 'Browser ini belum mendukung notifikasi Web Push.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      mode: 'local',
      message: 'Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser ya.',
    };
  }

  if (!publicKey || !('PushManager' in window)) {
    return {
      ok: true,
      mode: 'local',
      message:
        'Notifikasi lokal aktif! Untuk push saat HP terkunci, isi kunci VAPID di Netlify Dashboard.',
    };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const applicationServerKey = urlBase64ToUint8Array(publicKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });
    }

    const deviceLabel = isIOSDevice()
      ? 'iPhone / iPad'
      : /android/i.test(navigator.userAgent)
      ? 'Android'
      : 'Laptop / Desktop';

    const res = await fetch(`${PUSH_API_BASE}/push-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        role,
        deviceLabel,
        channels,
      }),
    });

    if (!res.ok) {
      return {
        ok: true,
        mode: 'local',
        message: 'Izin browser aktif, namun endpoint server belum merespons (mode lokal dipakai).',
      };
    }

    return {
      ok: true,
      mode: 'vapid',
      endpoint: subscription.endpoint,
      message: 'Web Push VAPID aktif! Notifikasi tetap masuk walau web ditutup & HP dikunci.',
    };
  } catch {
    return {
      ok: true,
      mode: 'local',
      message: 'Mode notifikasi lokal aktif. Pastikan HTTPS & kunci VAPID Netlify sudah terpasang.',
    };
  }
}

export async function syncPushPreferencesToServer(
  role: UserRole,
  channels: PushPreferences['channels']
): Promise<boolean> {
  if (!isWebPushSupported() || !('PushManager' in window)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return false;
    const res = await fetch(`${PUSH_API_BASE}/push-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        role,
        channels,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function unsubscribeDeviceFromPush(): Promise<void> {
  if (!isWebPushSupported() || !('PushManager' in window)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await fetch(`${PUSH_API_BASE}/push-unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch {
    // ignore cleanup failures
  }
}

export async function dispatchKitchenPush(
  payload: PushNotificationPayload,
  options?: { localFallback?: boolean; targetCurrentDeviceOnly?: boolean }
): Promise<{ serverSent: number; localShown: boolean }> {
  let serverSent = 0;
  let targetEndpoint: string | undefined;

  if (options?.targetCurrentDeviceOnly && isWebPushSupported() && 'PushManager' in window) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) targetEndpoint = sub.endpoint;
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetch(`${PUSH_API_BASE}/push-send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, targetEndpoint }),
    });
    if (res.ok) {
      const data = (await res.json()) as { sent?: number };
      serverSent = Number(data.sent || 0);
    }
  } catch {
    // fallback handled below
  }

  let localShown = false;
  if (options?.localFallback !== false && serverSent === 0) {
    localShown = await showLocalKitchenNotification(payload);
  }
  return { serverSent, localShown };
}
