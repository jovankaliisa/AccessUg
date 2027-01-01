/*importScripts("./sw-push.js");
ACCESS UG — service worker v4
 * 1) Offline app shell: every page is cached, refreshed in the background whenever the device is online.
 * 2) CDN libraries (supabase-js, Chart.js, fonts …) cached so pages open fully offline.
 * 3) Background Sync: pushes the offline outbox to Supabase as soon as the device gets internet,
 *    even if the app / browser tab is closed (Chrome / Edge / Samsung Internet on Android & desktop).
 * Works from any GitHub Pages sub-folder (all URLs are relative to this file).
 */
const VERSION = "v10-library-fixes";
const SHELL = "accessug-shell-" + VERSION;
const RUNTIME = "accessug-rt-" + VERSION;
const SCOPE = self.registration.scope;
const NAV_TIMEOUT = 2500;               // slow network? open the saved copy after 2.5 s (the fresh copy still downloads for next time)

const SUPABASE_URL = "https://iotmozwesvmieqvsonov.supabase.co";
const SUPABASE_KEY = "sb_publishable_4dKiWSMcl6wCe5Nn6m0mcQ_Vi8HiSZZ";
const DB_NAME = "accessug_sync_v2";
const SYNC_TAG = "accessug-outbox";
const PERIODIC_TAG = "accessug-outbox-periodic";

const PAGES = [
  "./", "index.html", "admin-login.html", "admin-dashboard.html", "school-dashboard.html",
  "teacher-dashboard.html", "student-dashboard.html",
  "dos-dashboard.html", "dos-dashboard.css?v=1", "dos-dashboard.js?v=1", "exam-schedule.js?v=1", "access-ai-widget.js?v=1", "access-ai-config.js",
  "bursar-dashboard.html", "cleaner-dashboard.html", "cook-dashboard.html", "driver-dashboard.html",
  "nurse-dashboard.html", "secretary-dashboard.html", "lab-technician-dashboard.html", "security-dashboard.html",
  "library-dashboard.html", "library-dashboard.js?v=2", "library-extras.js?v=1", "access-ai-widget.js?v=2",
  "staff-requests.js?v=2", "staff-hub.js?v=1", "accessug-offline.js?v=1", "accessug-messaging.js?v=1", "go-live.js?v=4", "ai-updates.js?v=1", "manifest.json", "favicon.svg", "icon.png"
];
const CDN_ASSETS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js",
  "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
  "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"
];
const CDN_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "unpkg.com"];

/* supabase-js inside the worker (needed for background sync). If the CDN is unreachable the app still works; only background sync is off. */
try { importScripts("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"); } catch (e) { /* retried on next SW update */ }

/* ───────────────────────── install / activate ───────────────────────── */
function navKey(href) {
  const u = new URL(href, SCOPE);
  u.search = ""; u.hash = "";
  if (u.pathname.endsWith("/")) u.pathname += "index.html";
  return u.href;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    const rt = await caches.open(RUNTIME);
    await Promise.all(PAGES.map(async (p) => {
      try {
        const href = new URL(p, SCOPE).href;
        const res = await fetch(new Request(href, { cache: "reload" }));     // bypass the 10-minute GitHub Pages HTTP cache
        if (res && res.ok) await shell.put(navKey(href), res);
      } catch (e) { /* page may not exist yet — fine */ }
    }));
    await Promise.all(CDN_ASSETS.map(async (u) => {
      try { const res = await fetch(u, { mode: "cors" }); if (res && res.ok) await rt.put(u, res); } catch (e) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => /^accessug-/.test(k) && k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k)));   // removes old accessug-v1 / shell-v3 caches
    await self.clients.claim();
  })());
});

/* ───────────────────────── fetching ───────────────────────── */
const OFFLINE_HTML = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Offline</title>" +
  "<body style='font:16px system-ui;padding:32px;text-align:center'><h2>You're offline</h2><p>Open Access UG once with internet so this page can be saved on your device.</p>";

