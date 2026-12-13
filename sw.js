/* ACCESS UG service worker — keeps the app shell + CDN libraries available offline */
const VERSION = "accessug-v3";
const SHELL = "shell-" + VERSION, CDN = "cdn-" + VERSION;
const PRECACHE = ["./", "./index.html", "./school-dashboard.html", "./admin-login.html", "./admin-dashboard.html", "./teacher-dashboard.html", "./student-dashboard.html"];
const CDN_HOSTS = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all(PRECACHE.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, CDN].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms)); }

async function navigate(req, url) {
  const cache = await caches.open(SHELL);
  try {
    const res = await Promise.race([fetch(req), timeout(4000)]);
    if (res.ok) { cache.put(url.pathname, res.clone()).catch(() => {}); return res; }
    if (url.pathname.endsWith("/index-portal.html")) throw new Error("missing");   // old redirect target → fall back to index.html
    return res;
  } catch (_) {
    const hit = (await cache.match(url.pathname, { ignoreSearch: true })) ||
      (url.pathname.endsWith("/index-portal.html") ? await cache.match("./index.html", { ignoreSearch: true }) : null) ||
      (await cache.match("./index.html", { ignoreSearch: true }));
    return hit || new Response("You are offline and this page has not been saved on this device yet.", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

async function swr(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) cache.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
  return hit || (await net) || new Response("", { status: 504 });
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname.endsWith(".supabase.co")) return;              // data goes through the app's own cache/queue
  if (req.mode === "navigate") return e.respondWith(navigate(req, url));
  if (url.origin === location.origin) return e.respondWith(swr(req, SHELL));
  if (CDN_HOSTS.includes(url.hostname)) return e.respondWith(swr(req, CDN));
});
