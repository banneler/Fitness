/*
 * Retired cache worker. Do not register this file.
 *
 * A previous version cached the app shell and broke the iOS home-screen
 * icon (stale or blank launch). push-sw.js is the push worker and it does
 * not cache. Entry pages unregister any registration of this file and
 * delete ba-fitness caches. If a phone updates an old registration to this
 * copy before that unregister runs, activation only clears those caches.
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
