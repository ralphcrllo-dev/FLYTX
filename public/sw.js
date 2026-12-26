const CACHE_VERSION = "flytx-app-v6";
const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/favicon.svg",
  "/favicon-32x32.png",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/assets/flytx-logo.svg",
  "/assets/flytx-logo-white.png",
  "/assets/flytx-mark.png",
  "/assets/flytx-wordmark.png",
  "/assets/flytx-og.jpg",
  "/assets/flytx-logo.jpg",
  "/assets/flytx-loading.mp4",
  "/assets/photos/flight-albiso-dunk.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch(() => {
            // Skip individual optional paths if absent in dev mode
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => (k.startsWith("fazone-app-") || k.startsWith("flytx-app-")) && k !== CACHE_VERSION)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy1 = resp.clone();
            const copy2 = resp.clone();
            caches
              .open(CACHE_VERSION)
              .then((c) => Promise.all([c.put("/index.html", copy1), c.put("/", copy2)]))
              .catch(() => {});
          }
          return resp;
        })
        .catch(async () => {
          const cached = (await caches.match("/index.html")) || (await caches.match("/"));
          return (
            cached ||
            new Response("FLYTX offline shell unavailable. Reconnect once to initialize cache.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        })
    );
    return;
  }

  // Serve byte-range requests for the precached MP4 loader video (Safari/iOS & Chromium)
  if (url.pathname === "/assets/flytx-loading.mp4" && req.headers.has("range")) {
    event.respondWith(
      caches.match(url.pathname).then(async (cached) => {
        if (!cached) {
          return fetch(req).catch(() => new Response("", { status: 504 }));
        }
        const rangeHeader = req.headers.get("range") || "";
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match || (!match[1] && !match[2])) {
          return fetch(req).catch(() => new Response("", { status: 504 }));
        }
        const buf = await cached.arrayBuffer();
        const total = buf.byteLength;
        let start = match[1] ? Number(match[1]) : 0;
        let end = match[2] ? Number(match[2]) : total - 1;
        if (!match[1] && match[2]) {
          start = Math.max(0, total - Number(match[2]));
          end = total - 1;
        }
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${total}` },
          });
        }
        end = Math.min(end, total - 1);
        const slice = buf.slice(start, end + 1);
        return new Response(slice, {
          status: 206,
          statusText: "Partial Content",
          headers: {
            "Content-Type": "video/mp4",
            "Accept-Ranges": "bytes",
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Content-Length": String(slice.byteLength),
          },
        });
      })
    );
    return;
  }

  // CacheFirst for exercise SVGs so animations stay 100% offline after first view without bloating install
  if (url.pathname.startsWith("/assets/exercises/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((resp) => {
            if (resp && resp.status === 200 && resp.type === "basic") {
              const copy = resp.clone();
              caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
            }
            return resp;
          })
          .catch(() => new Response("", { status: 504 }));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        // Stale-while-revalidate quietly in background when online
        fetch(req)
          .then((fresh) => {
            if (fresh && fresh.status === 200 && fresh.type === "basic") {
              caches.open(CACHE_VERSION).then((c) => c.put(req, fresh.clone())).catch(() => {});
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === "basic") {
            const copy = resp.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() => new Response("", { status: 504 }));
    })
  );
});
