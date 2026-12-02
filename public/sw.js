/* VAKA service worker: shows push notifications and opens the right chat on click.
   It deliberately caches nothing, so the app is always loaded fresh. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** A call stopped ringing: take its notification away. */
async function endCallNotice(tag) {
  for (const notification of await self.registration.getNotifications({ tag })) notification.close();
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (windows.some((client) => client.visibilityState === 'visible')) return;
  // With no tab showing, browsers expect every push to show something.
  await self.registration.showNotification('VAKA', { body: 'Call ended', tag, silent: true, icon: '/vestige-icon.png', badge: '/favicon.svg', data: { url: '/' } });
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'VAKA', body: event.data ? event.data.text() : '' };
  }
  if (data.type === 'call-over') {
    event.waitUntil(endCallNotice(data.tag));
    return;
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'VAKA', {
      body: data.body || 'New message',
      tag: data.tag, // one notification per chat; newer ones replace older
      renotify: Boolean(data.tag),
      requireInteraction: Boolean(data.call), // an incoming call stays until it is handled
      vibrate: data.call ? [400, 200, 400] : undefined,
      icon: '/vestige-icon.png',
      badge: '/favicon.svg',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Only ever open pages of this app.
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        existing.postMessage({ type: 'vaka:navigate', url: url.pathname + url.search });
        return;
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
