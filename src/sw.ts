/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Precache Vite build assets
precacheAndRoute(self.__WB_MANIFEST || []);

// SPA navigation fallback (skip Netlify functions & API calls)
try {
  const navHandler = createHandlerBoundToURL('/index.html');
  const navRoute = new NavigationRoute(navHandler, {
    denylist: [/^\/\.netlify\/functions\//, /^\/api\//],
  });
  registerRoute(navRoute);
} catch {
  // In dev or single-page environments where /index.html is not precached
}

// Runtime caching for images
registerRoute(
  ({ request }) =>
    request.destination === 'image' || /\.(?:jpg|jpeg|webp|png|svg)$/i.test(request.url),
  new StaleWhileRevalidate({
    cacheName: 'kitchen-images-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
);

// Runtime caching for Google Fonts
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

// Background Web Push handler (works when browser closed / phone locked)
self.addEventListener('push', (event: PushEvent) => {
  let payload = {
    title: 'Kitchen Helper',
    body: 'Ada pembaruan penting di dapur.',
    tag: 'kh-general',
    url: '/#dashboard',
    urgent: false,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...(typeof parsed === 'object' && parsed !== null ? parsed : {}),
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'kh-general',
    renotify: true,
    requireInteraction: Boolean(payload.urgent),
    vibrate: payload.urgent ? [250, 120, 250, 120, 400] : [180, 80, 180],
    data: {
      url: payload.url || '/#dashboard',
      channel: (payload as { channel?: string }).channel || 'general',
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title || 'Kitchen Helper', options));
});

// Notification click handler -> focus existing window or open target tab
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url || '/#kds';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
