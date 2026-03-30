// Service Worker — no access to process.env or Node.js APIs
// Receives push payloads from the server and shows OS notifications

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  const { title, body, icon, tag, url } = event.data.json();

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: icon ?? '/duck-logo.png',
      tag,
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const raw = event.notification.data?.url ?? '/dashboard';
  const parsed = new URL(raw, self.location.origin);
  const safeUrl =
    parsed.origin === self.location.origin ? parsed.href : '/dashboard';

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.focus();
            client.navigate(safeUrl);
            return;
          }
        }
        clients.openWindow(safeUrl);
      }),
  );
});
