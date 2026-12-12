/* ACCESS UG — Offline layer v2
 * 1) Offline sign-in (PBKDF2 salted hash in IndexedDB)  2) Read cache  3) Write queue (outbox)
 * 4) Automatic background sync  5) Offline / syncing banner
 * Load AFTER supabase-js and BEFORE the page's own scripts.
 */
(function () {
  "use strict";
  if (window.AccessOffline) return;

  var SUPABASE_URL = "https://iotmozwesvmieqvsonov.supabase.co";
  var SUPABASE_KEY = "sb_publishable_4dKiWSMcl6wCe5Nn6m0mcQ_Vi8HiSZZ";
  var DB_NAME = "accessug_sync_v2";
  var OFFLINE_READY_ROLES = ["school", "student", "teacher", "admin"];
  var OFFLINE_MAX_DAYS = 30;                     // offline sign-in expires this long after the last online sign-in
  var PBKDF2_ITER = 210000;
  var UUID_ID_TABLES = "academic_terms app_whitelist assessments attendance_requests audit_events behaviour_records blocked_domains classes devices device_branding device_policies direct_messages end_term_results exam_results fee_payments fee_structures notifications office_messages office_updates parent_student_links report_card_templates report_templates reports school_calendar_events school_messages school_payments school_subjects schools staff student_attendance student_result_reports students subjects teacher_attendance teacher_class_assignments teachers timetable_slots".split(" ");
  var QUEUEABLE_FUNCTIONS = { "school-register-user": function (b) { return b && (b.type === "student" || b.type === "teacher"); } };
  var IDEMPOTENT_TABLES = { schools: 1, students: 1, classes: 1, school_settings: 1, office_updates: 1, office_messages: 1 };
  var FETCH_TIMEOUT = 12000, LONG_TIMEOUT = 60000;

  var state = { forced: false, hbTimer: null, flushing: false, listeners: {}, lastSync: null, needsLogin: false };
  var rawClient = null;

  /* ---------- tiny utils ---------- */
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : "m-" + Date.now() + "-" + Math.random().toString(36).slice(2)); }
  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }
  function isOffline() { return state.forced || navigator.onLine === false; }
  var NET_RE = /failed to fetch|networkerror|network request failed|load failed|fetch failed|aborterror|timeout|offline mode|err_internet|retryablefetch/i;
  function isNetworkError(e) { if (!e) return false; if (e.status === 0) return true; return NET_RE.test(String(e.message || e.details || e.name || e)); }
  function uid() { return localStorage.getItem("accessug_offline_uid") || ""; }

  /* ---------- IndexedDB ---------- */
  var dbp;
  function openDB() {
    return dbp || (dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains("outbox")) db.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true });
        if (!db.objectStoreNames.contains("creds")) db.createObjectStore("creds");
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    }));
  }
  function tx(store, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode), s = t.objectStore(store), out;
        try { out = fn(s); } catch (e) { rej(e); return; }
        t.oncomplete = function () { res(out && "result" in out ? out.result : out); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  function kvGet(k) { return tx("kv", "readonly", function (s) { return s.get(k); }); }
  function kvPut(k, v) { return tx("kv", "readwrite", function (s) { s.put(v, k); }); }
  function kvDel(k) { return tx("kv", "readwrite", function (s) { s.delete(k); }); }
  function outAll() { return tx("outbox", "readonly", function (s) { return s.getAll(); }).then(function (a) { return (a || []).sort(function (x, y) { return x.seq - y.seq; }); }); }
  function outAdd(item) { return tx("outbox", "readwrite", function (s) { s.add(item); }); }
  function outPut(item) { return tx("outbox", "readwrite", function (s) { s.put(item); }); }
  function outDel(seq) { return tx("outbox", "readwrite", function (s) { s.delete(seq); }); }
  function credsAll() { return tx("creds", "readonly", function (s) { return s.getAll(); }); }
  function credPut(k, v) { return tx("creds", "readwrite", function (s) { s.put(v, k); }); }

  /* ---------- reachability ---------- */
  function markOffline() {
    if (!state.forced) { state.forced = true; emit("accessug:offline"); renderBanner(); }
    if (!state.hbTimer) state.hbTimer = setInterval(ping, 10000);
  }
  function markOnline() {
    if (state.hbTimer) { clearInterval(state.hbTimer); state.hbTimer = null; }
    var was = state.forced || state.wasOffline;
    state.forced = false; state.wasOffline = false;
    renderBanner();
    if (was) emit("accessug:online");
    flush().then(function () { if (was) emit("accessug:reconnected"); });
  }
  function ping() {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 6000);
    return fetch(SUPABASE_URL + "/auth/v1/health", { headers: { apikey: SUPABASE_KEY }, cache: "no-store", signal: c.signal })
      .then(function () { clearTimeout(t); if (navigator.onLine !== false) markOnline(); return true; })
      .catch(function () { clearTimeout(t); return false; });
  }
  window.addEventListener("online", function () { state.wasOffline = true; ping(); });
  window.addEventListener("offline", function () { state.wasOffline = true; markOffline(); });

  /* custom fetch handed to supabase-js: bounded timeout + instant fail while offline */
  function netFetch(input, init) {
    init = init || {};
    if (isOffline()) return Promise.reject(new TypeError("Failed to fetch (offline mode)"));
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var ms = /\/storage\/v1\/|\/functions\/v1\//.test(url) ? LONG_TIMEOUT : FETCH_TIMEOUT;
    var ctrl = new AbortController(), timedOut = false;
    var t = setTimeout(function () { timedOut = true; ctrl.abort(); }, ms);
    if (init.signal) { if (init.signal.aborted) ctrl.abort(); else init.signal.addEventListener("abort", function () { ctrl.abort(); }); }
    init = Object.assign({}, init, { signal: ctrl.signal });
    return fetch(input, init).then(function (r) { clearTimeout(t); return r; }, function (e) {
      clearTimeout(t);
      if (timedOut || (e && e.name !== "AbortError")) markOffline();
      throw e;
    });
  }

  /* ---------- read cache + query evaluation ---------- */
  function keyFor(table, ops) { return "q:" + uid() + ":" + table + ":" + JSON.stringify(ops); }
  function getCol(row, col) {
    if (col.indexOf("->") < 0) return row[col];
    return col.split(/->>?/).reduce(function (o, k) { return o == null ? o : o[k]; }, row);
  }
  function likeToRe(p, ci) { return new RegExp("^" + String(p).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", ci ? "i" : ""); }
  function cmp(a, b) { if (a == null && b == null) return 0; if (a == null) return -1; if (b == null) return 1; return a < b ? -1 : a > b ? 1 : 0; }
  function parseIn(v) { return String(v).replace(/^\(|\)$/g, "").split(",").map(function (x) { return x.replace(/^"|"$/g, ""); }); }
  function matchOne(row, op, col, val) {
    var v = getCol(row, col), s = v == null ? v : String(v);
    switch (op) {
      case "eq": return s === String(val) || v === val;
      case "neq": return !(s === String(val) || v === val);
      case "gt": return cmp(v, val) > 0; case "gte": return cmp(v, val) >= 0;
      case "lt": return cmp(v, val) < 0; case "lte": return cmp(v, val) <= 0;
      case "like": return s != null && likeToRe(val, false).test(s);
      case "ilike": return s != null && likeToRe(val, true).test(s);
      case "is": return val === null || val === "null" ? v == null : String(v) === String(val);
      case "in": return (Array.isArray(val) ? val.map(String) : parseIn(val)).indexOf(s) >= 0;
      default: return true; // contains/overlaps/textSearch/or → be permissive offline
    }
  }
  function rowMatches(row, filters) {
    for (var i = 0; i < filters.length; i++) {
      var f = filters[i], m = f[0], a = f[1];
      if (["eq","neq","gt","gte","lt","lte","like","ilike","is","in"].indexOf(m) >= 0) { if (!matchOne(row, m, a[0], a[1])) return false; }
      else if (m === "not") { if (matchOne(row, a[1], a[0], a[2])) return false; }
      else if (m === "match") { for (var k in a[0]) if (!matchOne(row, "eq", k, a[0][k])) return false; }
      else if (m === "filter") { if (!matchOne(row, a[1], a[0], a[2])) return false; }
    }
    return true;
  }
  function applyShape(rows, ops) {
    var out = rows.filter(function (r) { return rowMatches(r, ops); });
    ops.forEach(function (o) {
      if (o[0] === "order") { var col = o[1][0], asc = !(o[1][1] && o[1][1].ascending === false); out.sort(function (a, b) { return asc ? cmp(a[col], b[col]) : cmp(b[col], a[col]); }); }
    });
    ops.forEach(function (o) {
      if (o[0] === "limit") out = out.slice(0, o[1][0]);
      if (o[0] === "range") out = out.slice(o[1][0], o[1][1] + 1);
    });
    return out;
  }
  /* overlay still-unsynced local writes on top of cached rows */
  function overlay(rows, table, filters, pending) {
    var out = rows.slice();
    pending.forEach(function (m) {
      if (m.kind === "invoke") {
        var b = m.payload || {};
        if ((table === "students" && b.type === "student") || (table === "teachers" && b.type === "teacher")) {
          var row = Object.assign({ id: "pending-" + m.client_mutation_id, school_id: b.school_id, status: "Active", _pending: true }, table === "students"
            ? { first_name: b.first_name, last_name: b.last_name, student_number: b.student_number, class_id: b.class_id, class_level: b.class_level, gender: b.gender, parent_name: b.parent_name, parent_phone: b.parent_phone }
            : { first_name: b.first_name, last_name: b.last_name, employee_number: b.employee_number, subject: b.subject, phone: b.phone, email: b.email });
          if (rowMatches(row, filters)) out.push(row);
        }
        return;
      }
      if (m.table !== table) return;
      if (m.kind === "insert" || m.kind === "upsert") {
        (Array.isArray(m.payload) ? m.payload : [m.payload]).forEach(function (p) {
          var i = p.id != null ? out.findIndex(function (r) { return String(r.id) === String(p.id); }) : -1;
          if (i >= 0) out[i] = Object.assign({}, out[i], p); else if (rowMatches(p, filters)) out.push(Object.assign({ _pending: true }, p));
        });
      } else if (m.kind === "update") {
        out = out.map(function (r) { return rowMatches(r, m.filters) ? Object.assign({}, r, m.payload, { _pending: true }) : r; });
      } else if (m.kind === "delete") {
        out = out.filter(function (r) { return !rowMatches(r, m.filters); });
      }
    });
    return out;
  }
  function shapeResult(rows, ops) {
    var last = ops.map(function (o) { return o[0]; });
    var head = false, count = null, sel = ops.filter(function (o) { return o[0] === "select"; })[0];
    if (sel && sel[1][1] && sel[1][1].count) { count = rows.length; head = !!sel[1][1].head; }
    if (last.indexOf("maybeSingle") >= 0) return { data: rows[0] || null, error: null, count: count, status: 200, offline: true };
    if (last.indexOf("single") >= 0) return rows.length ? { data: rows[0], error: null, count: count, status: 200, offline: true }
      : { data: null, error: { code: "PGRST116", message: "No cached row found while offline" }, count: count, status: 406, offline: true };
    return { data: head ? null : rows, error: null, count: count, status: 200, offline: true };
  }
  function offlineRead(table, ops) {
    var key = keyFor(table, ops);
    return Promise.all([kvGet(key), outAll()]).then(function (a) {
      var hit = a[0], pending = a[1];
      var filters = ops.filter(function (o) { return o[0] !== "select"; });
      var rows;
      if (hit && hit.rows) rows = hit.rows;
      else return kvGet("t:" + uid() + ":" + table).then(function (tbl) {
        var base = tbl ? Object.keys(tbl).map(function (k) { return tbl[k]; }) : [];
        return finish(applyShape(base, ops));
      });
      return finish(rows);
      function finish(r) {
        var shaped = overlay(r, table, filters, pending);
        shaped = shaped.length !== r.length || pending.some(function (m) { return m.table === table; }) ? applyShape(shaped, ops) : shaped;
        return shapeResult(shaped, ops);
      }
    });
  }
  function cacheRead(table, ops, res) {
    if (!uid()) return;
    var rows = Array.isArray(res.data) ? res.data : (res.data ? [res.data] : []);
    kvPut(keyFor(table, ops), { rows: rows, at: Date.now() }).catch(function () {});
    var tk = "t:" + uid() + ":" + table;
    kvGet(tk).then(function (tbl) {
      tbl = tbl || {}; rows.forEach(function (r) { if (r && r.id != null) tbl[String(r.id)] = r; });
      return kvPut(tk, tbl);
    }).catch(function () {});
  }

  /* ---------- supabase wrapper ---------- */
  var WRITE = { insert: 1, update: 1, upsert: 1, delete: 1 };
  function recorder(table, real, ops, raw) {
    var promise = null;
    function run() {
      if (promise) return promise;
      var first = ops[0] ? ops[0][0] : "select";
      promise = WRITE[first] ? runWrite(table, ops, real) : runRead(table, ops, real);
      return promise;
    }
    return new Proxy(real, {
      get: function (t, p) {
        if (p === "then") return function (a, b) { return run().then(a, b); };
        if (p === "catch") return function (b) { return run().catch(b); };
        if (p === "finally") return function (f) { return run().finally(f); };
        var v = real[p];
        if (typeof v !== "function") return v;
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var next = v.apply(real, args);
          var nops = ops.concat([[String(p), args]]);
          return recorder(table, next || real, nops, raw);
        };
      }
    });
  }
  function runRead(table, ops, real) {
    if (isOffline()) return offlineRead(table, ops);
    return Promise.resolve(real).then(function (res) {
      if (res && res.error && isNetworkError(res.error)) { markOffline(); return offlineRead(table, ops); }
      if (res && !res.error) cacheRead(table, ops, res);
      return res;
    }, function (e) { if (isNetworkError(e)) { markOffline(); return offlineRead(table, ops); } throw e; });
  }
  function runWrite(table, ops, real) {
    var kind = ops[0][0], payload = ops[0][1][0], opts = ops[0][1][1] || {};
    var filters = ops.slice(1).filter(function (o) { return ["select","single","maybeSingle","order","limit"].indexOf(o[0]) < 0; });
    var wantsRows = ops.some(function (o) { return o[0] === "select"; });
    var single = ops.some(function (o) { return o[0] === "single" || o[0] === "maybeSingle"; });
    if (!isOffline()) {
      return Promise.resolve(real).then(function (res) {
        if (res && res.error && isNetworkError(res.error)) { markOffline(); return queue(); }
        return res;
      }, function (e) { if (isNetworkError(e)) { markOffline(); return queue(); } throw e; });
    }
    return queue();
    function queue() {
      var mid = uuid();
      var prepared = payload;
      if (kind === "insert" || kind === "upsert") {
        var list = Array.isArray(payload) ? payload : [payload];
        list = list.map(function (p) {
          p = Object.assign({}, p);
          if (p.id == null && UUID_ID_TABLES.indexOf(table) >= 0) p.id = uuid();
          if (IDEMPOTENT_TABLES[table] && p.client_mutation_id == null) p.client_mutation_id = Array.isArray(payload) ? uuid() : mid;
          return p;
        });
        prepared = Array.isArray(payload) ? list : list[0];
      } else if (kind === "update" && IDEMPOTENT_TABLES[table]) { /* update is naturally idempotent */ }
      var item = { client_mutation_id: mid, table: table, kind: kind, payload: prepared, opts: opts, filters: filters, queued_at: new Date().toISOString(), uid: uid(), attempts: 0, status: "pending", error: null };
      return outAdd(item).then(function () {
        emit("accessug:queued", { table: table, kind: kind }); renderBanner();
        var rows = Array.isArray(prepared) ? prepared : (kind === "insert" || kind === "upsert" ? [prepared] : []);
        var data = !wantsRows ? null : (single ? (rows[0] || null) : rows);
        return { data: data, error: null, count: null, status: 201, statusText: "Queued", offline: true, queued: true };
      });
    }
  }

  function wrapClient(client) {
    rawClient = client;
    var auth = client.auth;
    var offlineAuth = new Proxy(auth, {
      get: function (t, p) {
        if (p === "getSession") return function () {
          return auth.getSession().then(function (r) {
            if (r && r.data && r.data.session) { touchUser(r.data.session.user); return r; }
            return synthetic(r);
          }, function (e) { return synthetic(null, e); });
        };
        if (p === "getUser") return function (jwt) {
          return auth.getUser(jwt).then(function (r) {
            if (r && r.data && r.data.user) return r;
            if (isOffline() || (r && r.error && isNetworkError(r.error))) return syntheticUser(r);
            return r;
          }, function (e) { return syntheticUser(null, e); });
        };
        if (p === "onAuthStateChange") return function (cb) {
          return auth.onAuthStateChange(function (ev, s) { if (ev === "SIGNED_OUT" && (isOffline() || sessionStorage.getItem("accessug_offline_session") === "1") && !state.userSignOut) return; cb(ev, s); });
        };
        if (p === "signOut") return function (o) {
          state.userSignOut = true;
          localStorage.removeItem("accessug_offline_active"); sessionStorage.removeItem("accessug_offline_session");
          return (isOffline() ? auth.signOut({ scope: "local" }) : auth.signOut(o)).catch(function () { return auth.signOut({ scope: "local" }); });
        };
        var v = auth[p]; return typeof v === "function" ? v.bind(auth) : v;
      }
    });
    function snapshotUser() { try { return JSON.parse(localStorage.getItem("accessug_offline_user") || "null"); } catch (e) { return null; } }
    function active() { return localStorage.getItem("accessug_offline_active") === "1" && snapshotUser(); }
    function synthetic(r, err) {
      if ((isOffline() || (r && r.error && isNetworkError(r.error)) || err) && active()) {
        var u = snapshotUser();
        return { data: { session: { access_token: "offline", refresh_token: "offline", expires_in: 3600, token_type: "bearer", user: u, offline: true } }, error: null };
      }
      return r || { data: { session: null }, error: null };
    }
    function syntheticUser(r) { if (active()) return { data: { user: snapshotUser() }, error: null }; return r || { data: { user: null }, error: null }; }
    function touchUser(u) { if (u && u.id) { localStorage.setItem("accessug_offline_uid", u.id); localStorage.setItem("accessug_offline_user", JSON.stringify({ id: u.id, email: u.email, user_metadata: u.user_metadata || {}, app_metadata: u.app_metadata || {}, aud: "authenticated" })); } }
    return new Proxy(client, {
      get: function (t, p) {
        if (p === "auth") return offlineAuth;
        if (p === "from") return function (table) { return recorder(table, client.from(table), [], client); };
        if (p === "rpc") return function (fn, args, o) {
          var key = "r:" + uid() + ":" + fn + ":" + JSON.stringify(args || {});
          var mk = function () { return Promise.resolve(client.rpc(fn, args, o)); };
          if (isOffline()) return kvGet(key).then(function (h) { return h ? { data: h.data, error: null, offline: true } : { data: null, error: { message: "Offline: '" + fn + "' needs internet" }, offline: true }; });
          return mk().then(function (res) {
            if (res && res.error && isNetworkError(res.error)) { markOffline(); return kvGet(key).then(function (h) { return h ? { data: h.data, error: null, offline: true } : res; }); }
            if (res && !res.error && /^(get|school_find|fetch|list)/.test(fn)) kvPut(key, { data: res.data, at: Date.now() }).catch(function () {});
            return res;
          });
        };
        var v = client[p]; return typeof v === "function" ? v.bind(client) : v;
      }
    });
  }

  /* ---------- outbox sync ---------- */
  function canQueueFn(name, body) { var f = QUEUEABLE_FUNCTIONS[name]; return !!(f && f(body)); }
  function queueInvoke(name, body) {
    var mid = uuid();
    var item = { client_mutation_id: mid, table: "fn:" + name, kind: "invoke", fn: name, payload: body, filters: [], queued_at: new Date().toISOString(), uid: uid(), attempts: 0, status: "pending", error: null };
    return outAdd(item).then(function () {
      emit("accessug:queued", { fn: name }); renderBanner();
      return { data: { queued: true, record_id: "pending-" + mid }, error: null, queued: true, offline: true };
    });
  }
  function runInvoke(m) {
    return rawClient.functions.invoke(m.fn, { body: m.payload }).then(function (r) {
      if (r.error) {
        var e = { message: r.error.message || "Function failed", status: r.error.name === "FunctionsFetchError" ? 0 : ((r.error.context && r.error.context.status) || 500) };
        if (r.error.context && r.error.context.json) return r.error.context.json().then(function (j) { e.message = (j && (j.error || j.message)) || e.message; return { error: e, status: e.status }; }, function () { return { error: e, status: e.status }; });
        return { error: e, status: e.status };
      }
      if (r.data && r.data.error) return { error: { message: String(r.data.error) , status: 400 } };
      return { data: r.data, error: null };
    });
  }
  function buildReal(m) {
    if (m.kind === "invoke") return runInvoke(m);
    var q = rawClient.from(m.table);
    var payload = m.payload;
    if (m.kind === "insert") q = q.insert(payload, m.opts);
    else if (m.kind === "upsert") q = q.upsert(payload, m.opts);
    else if (m.kind === "update") q = q.update(payload, m.opts);
    else q = q.delete(m.opts);
    (m.filters || []).forEach(function (f) { q = q[f[0]].apply(q, f[1]); });
    if (m.kind === "insert" || m.kind === "upsert") q = q.select();
    return q;
  }
  function flush() {
    if (state.flushing || isOffline() || !rawClient) return Promise.resolve({ skipped: true });
    state.flushing = true; var synced = 0, failed = 0;
    var run = function () {
      return outAll().then(function (items) {
        items = items.filter(function (i) { return i.status !== "failed" && (!i.uid || i.uid === uid()); });
        var chain = Promise.resolve(), stop = false;
        items.forEach(function (m, idx) {
          chain = chain.then(function () {
            if (stop) return;
            renderBanner({ syncing: true, left: items.length - idx });
            return buildReal(m).then(function (res) {
              var err = res && res.error;
              if (!err) { return finish(m, res, items.slice(idx + 1)); }
              if (isNetworkError(err)) { markOffline(); stop = true; return; }
              if (err.code === "23505" && /client_mutation_id/.test(err.message + (err.details || ""))) return finish(m, null, []);   // already applied earlier
              if (res.status === 401 || /jwt|expired|PGRST30/i.test(err.message || "") || err.code === "PGRST301") {
                return rawClient.auth.refreshSession().then(function (r) { if (r.error || !r.data.session) { state.needsLogin = true; } stop = true; if (!state.needsLogin) setTimeout(flush, 800); });
              }
              m.attempts++; m.status = "failed"; m.error = (err.message || "Rejected by server") + (err.hint ? " — " + err.hint : ""); failed++;
              return outPut(m);
            }, function (e) { if (isNetworkError(e)) { markOffline(); stop = true; } else { m.attempts++; m.status = "failed"; m.error = String(e.message || e); failed++; return outPut(m); } });
          });
        });
        return chain;
      });
    };
    function finish(m, res, rest) {
      synced++;
      var p = outDel(m.seq);
      return p;
    }
    return run().catch(function (e) { console.warn("[AccessOffline] sync error", e); }).then(function () {
      state.flushing = false; state.lastSync = Date.now();
      return outAll().then(function (left) {
        var pending = left.filter(function (i) { return i.status !== "failed"; }).length;
        renderBanner({ justSynced: synced > 0 && pending === 0 });
        if (synced) emit("accessug:synced", { synced: synced, failed: failed });
        return { synced: synced, failed: failed, pending: pending };
      });
    });
  }
  setInterval(function () { if (!isOffline()) outAll().then(function (a) { if (a.some(function (i) { return i.status !== "failed"; })) flush(); }); }, 30000);

  /* ---------- offline credentials ---------- */
  var enc = new TextEncoder();
  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function derive(pw, salt, iter) {
    return crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]).then(function (k) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iter }, k, 256);
    });
  }
  function snap(store, prefix) { var o = {}; for (var i = 0; i < store.length; i++) { var k = store.key(i); if (k.indexOf("accessug_") === 0 && k.indexOf("accessug_offline_") !== 0 && k !== "accessug_landing_theme") o[k] = store.getItem(k); } return o; }
  function rememberLogin(identifier, password, mail, user) {
    if (!crypto.subtle || !user) return Promise.resolve(false);
    var salt = crypto.getRandomValues(new Uint8Array(16));
    return derive(password, salt, PBKDF2_ITER).then(function (bits) {
      var ls = snap(localStorage), ss = snap(sessionStorage);
      var role = ls.accessug_selected_role || "";
      var rec = {
        uid: user.id, ids: [].concat(identifier, mail || "").map(function (x) { return String(x || "").trim().toLowerCase(); }).filter(Boolean),
        salt: b64(salt), hash: b64(bits), iter: PBKDF2_ITER, role: role, savedAt: Date.now(),
        user: { id: user.id, email: user.email, user_metadata: user.user_metadata || {}, app_metadata: user.app_metadata || {}, aud: "authenticated" },
        ls: ls, ss: ss
      };
      localStorage.setItem("accessug_offline_uid", user.id);
      localStorage.setItem("accessug_offline_user", JSON.stringify(rec.user));
      localStorage.setItem("accessug_offline_active", "1");
      return credPut(user.id, rec).then(function () { return true; });
    }).catch(function (e) { console.warn("[AccessOffline] could not remember login", e); return false; });
  }
  function lockInfo() { try { return JSON.parse(localStorage.getItem("accessug_offline_lock") || "{}"); } catch (e) { return {}; } }
  function offlineLogin(identifier, password, expectedRole) {
    var id = String(identifier).trim().toLowerCase(), lk = lockInfo();
    if (lk.until && Date.now() < lk.until) return Promise.reject(new Error("Too many wrong attempts. Try again in " + Math.ceil((lk.until - Date.now()) / 1000) + " seconds."));
    return credsAll().then(function (all) {
      var rec = all.filter(function (r) { return r.ids.indexOf(id) >= 0; })[0];
      if (!rec) throw new Error("No internet, and this device hasn't signed in with that account before. Connect to the internet once to sign in; after that offline sign-in will work on this device.");
      if ((Date.now() - rec.savedAt) > OFFLINE_MAX_DAYS * 864e5) throw new Error("Offline sign-in has expired (" + OFFLINE_MAX_DAYS + " days). Please sign in once with internet.");
      if (OFFLINE_READY_ROLES.indexOf(rec.role) < 0) throw new Error("Offline mode isn't available for the " + (rec.role || "selected") + " portal yet. Please sign in with internet.");
      return derive(password, unb64(rec.salt), rec.iter).then(function (bits) {
        var a = new Uint8Array(bits), b = unb64(rec.hash), d = a.length ^ b.length;
        for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i];
        if (d !== 0) {
          var n = (lk.n || 0) + 1; localStorage.setItem("accessug_offline_lock", JSON.stringify(n >= 5 ? { n: 0, until: Date.now() + 60000 } : { n: n }));
          throw new Error("Incorrect password.");
        }
        if (expectedRole && rec.role !== expectedRole) throw new Error("Offline sign-in is only available to the " + expectedRole + " portal.");
        localStorage.removeItem("accessug_offline_lock");
        Object.keys(rec.ls).forEach(function (k) { localStorage.setItem(k, rec.ls[k]); });
        Object.keys(rec.ss).forEach(function (k) { sessionStorage.setItem(k, rec.ss[k]); });
        localStorage.setItem("accessug_offline_uid", rec.uid);
        localStorage.setItem("accessug_offline_user", JSON.stringify(rec.user));
        localStorage.setItem("accessug_offline_active", "1");
        sessionStorage.setItem("accessug_offline_session", "1");
        return { role: rec.role, redirect: "./" + ({ school: "school-dashboard.html", student: "student-dashboard.html", teacher: "teacher-dashboard.html", admin: "admin-dashboard.html" }[rec.role] || "index.html") };
      });
    });
  }
  function forgetDevice() {
    return Promise.all([tx("creds", "readwrite", function (s) { s.clear(); }), tx("kv", "readwrite", function (s) { s.clear(); })]).then(function () {
      ["accessug_offline_uid", "accessug_offline_user", "accessug_offline_active", "accessug_offline_lock"].forEach(function (k) { localStorage.removeItem(k); });
    });
  }

  /* ---------- banner ---------- */
  var bannerCtx = null, bannerEl = null, hideT = null;
  function ensureBanner() {
    if (bannerEl) return bannerEl;
    var st = document.createElement("style");
    st.textContent = ".aoff{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;max-width:min(94vw,640px);display:none;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;font:600 13px/1.35 Inter,system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.28);color:#fff}" +
      ".aoff.show{display:flex}.aoff.off{background:#b45309}.aoff.sync{background:#1457a6}.aoff.ok{background:#15966b}.aoff.err{background:#b91c1c}" +
      ".aoff button{all:unset;cursor:pointer;padding:5px 10px;border-radius:8px;background:rgba(255,255,255,.2);font-weight:700;white-space:nowrap}.aoff .dot{width:9px;height:9px;border-radius:50%;background:#fff;flex:none}" +
      ".aoff-m{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px}.aoff-m div.b{background:#fff;color:#0f172a;border-radius:14px;max-width:560px;width:100%;max-height:80vh;overflow:auto;padding:18px;font:14px/1.45 Inter,system-ui,sans-serif}" +
      ".aoff-m li{margin:8px 0;padding:8px;border:1px solid #e2e8f0;border-radius:8px;list-style:none}.aoff-m ul{padding:0}.aoff-m button{margin:6px 6px 0 0;padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer;font-weight:600}";
    document.head.appendChild(st);
    bannerEl = document.createElement("div"); bannerEl.className = "aoff"; bannerEl.setAttribute("role", "status"); bannerEl.setAttribute("aria-live", "polite");
    document.body.appendChild(bannerEl); return bannerEl;
  }
  function renderBanner(o) {
    if (!bannerCtx) return; o = o || {};
    outAll().then(function (items) {
      var pend = items.filter(function (i) { return i.status !== "failed"; }).length, bad = items.filter(function (i) { return i.status === "failed"; }).length;
      var el = ensureBanner(), cls, html, btn = "";
      clearTimeout(hideT);
      if (isOffline()) {
        cls = "off";
        html = bannerCtx === "login"
          ? "You're offline. Use credentials saved on this device to sign in; actions that need the server require internet."
          : "You're offline. Cached information is available here; supported changes sync when internet returns." + (pend ? " (" + pend + " waiting)" : "");
      } else if (state.needsLogin && pend) { cls = "err"; html = pend + " change(s) are waiting. Your session expired — sign in again with internet to sync them."; }
      else if (o.syncing || (state.flushing && pend)) { cls = "sync"; html = "Back online — syncing " + (o.left || pend) + " change(s)…"; }
      else if (bad) { cls = "err"; html = bad + " change(s) couldn't sync."; btn = "<button data-a='view'>Review</button>"; }
      else if (o.justSynced) { cls = "ok"; html = "All changes synced."; hideT = setTimeout(function () { el.classList.remove("show"); }, 4000); }
      else if (pend) { cls = "sync"; html = pend + " change(s) waiting to sync."; btn = "<button data-a='sync'>Sync now</button>"; }
      else { el.classList.remove("show"); return; }
      el.className = "aoff show " + cls; el.innerHTML = '<span class="dot"></span><span>' + html + "</span>" + btn;
      var b = el.querySelector("button"); if (b) b.onclick = function () { if (b.dataset.a === "sync") flush(); else reviewFailed(); };
    });
  }
  function reviewFailed() {
    outAll().then(function (items) {
      var bad = items.filter(function (i) { return i.status === "failed"; });
      var m = document.createElement("div"); m.className = "aoff-m";
      m.innerHTML = '<div class="b"><strong>Changes that could not sync</strong><ul>' + bad.map(function (i) {
        return "<li><b>" + (i.kind === "invoke" ? "register " + ((i.payload && i.payload.type) || "user") : i.kind + " on " + i.table) + "</b> — " + String(i.error || "").replace(/</g, "&lt;") + '<br><button data-r="' + i.seq + '">Retry</button><button data-d="' + i.seq + '">Discard</button></li>';
      }).join("") + '</ul><button data-x="1">Close</button></div>';
      m.onclick = function (e) {
        var t = e.target, seq = t.dataset && (t.dataset.r || t.dataset.d);
        if (t.dataset.x || t === m) { m.remove(); return; }
        if (t.dataset.d) outDel(Number(seq)).then(function () { m.remove(); renderBanner(); });
        if (t.dataset.r) outAll().then(function (a) { var it = a.filter(function (x) { return x.seq == seq; })[0]; if (it) { it.status = "pending"; it.error = null; return outPut(it); } }).then(function () { m.remove(); flush(); });
      };
      document.body.appendChild(m);
    });
  }
  function initBanner(o) {
    bannerCtx = (o && o.context) || "dashboard";
    var go = function () { ensureBanner(); renderBanner(); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
    window.addEventListener("online", function () { renderBanner(); });
    window.addEventListener("offline", function () { renderBanner(); });
    if (sessionStorage.getItem("accessug_offline_session") === "1" || bannerCtx === "dashboard") setTimeout(function () { if (navigator.onLine !== false) ping(); }, 1500);
  }

  /* ---------- service worker ---------- */
  function registerSW() { if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("./sw.js").catch(function (e) { console.warn("[AccessOffline] SW not registered", e); }); }

  window.AccessOffline = {
    fetch: netFetch, wrapClient: wrapClient, isOffline: isOffline, isNetworkError: isNetworkError,
    rememberLogin: rememberLogin, offlineLogin: offlineLogin, forgetDevice: forgetDevice,
    initBanner: initBanner, flush: flush, ping: ping, registerSW: registerSW,
    queue: outAll, readyRoles: OFFLINE_READY_ROLES, canQueueFn: canQueueFn, queueInvoke: queueInvoke
  };
  registerSW();
})();
