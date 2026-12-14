// Offline support: cache every app file on install, serve from cache first.
// Bump VERSION whenever any file changes so phones pick up the update.
const VERSION = 'v1';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/config.js', 'src/puzzles.js', 'src/storage.js',
  'src/logic/game.js', 'src/logic/sudoku.js', 'src/logic/hints.js',
  'puzzles/easy.txt', 'puzzles/medium.txt', 'puzzles/hard.txt', 'puzzles/diabolical.txt',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
