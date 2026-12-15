/*
 * Push-only service worker. It does not cache pages or scripts.
 * The old sw.js cached the shell and broke the iOS home-screen icon.
 * Register this file, not sw.js.
 */
self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith('ba-fitness')).map((key) => caches.delete(key)));
        await self.clients.claim();
    })());
});

function sameOriginUrl(raw) {
    try {
        const url = new URL(raw || '/today.html', self.location.origin);
        if (url.origin !== self.location.origin) return new URL('/today.html', self.location.origin).href;
        return url.href;
    } catch (e) {
        return new URL('/today.html', self.location.origin).href;
    }
}

self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (e) {
        data = { body: event.data ? event.data.text() : '' };
    }
    const title = data.title || 'BA Fitness';
    const url = sameOriginUrl(data.url);
    event.waitUntil(self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: data.tag || url,
        data: { url }
    }));
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const target = sameOriginUrl(event.notification.data && event.notification.data.url);
    event.waitUntil((async () => {
        const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const same = open.filter((client) => client.url.startsWith(self.location.origin));
        for (const client of same) {
            if ('navigate' in client) {
                try {
                    await client.navigate(target);
                    if ('focus' in client) await client.focus();
                    return;
                } catch (e) { /* open a new window below */ }
            }
        }
        const focused = same[0];
        if (focused && 'focus' in focused) {
            await focused.focus();
        }
        if (self.clients.openWindow) await self.clients.openWindow(target);
    })());
});
