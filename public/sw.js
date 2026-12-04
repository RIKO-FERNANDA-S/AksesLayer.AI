// public/sw.js
const CACHE_NAME = "sikawal-pwa-v3";
const PRECACHE_URLS = [
  "/",
  "/login",
  "/register",
  "/sandbox",
  "/warga",
  "/warga/periksa",
  "/warga/panduan",
  "/warga/catatan",
  "/warga/riwayat",
  "/warga/pengaturan",
  "/dashboard/rt",
  "/dashboard/rt/peta",
  "/dashboard/rt/prioritas",
  "/dashboard/rt/laporan",
  "/dashboard/bpbd",
  "/dashboard/bpbd/analitik",
  "/dashboard/bpbd/klaster",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

async function cacheUrlIfValid(cache, url) {
  try {
    const isLoginRoute = url === "/login";
    const req = new Request(url, {
      cache: "reload",
      credentials: isLoginRoute ? "omit" : "same-origin",
    });
    const res = await fetch(req);
    if (res && res.status === 200 && !res.redirected) {
      await cache.put(url, res);
    }
  } catch {
    // Abaikan rute yang gagal diambil saat offline/precache awal
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(PRECACHE_URLS.map((url) => cacheUrlIfValid(cache, url)))
      )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_ROUTES" || !Array.isArray(data.urls)) {
    return;
  }

  const urlsToWarm = data.urls.filter(
    (u) => typeof u === "string" && u.startsWith("/")
  );
  if (urlsToWarm.length === 0) return;

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(urlsToWarm.map((url) => cacheUrlIfValid(cache, url)))
      )
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const isNavigation = request.mode === "navigate";
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|jpg|jpeg|svg|webp|css|js|woff2?)$/i.test(url.pathname);

  if (!isNavigation && !isStaticAsset) return;

  // Strategi Network-First with Cache Fallback
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          !networkResponse.redirected
        ) {
          const cloned = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, cloned).catch(() => null);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, {
          ignoreSearch: true,
        });
        if (cached) return cached;

        return new Response("Offline", {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetPath =
    (event.notification &&
      event.notification.data &&
      typeof event.notification.data.url === "string" &&
      event.notification.data.url) ||
    "/?mode=evakuasi";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        const resolvedUrl = new URL(targetPath, self.location.origin).href;

        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin)) {
            if ("navigate" in client && typeof client.navigate === "function") {
              return client
                .navigate(resolvedUrl)
                .then((navigatedClient) =>
                  navigatedClient ? navigatedClient.focus() : client.focus()
                )
                .catch(() => client.focus());
            }
            return client.focus();
          }
        }

        if (clients.openWindow) {
          return clients.openWindow(resolvedUrl);
        }
        return undefined;
      })
  );
});