async function handleNavigation(event) {
  const req = event.request, key = navKey(req.url);
  const cache = await caches.open(SHELL);
  const cached = await cache.match(key, { ignoreVary: true });
  const network = fetch(req).then((res) => {
    if (res && res.ok && res.type === "basic") { const copy = res.clone(); cache.put(key, copy).catch(() => {}); }
    return res;
  });
  if (!cached) {
    try { return await network; }
    catch (e) {
      const home = await cache.match(navKey(SCOPE + "index.html"), { ignoreVary: true });
      return home || new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  }
  event.waitUntil(network.catch(() => {}));            // keep refreshing the saved copy even if we answer from cache
  const timeout = new Promise((r) => setTimeout(() => r(null), NAV_TIMEOUT));
  const winner = await Promise.race([network.catch(() => null), timeout]);
  return winner || cached;
}

async function staleWhileRevalidate(event, cacheName) {
  const req = event.request, cache = await caches.open(cacheName);
  const cached = await cache.match(req, { ignoreVary: true });
  const network = fetch(req).then((res) => {
    if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()).catch(() => {});
    return res;
  }).catch(() => null);
  if (cached) { event.waitUntil(network); return cached; }
  return (await network) || new Response("", { status: 504, statusText: "Offline" });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.hostname.endsWith(".supabase.co")) return;                       // data calls are handled by the page's offline layer
  if (url.origin === self.location.origin) {
    if (req.mode === "navigate") event.respondWith(handleNavigation(event));
    else event.respondWith(staleWhileRevalidate(event, SHELL));
    return;
  }
  if (CDN_HOSTS.indexOf(url.hostname) >= 0) event.respondWith(staleWhileRevalidate(event, RUNTIME));
});

