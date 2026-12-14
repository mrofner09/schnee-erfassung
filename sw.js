// Hält die Seite offline verfügbar. Daten (Supabase, Open-Meteo) werden nie gecacht.
const CACHE = "schnee-v2";
// Ordner, in dem die Seite liegt (bei GitHub Pages z. B. /schnee-erfassung/).
const BASIS = new URL("./", self.location.href).pathname;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([BASIS, BASIS + "manifest.webmanifest", BASIS + "icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/supabase")) return;

  if (req.mode === "navigate") {
    // Seite: erst Netz, sonst Kopie.
    e.respondWith(
      fetch(req)
        .then((res) => {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(BASIS, kopie));
          return res;
        })
        .catch(() => caches.match(BASIS)),
    );
    return;
  }

  // Dateien der Seite: Kopie sofort, im Hintergrund auffrischen.
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const alt = await c.match(req);
      const neu = fetch(req)
        .then((res) => {
          if (res.ok) c.put(req, res.clone());
          return res;
        })
        .catch(() => alt);
      return alt ?? neu;
    }),
  );
});
