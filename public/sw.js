// Service worker: receives pushes while StudyTrack is closed or in the background.
// Activate a new version right away instead of waiting for every tab to close.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Ask a window which friend's chat it has open. No answer means none.
const openChat = (client) =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => resolve(e.data);
    setTimeout(() => resolve(null), 500);
    client.postMessage({ type: 'which-chat' }, [port2]);
  });

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  event.waitUntil(
    (async () => {
      // Stay quiet only if the person can already see it inside the app.
      const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      const visible = windows.filter((c) => c.visibilityState === 'visible');
      const openChats = (await Promise.all(visible.map(openChat))).filter(Boolean);
      const tag = data.tag || '';
      if (tag.startsWith('dm-')) {
        if (openChats.includes(tag.slice(3))) return; // that sender's chat is on screen
      } else if (visible.length && !openChats.length) {
        return; // nudge: the in-app toast shows it (an open chat would cover the toast)
      }

      await self.registration.showNotification(data.title || 'StudyTrack', {
        body: data.body || '',
        icon: '/icon-192.png',
        badge:'/badge-flame-swift.png',
        // DMs send their own tag (one notification per friend); nudges keep the old one
        tag: data.tag || 'studytrack-nudge',
        renotify: true, // sound and banner again when a newer message replaces the old one
        vibrate: [200, 100, 200],
        data: { url: data.url || '/' },
      });
    })()
  );
});

// Tapping the notification opens (or focuses) the app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      return clients.openWindow(url);
    })
  );
});
