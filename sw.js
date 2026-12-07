// SVN Inventory — Service Worker
// Shiv Vatika Nursery PWA Offline Support
//
// HAR BAAR naya index.html / icon upload karne par neeche ka CACHE_NAME badal dena (v2 -> v3 -> v4 ...)
// Network-first hai: internet ho to hamesha naya version aata hai, offline ho to purana (cache wala) chalta hai.

const CACHE_NAME = 'svn-inventory-v2';
const SHELL_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const NETWORK_TIMEOUT_MS = 5000;

// Install — shell files cache karo (HTTP cache bypass, taaki naye icon/index hi cache me jaye)
self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return Promise.all(SHELL_FILES.map(function(url) {
        return fetch(new Request(url, { cache: 'reload' })).then(function(res) {
          if (res && res.ok) return cache.put(url, res);
        }).catch(function() {});
      }));
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

// Activate — purane caches delete karo
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function networkFirst(request) {
  return new Promise(function(resolve) {
    var settled = false;
    var timer = setTimeout(function() {
      // Network bahut slow hai — cache se dikha do (agar hai)
      caches.match(request).then(function(cached) {
        if (cached && !settled) { settled = true; resolve(cached); }
      });
    }, NETWORK_TIMEOUT_MS);

    fetch(request).then(function(response) {
      clearTimeout(timer);
      if (response && response.status === 200 && response.type === 'basic') {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
      }
      if (!settled) { settled = true; resolve(response); }
    }).catch(function() {
      clearTimeout(timer);
      if (settled) return;
      caches.match(request).then(function(cached) {
        if (cached) { settled = true; resolve(cached); return; }
        // Offline fallback — page maange to index.html
        caches.match('./index.html').then(function(fb) {
          settled = true;
          resolve(fb || Response.error());
        });
      });
    });
  });
}

// Fetch — sirf apni site ki files (bahar ki CDN/fonts ko browser khud sambhalega)
self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(networkFirst(e.request));
});
