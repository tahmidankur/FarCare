/* Push and notification-click handling, loaded into the generated
   service worker (see vite.config.ts). Ready for server push (M4). */
self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || 'FarCare Reminder', {
      body: data.body || "Don't forget to check in with your family today!",
      icon: '/icons/icon-192-v2.png',
      badge: '/icons/icon-192-v2.png',
      tag: 'farcare-reminder',
      renotify: true,
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const existing = list.find((c) => new URL(c.url).origin === self.location.origin);
      return existing ? existing.focus() : self.clients.openWindow('/');
    })
  );
});

// Remove the caches left by the hand-written service worker (farcare-v1 … v5)
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => /^farcare-v\d+$/.test(k)).map((k) => caches.delete(k))
    ))
  );
});