/* ───────────────────────── IndexedDB (same database the page uses) ───────────────────────── */
let dbp;
function openDB() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("outbox")) db.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true });
      if (!db.objectStoreNames.contains("creds")) db.createObjectStore("creds");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
}
function tx(store, mode, fn) {
  return openDB().then((db) => new Promise((res, rej) => {
    const t = db.transaction(store, mode), s = t.objectStore(store);
    let out;
    try { out = fn(s); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(out && "result" in out ? out.result : out);
    t.onerror = t.onabort = () => rej(t.error);
  }));
}
const outAll = () => tx("outbox", "readonly", (s) => s.getAll()).then((a) => (a || []).sort((x, y) => x.seq - y.seq));
const outPut = (item) => tx("outbox", "readwrite", (s) => { s.put(item); });
const outDel = (seq) => tx("outbox", "readwrite", (s) => { s.delete(seq); });

/* the signed-in session lives in IndexedDB (the page writes it there), so the worker can use and refresh it while the app is closed */
const authStorage = {
  getItem: (k) => tx("kv", "readonly", (s) => s.get("authstore:" + k)).then((v) => (v == null ? null : v)),
  setItem: (k, v) => tx("kv", "readwrite", (s) => { s.put(v, "authstore:" + k); }),
  removeItem: (k) => tx("kv", "readwrite", (s) => { s.delete("authstore:" + k); })
};

function makeClient() {
  return self.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { storage: authStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

/* ───────────────────────── background sync ───────────────────────── */
function isNet(e) {
  if (!e) return false;
  if (e.status === 0) return true;
  return /FunctionsFetchError|AuthRetryableFetchError|failed to fetch|networkerror|network request failed|load failed|fetch failed|no internet|timeout|abort/i.test(String(e.name || "") + " " + String(e.message || e.details || e));
}

async function fnError(r) {
  const e = r.error, out = { message: (e && e.message) || "Function failed", status: 500, net: false };
  if (e && e.name === "FunctionsFetchError") { out.net = true; out.status = 0; return out; }
  if (e && e.context) {
    out.status = e.context.status || 500;
    try { const j = await e.context.json(); out.message = (j && (j.error || j.message)) || out.message; } catch (x) {}
  }
  return out;
}

function buildTableQuery(client, m) {
  let q = client.from(m.table);
  if (m.kind === "insert") q = q.insert(m.payload, m.opts);
  else if (m.kind === "upsert") q = q.upsert(m.payload, m.opts);
  else if (m.kind === "update") q = q.update(m.payload, m.opts);
  else q = q.delete(m.opts);
  (m.filters || []).forEach((f) => { q = q[f[0]].apply(q, f[1]); });
  if (m.kind === "insert" || m.kind === "upsert") q = q.select();
  return q;
}

async function applyOne(client, m) {
  if (m.kind === "invoke") {
    // plain fetch: the edge functions' CORS list only allows authorization / apikey / content-type (no x-client-info)
    const ses = ((await client.auth.getSession()).data || {}).session;
    if (!ses) return { error: { message: "not signed in", status: 401 }, status: 401 };
    let resp;
    try {
      resp = await fetch(SUPABASE_URL + "/functions/v1/" + m.fn, { method: "POST", headers: { Authorization: "Bearer " + ses.access_token, apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(m.payload) });
    } catch (e) { return { error: { message: String((e && e.message) || e), status: 0, net: true }, status: 0 }; }
    const j = await resp.json().catch(() => null);
    if (resp.ok && !(j && j.error)) return { ok: true };
    return { error: { message: String((j && (j.error || j.message)) || ("Edge service returned " + resp.status)), status: resp.status }, status: resp.status };
  }
  const res = await buildTableQuery(client, m);
  return res && res.error ? { error: res.error, status: res.status } : { ok: true };
}

async function flushCore() {
  const all = await outAll();
  if (!all.some((i) => i.status !== "failed")) return { synced: 0, failed: 0, pending: 0 };
  if (!self.supabase) return { synced: 0, failed: 0, pending: all.length, noLib: true };
  const client = makeClient();
  const s = await client.auth.getSession();
  if (s.error) { if (isNet(s.error)) throw new Error("offline"); return { synced: 0, failed: 0, pending: all.length, needsLogin: true }; }
  const session = s.data && s.data.session;
  if (!session) return { synced: 0, failed: 0, pending: all.length, needsLogin: true };
  const uid = session.user && session.user.id;
  const mine = all.filter((i) => i.status !== "failed" && (!i.uid || i.uid === uid));
  let synced = 0, failed = 0;
  for (const m of mine) {
    let r;
    try { r = await applyOne(client, m); }
    catch (e) { if (isNet(e)) throw new Error("offline"); r = { error: { message: String((e && e.message) || e), status: 500 } }; }
    if (r.ok) { await outDel(m.seq); synced++; continue; }
    const err = r.error || {};
    if (err.net || isNet(err)) throw new Error("offline");
    const msg = String(err.message || "") + String(err.details || "");
    if (err.code === "23505" && (/client_mutation_id/.test(msg) || (m.kind === "insert" && /_pkey/.test(msg)))) { await outDel(m.seq); synced++; continue; }   // already applied earlier
    if ((r.status || err.status) === 401 || /jwt|expired|PGRST30/i.test(msg) || err.code === "PGRST301") {
      const ref = await client.auth.refreshSession();
      if (ref.error || !ref.data.session) return { synced, failed, pending: mine.length - synced - failed, needsLogin: true };
      throw new Error("retry");                                        // token refreshed — let the browser run the sync again
    }
    m.attempts = (m.attempts || 0) + 1; m.status = "failed"; m.error = (err.message || "Rejected by server") + (err.hint ? " — " + err.hint : "");
    await outPut(m); failed++;
  }
  return { synced, failed, pending: 0 };
}

async function flushOutbox() {
  const run = async () => {
    const r = await flushCore();
    if (r.synced || r.failed) {
      const cs = await self.clients.matchAll({ includeUncontrolled: true });
      cs.forEach((c) => c.postMessage({ type: "accessug:synced", synced: r.synced, failed: r.failed }));
    }
    return r;
  };
  if (self.navigator && navigator.locks && navigator.locks.request) {
    return navigator.locks.request("accessug-outbox", { ifAvailable: true }, (lock) => (lock ? run() : { skipped: true }));   // never run at the same time as the open page
  }
  return run();
}

self.addEventListener("sync", (event) => { if (event.tag === SYNC_TAG) event.waitUntil(flushOutbox()); });
self.addEventListener("periodicsync", (event) => { if (event.tag === PERIODIC_TAG) event.waitUntil(flushOutbox().catch(() => {})); });
self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  if (d.type === "FLUSH") event.waitUntil(flushOutbox().catch(() => {}));
});
