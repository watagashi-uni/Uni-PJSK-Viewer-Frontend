/* global clients */
// A new worker takes over at once (workbox skips waiting and claims clients) and
// tells every open page, which finds out whether it runs an older build and
// moves over when that interrupts nothing (src/pwa.ts). It never reloads a page
// itself: one that is slow to answer may be playing music or rendering.
const updatedMessage = 'PWA_RELOAD';

// Left behind by the removed one-time lifecycle migration, by the costume 3D
// preview when it still used exported models, and by workers that did reload
// the open pages.
const obsoleteCaches = ['pwa-lifecycle-migration-v1', 'pjsk-3d-catalog', 'pjsk-3d-assets', 'pwa-update-state-v1'];

self.addEventListener('activate', function (e) {
    e.waitUntil(Promise.all(obsoleteCaches.map(function (name) {
        return caches.delete(name);
    })));
    e.waitUntil(clients.claim().then(function () {
        return clients.matchAll({ type: 'window' });
    }).then(function (pages) {
        pages.forEach(function (page) {
            page.postMessage({ type: updatedMessage });
        });
    }));
});

self.addEventListener('push', function (e) {
    if (!(self.Notification && self.Notification.permission === 'granted')) {
        return;
    }

    let data = {};
    if (e.data) {
        try {
            data = e.data.json();
        } catch {
            data = { body: e.data.text() };
        }
    }

    const title = data.title || 'Uni PJSK Viewer';
    const options = {
        body: data.body || '您有一条新推送',
        icon: data.icon || '/pwa-icon.png',
        image: data.image,
        data: { url: data.url || '/' },
        vibrate: [100, 50, 100],
        badge: '/pwa-icon.png'
    };

    e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (e) {
    e.notification.close();
    const urlToOpen = new URL(e.notification.data.url || '/', self.location.origin).href;

    e.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // 首先尝试找到一个已经打开的本站窗口
            for (const client of windowClients) {
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if ('navigate' in client) {
                        return client.navigate(urlToOpen);
                    }
                    return;
                }
            }
            // 如果没有打开的窗口，则新开一个
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});
