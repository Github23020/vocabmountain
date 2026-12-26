// Keeps a copy of the whole app so it opens without internet.
// vite.config.js fills in the version and the file list when the site is built.
const CACHE = "wordpeak-__VERSION__";
const FILES = ["__FILES__"];

self.addEventListener("install", (event) => {
  const save = async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
    await self.skipWaiting();
  };
  event.waitUntil(save());
});

self.addEventListener("activate", (event) => {
  const cleanUp = async () => {
    // Other sites at the same address keep their own caches, so only touch ours.
    const old = (await caches.keys()).filter((name) => name.startsWith("wordpeak-") && name !== CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(cleanUp());
});

// Always opens the saved copy, so the page and its files are from the same version.
// A newer version is saved in the background and shows the next time the app opens.
async function respond(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request.mode === "navigate" ? "index.html" : request);
  return saved ?? fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method === "GET" && request.url.startsWith(self.registration.scope)) event.respondWith(respond(request));
});
