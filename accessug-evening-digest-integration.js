/*!
 * Access UG — Evening Parent Digest · Dashboard Integration v3.0.0
 * Works in school-dashboard.html, admin-dashboard.html and teacher-dashboard.html.
 * Needs: supabase-evening-digest-v3.sql applied, and evening-parent-digest.js loaded first.
 *
 * Each page needs ONE line in <head> or <body>:
 *   <meta name="accessug-digest-role" content="school|admin|teacher">
 *
 * What it does
 *   • Adds a "WhatsApp Digest" sidebar item and page.
 *   • Builds today's queue from real records (RPC queue_evening_digests).
 *   • Approve → preview → open WhatsApp with the digest image → confirm sent.
 *   • Locks sending until the school's send time (default 6:00 PM Kampala),
 *     enforced again on the server.
 *   • Skips parents without a valid Ugandan mobile / WhatsApp number.
 */
(function () {
  "use strict";
  if (window.__ACCESSUG_DIGEST_PLUGIN_LOADED__) return;
  window.__ACCESSUG_DIGEST_PLUGIN_LOADED__ = true;

  var TZ = "Africa/Kampala";
  var SETTINGS_KEY = "accessug_evening_digest_settings_v2";
  var OPENED_KEY = "accessug_digest_opened_v1";
  var ADMIN_SCHOOL_KEY = "accessug_digest_admin_school_v1";
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var TEMPLATES = {
    "gold-letterhead": { name: "Gold Letterhead", note: "Navy and gold", primaryColor: "#061A38", accentColor: "#D4A329", badgeTheme: "gold" },
    "emerald-standard": { name: "Emerald Standard", note: "Deep green", primaryColor: "#064E3B", accentColor: "#10B981", badgeTheme: "emerald" },
    "royal-maroon": { name: "Royal Maroon", note: "Maroon and gold", primaryColor: "#581C2E", accentColor: "#D4A329", badgeTheme: "gold" },
    "academic-blue": { name: "Academic Blue", note: "Clean blue", primaryColor: "#1769D2", accentColor: "#D4A329", badgeTheme: "gold" }
  };

  var DEFAULTS = {
    enabled: true, sendTime: "18:00", allowEarlySend: false, templateId: "gold-letterhead",
    allowedRoles: ["school", "admin", "teacher"], requireApproval: true, whatsappOnly: true,
    includeFees: true, includeSickbay: true, portalUrl: "https://jovankaliisa.github.io/AccessUg/",
    loginInstruction: "Sign in with your registered email or parent phone number.",
    defaultNotice: "Log in to the Access UG Parent Portal for full marks and fee receipts."
  };

  var S = {
    role: "school", sid: null, cfg: null, rows: [], loaded: false, loading: false, busy: {},
    tab: "send", cls: "all", q: "", schools: [], settingsOpen: false, lastOpenState: null,
    notice: null, dbSettings: false
  };

  /* ---------- tiny helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function sb() { return window.supabaseClient || null; }
  function role() {
    var m = document.querySelector('meta[name="accessug-digest-role"]');
    return m ? String(m.content || "school").toLowerCase() : "school";
  }
  function kampalaParts() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + "-" + p.month + "-" + p.day, minutes: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  function ugx(n) { return "UGX " + Math.round(Number(n) || 0).toLocaleString("en-US"); }
  function clock12(hhmm) {
    var s = String(hhmm || "18:00").split(":"), h = Number(s[0]), m = s[1] || "00";
    return (h % 12 || 12) + ":" + m + (h >= 12 ? " PM" : " AM");
  }
  function sentTime(iso) {
    try { return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).toUpperCase(); }
    catch (_e) { return ""; }
  }
  function initials(name) {
    var p = String(name || "?").trim().split(/\s+/);
    return ((p[0] || "?").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : "")).toUpperCase();
  }
  function opened() { try { return JSON.parse(sessionStorage.getItem(OPENED_KEY) || "{}"); } catch (_e) { return {}; } }
  function setOpened(id, v) {
    var o = opened(); if (v) o[id] = v; else delete o[id];
    try { sessionStorage.setItem(OPENED_KEY, JSON.stringify(o)); } catch (_e) {}
  }

  /* ---------- school / identity ---------- */
  function resolveSchoolId() {
    if (S.role === "admin") {
      var picked = null;
      try { picked = sessionStorage.getItem(ADMIN_SCHOOL_KEY); } catch (_e) {}
      return picked || null;
    }
    var id = null;
    // The dashboards declare these with let/const, so they are NOT on window — read them directly.
    try { if (typeof teacherSchoolId !== "undefined" && teacherSchoolId) id = teacherSchoolId; } catch (_e) {}
    try { if (!id && typeof schoolId !== "undefined" && schoolId) id = schoolId; } catch (_e) {}
    if (!id && window.schoolId) id = window.schoolId;
    if (!id) {
      try { id = sessionStorage.getItem("accessug_school_id") || localStorage.getItem("accessug_school_id"); } catch (_e) {}
    }
    return id ? String(id) : null;
  }
  function schoolInfo() {
    var sc = null;
    try { if (typeof school !== "undefined" && school) sc = school; } catch (_e) {}
    sc = sc || window.school || {};
    return sc;
  }
  function liveSchool() { return !!(S.sid && UUID_RE.test(S.sid) && sb()); }

  /* ---------- settings ---------- */
  function fromDb(r) {
    return {
      enabled: r.enabled, sendTime: String(r.send_time || "18:00").slice(0, 5), allowEarlySend: r.allow_early_send,
      templateId: r.template_id, allowedRoles: r.allowed_roles || DEFAULTS.allowedRoles,
      requireApproval: r.require_approval, whatsappOnly: r.whatsapp_only, includeFees: r.include_fees,
      includeSickbay: r.include_sickbay, portalUrl: r.portal_url || DEFAULTS.portalUrl, loginInstruction: r.login_instruction || DEFAULTS.loginInstruction,
      defaultNotice: r.default_notice || DEFAULTS.defaultNotice
    };
  }
  function toDb(c) {
    var t = TEMPLATES[c.templateId] || TEMPLATES["gold-letterhead"];
    return {
      school_id: S.sid, enabled: c.enabled, send_time: c.sendTime + ":00", allow_early_send: c.allowEarlySend,
      template_id: c.templateId, primary_color: t.primaryColor, accent_color: t.accentColor, badge_theme: t.badgeTheme,
      allowed_roles: c.allowedRoles, require_approval: c.requireApproval, whatsapp_only: c.whatsappOnly,
      include_fees: c.includeFees, include_sickbay: c.includeSickbay, portal_url: c.portalUrl,
      login_instruction: c.loginInstruction, default_notice: c.defaultNotice, updated_at: new Date().toISOString()
    };
  }
  function localSettings() {
    try { var raw = localStorage.getItem(SETTINGS_KEY); if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw)); } catch (_e) {}
    return Object.assign({}, DEFAULTS);
  }
  async function loadSettings() {
    var cfg = localSettings();
    S.dbSettings = false;
    if (liveSchool()) {
      try {
        var r = await sb().from("evening_digest_settings").select("*").eq("school_id", S.sid).maybeSingle();
        if (!r.error && r.data) { cfg = Object.assign({}, DEFAULTS, fromDb(r.data)); S.dbSettings = true; }
      } catch (_e) {}
    }
    S.cfg = cfg;
    return cfg;
  }
  async function saveSettings(cfg) {
    S.cfg = cfg;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg)); } catch (_e) {}
    if (!liveSchool()) return { ok: true, local: true };
    var r = await sb().from("evening_digest_settings").upsert(toDb(cfg), { onConflict: "school_id" });
    if (r.error) return { ok: false, message: r.error.message };
    S.dbSettings = true;
    return { ok: true };
  }
  function tpl() { return TEMPLATES[(S.cfg || DEFAULTS).templateId] || TEMPLATES["gold-letterhead"]; }

  /* ---------- send gate ---------- */
  function gate() {
    var cfg = S.cfg || DEFAULTS;
    var seg = String(cfg.sendTime || "18:00").split(":");
    var target = Number(seg[0] || 18) * 60 + Number(seg[1] || 0);
    var now = kampalaParts().minutes;
    var open = !!cfg.allowEarlySend || now >= target;
    var left = Math.max(target - now, 0);
    var text;
    if (cfg.allowEarlySend && now < target) text = "Testing override on. Sending is unlocked before " + clock12(cfg.sendTime) + ".";
    else if (open) text = "Sending is open since " + clock12(cfg.sendTime) + ".";
    else text = "Sending unlocks at " + clock12(cfg.sendTime) + ", in " + (left >= 60 ? Math.floor(left / 60) + " h " : "") + (left % 60) + " min.";
    return { open: open, text: text };
  }
  function roleAllowed() { return (S.cfg || DEFAULTS).allowedRoles.indexOf(S.role) !== -1; }

  /* ---------- data ---------- */
  async function loadSchoolsForAdmin() {
    if (S.role !== "admin" || S.schools.length || !sb()) return;
    try {
      var r = await sb().from("schools").select("id,name").order("name");
      if (!r.error && r.data) S.schools = r.data;
    } catch (_e) {}
    if (!S.sid && S.schools.length) {
      S.sid = S.schools[0].id;
      try { sessionStorage.setItem(ADMIN_SCHOOL_KEY, S.sid); } catch (_e) {}
    }
  }
  async function loadRows() {
    if (!liveSchool()) { S.rows = []; return; }
    var r = await sb().from("evening_digest_approvals").select("*")
      .eq("school_id", S.sid).eq("digest_date", kampalaParts().date)
      .order("class_name", { ascending: true }).order("student_name", { ascending: true }).limit(3000);
    if (r.error) throw r.error;
    S.rows = r.data || [];
  }
  async function refresh(rebuild) {
    S.loading = true; render();
    try {
      S.role = role();
      if (S.role === "admin") await loadSchoolsForAdmin();
      else S.sid = resolveSchoolId();
      await loadSettings();
      if (liveSchool() && rebuild) {
        var q = await sb().rpc("queue_evening_digests", { p_school_id: S.sid });
        if (q.error) throw q.error;
        var row = Array.isArray(q.data) ? q.data[0] : q.data;
        if (row) S.notice = { kind: "ok", text: "Queue updated: " + row.queued_count + " students checked, " + row.whatsapp_ready + " ready for WhatsApp, " + row.skipped_count + " skipped." };
      }
      await loadRows();
      S.loaded = true;
    } catch (e) {
      S.notice = { kind: "err", text: friendlyError(e) };
    }
    S.loading = false; render();
  }
  function friendlyError(e) {
    var m = (e && (e.message || e.details)) || String(e);
    if (/queue_evening_digests|evening_digest_approvals|schema cache|does not exist|PGRST20/i.test(m))
      return "The digest tables are not in Supabase yet. Run supabase-evening-digest-v3.sql in the Supabase SQL Editor, then press Refresh queue. (" + m + ")";
    return m;
  }

  /* ---------- row helpers ---------- */
  function rowBucket(r) {
    if (r.status === "sent") return "sent";
    if (!r.has_whatsapp || r.status === "skipped" || r.status === "rejected") return "skip";
    return "send";
  }
  function visibleRows() {
    var q = S.q.trim().toLowerCase();
    return S.rows.filter(function (r) {
      if (rowBucket(r) !== S.tab) return false;
      if (S.cls !== "all" && r.class_name !== S.cls) return false;
      if (q && (String(r.student_name).toLowerCase().indexOf(q) === -1 && String(r.parent_name || "").toLowerCase().indexOf(q) === -1)) return false;
      return true;
    });
  }
  function counts() {
    var c = { send: 0, sent: 0, skip: 0, pending: 0 };
    S.rows.forEach(function (r) { var b = rowBucket(r); c[b]++; if (b === "send" && r.status === "pending") c.pending++; });
    return c;
  }
  function phoneDisplay(e164) {
    var d = String(e164 || "");
    return d.length === 12 ? "+256 " + d.slice(3, 6) + " " + d.slice(6, 9) + " " + d.slice(9) : (d ? "+" + d : "");
  }

  /* ---------- digest image + message ---------- */
  function buildDigest(r) {
    var cfg = S.cfg, t = tpl(), sc = schoolInfo(), p = r.payload_json || {};
    var schoolCfg = {
      name: sc.name || localStorage.getItem("accessug_school_name") || "Access UG Partner School",
      motto: sc.motto || "", primaryColor: t.primaryColor, accentColor: t.accentColor, badgeTheme: t.badgeTheme,
      logoUrl: sc.logo_url || sc.logoUrl || "", portalUrl: String(cfg.portalUrl || DEFAULTS.portalUrl).replace(/^https?:\/\//i, "").replace(/\/+$/, ""), loginInstruction: cfg.loginInstruction
    };
    var student = {
      name: r.student_name, parentName: r.parent_name || "Parent / Guardian", classStream: r.class_name || "",
      admissionNo: p.admissionNo || "—", smartPassId: p.smartPassId || "", photoUrl: p.photoUrl || ""
    };
    var daily = {
      date: r.digest_date,
      attendance: p.attendance || { status: r.attendance_status || "Not marked", checkIn: "—", checkOut: "Pending" },
      conduct: p.conduct || { netPoints: Number(r.conduct_points || 0), remark: "" },
      homework: p.homework || { totalCount: r.homework_count || 0, items: [] },
      highlights: {
        assessment: "Log in to the portal for full subject marks.",
        sickbay: cfg.includeSickbay ? "None recorded today." : "Not shown",
        feeBalance: cfg.includeFees ? Number(r.fee_balance || 0) : 0,
        notice: cfg.defaultNotice
      }
    };
    return { schoolCfg: schoolCfg, student: student, daily: daily };
  }

  /* ---------- formal WhatsApp message ---------- */
  function longDate(iso) {
    try { return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(iso + "T12:00:00+03:00")); }
    catch (_e) { return iso; }
  }
  function formalMessage(d, row, link) {
    var sc = d.schoolCfg.name, cfg = S.cfg || DEFAULTS, a = d.daily.attendance || {}, c = d.daily.conduct || {}, hw = d.daily.homework || {};
    var portal = String(d.schoolCfg.portalUrl || "").replace(/^https?:\/\//i, "");
    var L = [];
    L.push("*" + String(sc).toUpperCase() + "*");
    L.push("_Official Evening Student Digest_");
    L.push(longDate(row.digest_date));
    L.push("");
    L.push("Dear Parent/Guardian of *" + d.student.name + "*" + (d.student.classStream ? " (" + d.student.classStream + ")" : "") + ",");
    L.push("");
    L.push("Greetings from " + sc + ". Here is your child’s summary for today.");
    if (link) { L.push(""); L.push("📄 *Open today’s digest card:*"); L.push(link); }
    L.push("");
    var att = String(a.status || "Not marked");
    var attLine = /not marked/i.test(att) ? "not yet recorded today" : att;
    if (/present|late/i.test(att) && a.checkIn && a.checkIn !== "—") attLine += " (in " + a.checkIn + (a.checkOut && a.checkOut !== "Pending" ? ", out " + a.checkOut : "") + ")";
    L.push("• *Attendance:* " + attLine);
    var pts = Number(c.netPoints || 0), hasRemark = c.remark && !/^No conduct entries/i.test(c.remark);
    L.push("• *Conduct:* " + (pts > 0 ? "+" + pts + " merit points" : pts < 0 ? pts + " points" : "no points recorded today") + (hasRemark ? " — “" + c.remark + "”" : ""));
    var items = (hw.items || []).slice(0, 3), total = Number(hw.totalCount || items.length || 0);
    if (total > 0) {
      L.push("• *Homework:* " + total + " assignment" + (total === 1 ? "" : "s") + " given today");
      items.forEach(function (it) { L.push("    – " + (it.subject || "General") + ": " + (it.title || "Classwork task")); });
    } else L.push("• *Homework:* none given today");
    if (cfg.includeFees) {
      var fee = Number(row.fee_balance || 0);
      L.push("• *Fee balance:* " + (fee > 0 ? ugx(fee) + " outstanding" : "no outstanding balance on record"));
    }
    L.push("");
    L.push("For full subject marks, teacher remarks, the timetable and fee receipts, please log in to the *Access UG Parent & Guardian Portal*:");
    L.push("https://" + portal);
    L.push(d.schoolCfg.loginInstruction || "Sign in with your registered email or parent phone number.");
    L.push("");
    L.push("Yours faithfully,");
    L.push("The Administration");
    L.push(sc);
    L.push("_Verified digital record • Generated by Access UG_");
    return L.join("\n");
  }
  function waHtml(text) {
    return esc(text).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/_([^_\n]+)_/g, "<i>$1</i>").replace(/\n/g, "<br>");
  }
  // Build the card, upload it, and return the ready-to-open WhatsApp URL.
  async function prepareSend(row) {
    var L = lib(); if (!L) throw new Error("The digest image builder is not loaded on this page.");
    var d = buildDigest(row), res = await L.generate(d.schoolCfg, d.student, d.daily);
    var link = await cardLink(row, res);
    var msg = formalMessage(d, row, link);
    return { url: L.buildWhatsAppUrl(row.whatsapp_phone, msg), linked: !!link, res: res, d: d, msg: msg };
  }
  function lib() { return window.EveningParentDigest || null; }

  /* ---------- actions ---------- */
  function toast(text, kind) {
    var el = $("epdToast");
    if (!el) { el = document.createElement("div"); el.id = "epdToast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.className = "epd-toast " + (kind || "ok"); el.textContent = text; el.style.display = "block";
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.style.display = "none"; }, 6500);
  }
  function findRow(id) { return S.rows.find(function (r) { return r.id === id; }); }

  async function approve(ids) {
    if (!ids.length) return;
    S.busy.approve = true; render();
    var r = await sb().rpc("approve_evening_digests", { p_ids: ids });
    S.busy.approve = false;
    if (r.error) { toast(r.error.message, "err"); render(); return; }
    toast(r.data + " digest" + (r.data === 1 ? "" : "s") + " approved.");
    await loadRows(); render();
  }
  async function hold(id) {
    var r = await sb().rpc("reject_evening_digest", { p_id: id });
    if (r.error) toast(r.error.message, "err");
    await loadRows(); render();
  }
  async function preview(id) {
    var row = findRow(id), L = lib();
    if (!row || !L) { toast("The digest image builder is not loaded on this page.", "err"); return; }
    openModal('<div class="epd-modal-body"><p class="epd-muted">Building the digest for ' + esc(row.student_name) + '…</p></div>', row.student_name);
    try {
      var d = buildDigest(row), res = await L.generate(d.schoolCfg, d.student, d.daily);
      var src = res.dataUrl || (res.canvas && res.canvas.toDataURL("image/png"));
      openModal('<div class="epd-modal-body"><img class="epd-preview-img" alt="Digest preview for ' + esc(row.student_name) + '" src="' + src + '">' +
        '<p class="epd-muted">This is exactly what the parent will receive.</p></div>', row.student_name);
    } catch (e) { openModal('<div class="epd-modal-body"><p class="epd-err">Could not build the image: ' + esc(e.message || e) + '</p></div>', row.student_name); }
  }
  // Upload the card as a small JPEG to the public bucket and return a SHORT link on the school's own portal site:
  //   https://<portal>/d.html?c=<random code>     (the page d.html shows the image)
  function portalBase() {
    var u = String((S.cfg && S.cfg.portalUrl) || DEFAULTS.portalUrl).trim();
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    return u.replace(/[?#].*$/, "").replace(/[^\/]*\.html?$/i, "").replace(/\/*$/, "/");
  }
  function randomCode(n) {
    var chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = "", buf = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < n; i++) out += chars.charAt(buf[i] % chars.length);
    return out;
  }
  async function toJpeg(res) {
    var src = res.blob || (res.dataUrl ? await (await fetch(res.dataUrl)).blob() : null);
    if (!src && res.canvas) return await new Promise(function (ok) { res.canvas.toBlob(ok, "image/jpeg", 0.88); });
    if (!src) return null;
    var bmp = await createImageBitmap(src), cv = document.createElement("canvas");
    cv.width = bmp.width; cv.height = bmp.height;
    var cx = cv.getContext("2d"); cx.fillStyle = "#ffffff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0);
    return await new Promise(function (ok) { cv.toBlob(ok, "image/jpeg", 0.88); });
  }
  var purged = false;
  async function purgeOldCards() {   // delete this user's cards older than 7 days (once per page load)
    if (purged) return; purged = true;
    try {
      var bucket = sb().storage.from("digest-public"), l = await bucket.list("", { limit: 1000 });
      if (l.error || !l.data) return;
      var cutoff = Date.now() - 7 * 24 * 3600 * 1000;
      var old = l.data.filter(function (f) { return f.created_at && new Date(f.created_at).getTime() < cutoff; }).map(function (f) { return f.name; });
      if (old.length) await bucket.remove(old);
    } catch (_e) {}
  }
  async function cardLink(row, res) {
    try {
      var jpg = await toJpeg(res);
      if (!jpg) return "";
      var code = randomCode(12);
      var up = await sb().storage.from("digest-public").upload(code + ".jpg", jpg, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw up.error;
      purgeOldCards();
      return portalBase() + "d.html?c=" + code;
    } catch (_e) { return ""; }
  }
  function canShareFiles() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "a.png", { type: "image/png" })] })); }
    catch (_e) { return false; }
  }
  async function openWhatsApp(id) {
    var row = findRow(id), L = lib();
    if (!row || !L) { toast("The digest image builder is not loaded on this page.", "err"); return; }
    if (!gate().open) { toast(gate().text, "err"); return; }
    var tab = window.open("about:blank", "_blank");
    S.busy[id] = true; render();
    try {
      var pr = await prepareSend(row), note;
      if (pr.linked) note = "WhatsApp opened with the message and card link. Press Send, then come back and confirm.";
      else {
        var cp = await L.copyImageToClipboard(pr.res);
        if (!(cp && cp.ok)) L.downloadPng(pr.res);
        note = "Card upload failed, so the image was " + ((cp && cp.ok) ? "copied" : "downloaded") + ". Attach it in WhatsApp, press Send, then confirm here.";
      }
      if (tab) tab.location.href = pr.url; else window.location.href = pr.url;
      setOpened(id, sentTime(new Date().toISOString()));
      toast(note);
    } catch (e) {
      if (tab) tab.close();
      toast("Could not prepare the digest: " + (e.message || e), "err");
    }
    delete S.busy[id]; render();
  }
  // Phones: attach the real PNG through the share sheet, then pick the parent's chat.
  async function shareImage(id) {
    var row = findRow(id), L = lib();
    if (!row || !L) return;
    if (!gate().open) { toast(gate().text, "err"); return; }
    S.busy[id] = true; render();
    try {
      var d = buildDigest(row), res = await L.generate(d.schoolCfg, d.student, d.daily);
      var file = res.file || (res.blob ? new File([res.blob], res.filename || "digest.png", { type: "image/png" }) : null);
      var msg = formalMessage(d, row, "");
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: msg });
        setOpened(id, sentTime(new Date().toISOString()));
        toast("Choose WhatsApp, pick " + (row.parent_name || "the parent") + " (" + phoneDisplay(row.whatsapp_phone) + "), press Send, then confirm here.");
      } else toast("This browser cannot share images. Use Send on WhatsApp instead.", "err");
    } catch (e) { if (!e || e.name !== "AbortError") toast("Could not share: " + (e.message || e), "err"); }
    delete S.busy[id]; render();
  }
  function fixNumber(id) {
    var row = findRow(id); if (!row) return;
    openModal('<div class="epd-modal-body"><p class="epd-muted">The number on file for ' + esc(row.parent_name || "this parent") + ' is <strong>' + esc(row.raw_phone || "missing") + '</strong>, which is not a mobile number. Enter their WhatsApp number.</p>' +
      '<label class="epd-field" style="margin-top:12px"><span>WhatsApp number</span><input type="text" id="epdFixPhone" inputmode="tel" placeholder="0772 123 456" autocomplete="off"></label>' +
      '<p id="epdFixMsg" class="epd-err" role="status"></p>' +
      '<div class="epd-form-foot"><span></span><button type="button" class="epd-btn" data-act="fixsave" data-id="' + esc(row.student_id) + '">Save number</button></div></div>', row.student_name);
    setTimeout(function () { var i = $("epdFixPhone"); if (i) i.focus(); }, 50);
  }
  async function fixSave(studentId) {
    var inp = $("epdFixPhone"), msg = $("epdFixMsg");
    var r = await sb().rpc("set_student_whatsapp", { p_student_id: studentId, p_phone: inp ? inp.value : "" });
    if (r.error) { if (msg) msg.textContent = r.error.message; return; }
    var m = $("epdModal"); if (m) m.style.display = "none";
    toast("Number saved: " + phoneDisplay(r.data) + ". The digest is back in To send.");
    refresh(true);
  }
  async function confirmSent(id) {
    S.busy[id] = true; render();
    var r = await sb().rpc("mark_evening_digest_sent", { p_id: id });
    delete S.busy[id];
    if (r.error) { toast(r.error.message, "err"); render(); return; }
    setOpened(id, null); toast("Marked as sent."); await loadRows(); render();
  }


  /* ---------- send to all parents (guided, one tap per parent) ---------- */
  var B = null;
  function bulkEligible() { return S.rows.filter(function (r) { return rowBucket(r) === "send"; }); }
  function bulkStart() {
    var g = gate();
    if (!g.open) { toast(g.text, "err"); return; }
    if (!roleAllowed() || !S.cfg.enabled) { toast("Your role is not allowed to send digests, or the digest is switched off.", "err"); return; }
    var el = bulkEligible();
    if (!el.length) { toast("Nothing waiting to be sent.", "err"); return; }
    var pend = el.filter(function (r) { return r.status === "pending"; }).length, skip = S.rows.filter(function (r) { return rowBucket(r) === "skip"; }).length;
    openModal('<div class="epd-modal-body"><p><strong>' + el.length + ' parent' + (el.length === 1 ? "" : "s") + '</strong> will receive today’s formal digest and card link.</p>' +
      '<ul class="epd-bulk-sum">' + (pend ? '<li>' + pend + ' still waiting for approval will be approved now.</li>' : "") +
      (skip ? '<li>' + skip + ' skipped because they have no valid WhatsApp number.</li>' : "") + '</ul>' +
      '<p class="epd-muted">WhatsApp lets a browser open one chat at a time. You will tap once per parent, then press Send in WhatsApp. The next message is prepared while you send the current one.</p>' +
      '<div class="epd-form-foot"><button type="button" class="epd-btn ghost" data-act="close">Cancel</button><button type="button" class="epd-btn wa" data-act="bulkgo">Approve and start</button></div></div>', "Send to all parents");
  }
  async function bulkGo() {
    var pend = S.rows.filter(function (r) { return rowBucket(r) === "send" && r.status === "pending"; }).map(function (r) { return r.id; });
    if (pend.length) {
      var r = await sb().rpc("approve_evening_digests", { p_ids: pend });
      if (r.error) { toast(r.error.message, "err"); return; }
      await loadRows();
    }
    var list = S.rows.filter(function (x) { return rowBucket(x) === "send" && x.status === "approved"; }).map(function (x) { return x.id; });
    if (!list.length) { toast("Nothing is approved and ready.", "err"); return; }
    B = { list: list, i: 0, pending: -1, sent: 0, skipped: 0, ready: {}, err: {}, started: {} };
    bulkPrep(0); bulkPrep(1); bulkRender();
  }
  function bulkPrep(i) {
    if (!B || i >= B.list.length || B.started[i]) return;
    B.started[i] = true;
    var row = findRow(B.list[i]); if (!row) { B.err[i] = "Row missing"; return; }
    prepareSend(row).then(function (pr) { B.ready[i] = pr; }).catch(function (e) { B.err[i] = e.message || String(e); }).then(function () { bulkRender(); });
  }
  function bulkMarkSent(id) {
    sb().rpc("mark_evening_digest_sent", { p_id: id }).then(function (r) {
      if (r.error) toast("Could not mark sent: " + r.error.message, "err"); else setOpened(id, null);
    });
  }
  function bulkRender() {
    if (!B) return;
    var m = $("epdModal"); if (!m || m.style.display === "none") return;
    var n = B.list.length, done = B.sent, cur = B.i < n ? findRow(B.list[B.i]) : null, last = B.pending >= 0 ? findRow(B.list[B.pending]) : null, html;
    var pct = Math.round(((B.i + B.skipped * 0) / n) * 100);
    if (!cur && B.pending < 0) {
      html = '<div class="epd-modal-body"><p><strong>All done.</strong> ' + B.sent + ' sent' + (B.skipped ? ", " + B.skipped + " skipped" : "") + '.</p><div class="epd-form-foot"><span></span><button type="button" class="epd-btn" data-act="bulkend">Close</button></div></div>';
    } else {
      var ready = B.ready[B.i], err = B.err[B.i], label, dis = "";
      if (!cur) label = "Finish: mark the last one as sent";
      else if (err) { label = "Could not prepare this one"; dis = " disabled"; }
      else if (!ready) { label = "Preparing " + cur.student_name + "…"; dis = " disabled"; }
      else label = (B.pending >= 0 ? "Sent ✓ — open next: " : "Open WhatsApp: ") + cur.student_name;
      html = '<div class="epd-modal-body"><div class="epd-prog" aria-label="Progress"><i style="width:' + pct + '%"></i></div>' +
        '<p class="epd-muted">' + Math.min(B.i + 1, n) + ' of ' + n + ' · ' + done + ' confirmed sent</p>' +
        (last ? '<div class="epd-callout"><strong>' + esc(last.student_name) + '</strong> — chat opened. Press <b>Send</b> in WhatsApp, then return here.</div>' : "") +
        (cur ? '<div class="epd-next"><span class="epd-avatar">' + esc(initials(cur.student_name)) + '</span><div><strong>' + esc(cur.student_name) + '</strong><span>' + esc(cur.parent_name || "Parent / Guardian") + ' · ' + esc(phoneDisplay(cur.whatsapp_phone)) + '</span></div></div>' : "") +
        (err ? '<p class="epd-err">' + esc(err) + '</p>' : "") +
        '<div class="epd-form-foot"><button type="button" class="epd-btn ghost" data-act="bulkend">Stop</button><span class="epd-row-gap">' +
        (cur ? '<button type="button" class="epd-btn ghost" data-act="bulkskip">Skip this parent</button>' : "") +
        '<button type="button" class="epd-btn wa" data-act="bulkopen"' + dis + '>' + esc(label) + '</button></span></div></div>';
    }
    m.querySelector(".epd-modal-card").innerHTML = '<div class="epd-modal-head"><strong>Send to all parents</strong></div>' + html;
  }
  function bulkOpen() {
    if (!B) return;
    var cur = B.i < B.list.length ? B.list[B.i] : null, ready = cur ? B.ready[B.i] : null;
    if (cur && !ready) return;
    if (cur) {
      var w = window.open(ready.url, "_blank");   // opened inside the tap, so it is not blocked
      if (!w) window.location.href = ready.url;
    }
    if (B.pending >= 0) { B.sent++; bulkMarkSent(B.list[B.pending]); }
    if (cur) { B.pending = B.i; setOpened(cur, sentTime(new Date().toISOString())); B.i++; bulkPrep(B.i); bulkPrep(B.i + 1); }
    else B.pending = -1;
    bulkRender();
  }
  function bulkSkip() { if (!B || B.i >= B.list.length) return; B.skipped++; B.i++; bulkPrep(B.i + 1); bulkRender(); }
  async function bulkEnd() {
    var m = $("epdModal"); if (m) m.style.display = "none";
    B = null; await loadRows(); render();
  }
  /* ---------- modal ---------- */
  function openModal(html, title) {
    var m = $("epdModal");
    if (!m) {
      m = document.createElement("div"); m.id = "epdModal"; m.className = "epd-modal";
      m.addEventListener("click", function (e) { if (e.target === m || e.target.closest("[data-act='close']")) m.style.display = "none"; });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") m.style.display = "none"; });
      document.body.appendChild(m);
    }
    m.innerHTML = '<div class="epd-modal-card" role="dialog" aria-modal="true" aria-label="' + esc(title || "Preview") + '">' +
      '<div class="epd-modal-head"><strong>' + esc(title || "Preview") + '</strong><button type="button" class="epd-btn ghost" data-act="close">Close</button></div>' + html + '</div>';
    m.style.display = "flex";
  }

  /* ---------- rendering ---------- */
  function statusChip(r) {
    var op = opened()[r.id];
    if (r.status === "sent") return '<span class="epd-chip good">Sent ' + esc(sentTime(r.sent_at)) + '</span>';
    if (op) return '<span class="epd-chip warn">Opened in WhatsApp ' + esc(op) + '</span>';
    if (r.status === "approved") return '<span class="epd-chip info">Approved</span>';
    if (r.status === "pending") return '<span class="epd-chip">Waiting for approval</span>';
    if (r.status === "rejected") return '<span class="epd-chip muted">Held back</span>';
    return '<span class="epd-chip muted">' + esc(r.skip_reason || "Skipped") + '</span>';
  }
  function signals(r) {
    var p = r.payload_json || {}, att = (p.attendance && p.attendance.status) || r.attendance_status || "Not marked";
    var pts = Number(r.conduct_points || 0), bits = [];
    bits.push('<span class="' + (/present/i.test(att) ? "ok" : /absent/i.test(att) ? "bad" : "mute") + '">' + esc(att) + '</span>');
    bits.push('<span class="' + (pts < 0 ? "bad" : pts > 0 ? "ok" : "mute") + '">' + (pts > 0 ? "+" : "") + pts + ' conduct</span>');
    bits.push('<span class="mute">' + Number(r.homework_count || 0) + ' homework</span>');
    if ((S.cfg || DEFAULTS).includeFees) bits.push('<span class="' + (Number(r.fee_balance) > 0 ? "bad" : "ok") + '">' + (Number(r.fee_balance) > 0 ? ugx(r.fee_balance) + " due" : "Fees cleared") + '</span>');
    return bits.join("");
  }
  function rowActions(r) {
    var b = rowBucket(r), id = esc(r.id), busy = !!S.busy[id] || !!S.busy[r.id];
    if (b === "skip") return (r.status === "skipped" && !r.has_whatsapp) ? '<button type="button" class="epd-btn" data-act="fix" data-id="' + id + '">Fix number</button>' : "";
    var out = '<button type="button" class="epd-btn ghost" data-act="preview" data-id="' + id + '">Preview</button>';
    if (b === "sent") return out + '<button type="button" class="epd-btn ghost" data-act="open" data-id="' + id + '"' + (gate().open ? "" : " disabled") + '>Resend</button>';
    var g = gate(), canSend = g.open && roleAllowed() && S.cfg.enabled, why = !roleAllowed() ? "Your role is not allowed to send. Ask the school admin." : g.open ? "" : g.text;
    if (r.status === "pending") {
      out += '<button type="button" class="epd-btn" data-act="approve" data-id="' + id + '"' + (S.busy.approve ? " disabled" : "") + '>Approve</button>';
      out += '<button type="button" class="epd-btn ghost" data-act="hold" data-id="' + id + '">Hold back</button>';
      return out;
    }
    if (opened()[r.id]) {
      return out + '<button type="button" class="epd-btn wa" data-act="confirm" data-id="' + id + '"' + (busy ? " disabled" : "") + '>Confirm sent</button>' +
        '<button type="button" class="epd-btn ghost" data-act="open" data-id="' + id + '"' + (canSend ? "" : " disabled") + '>Open again</button>';
    }
    var ok = canSend && !busy ? "" : " disabled", tt = why ? ' title="' + esc(why) + '"' : "";
    if (canShareFiles()) {
      return out + '<button type="button" class="epd-btn wa" data-act="share" data-id="' + id + '"' + ok + tt + '>' + (busy ? "Preparing…" : "Send image") + '</button>' +
        '<button type="button" class="epd-btn ghost" data-act="open" data-id="' + id + '"' + ok + tt + '>Send as link</button>';
    }
    return out + '<button type="button" class="epd-btn wa" data-act="open" data-id="' + id + '"' + ok + tt + '>' + (busy ? "Preparing…" : "Send on WhatsApp") + '</button>';
  }
  function rowHtml(r) {
    var showPhone = r.has_whatsapp && r.whatsapp_phone;
    return '<li class="epd-row">' +
      '<div class="epd-who"><span class="epd-avatar" aria-hidden="true">' + esc(initials(r.student_name)) + '</span>' +
        '<div><div class="epd-student">' + esc(r.student_name) + ' <span class="epd-class">' + esc(r.class_name || "") + '</span></div>' +
        '<div class="epd-parent">' + esc(r.parent_name || "Parent / Guardian") + (showPhone ? ' · ' + esc(phoneDisplay(r.whatsapp_phone)) : (r.skip_reason ? ' · ' + esc(r.skip_reason) + (r.raw_phone ? ' (' + esc(r.raw_phone) + ')' : '') : "")) + '</div></div></div>' +
      '<div class="epd-signals">' + signals(r) + '</div>' +
      '<div class="epd-state">' + statusChip(r) + '</div>' +
      '<div class="epd-actions">' + rowActions(r) + '</div>' +
    '</li>';
  }
  function swRow(key, title, help, on, off) {
    return '<div class="epd-set"><div><strong>' + title + '</strong><span>' + help + '</span></div>' +
      '<button type="button" class="epd-switch" role="switch" aria-checked="' + (!!on) + '" aria-label="' + esc(title) + '" data-act="sw" data-key="' + key + '"' + (off ? " disabled" : "") + '><span></span></button></div>';
  }
  function controlsHtml() {
    var c = S.cfg, off = S.role === "teacher";
    var roles = ["school", "admin", "teacher"].map(function (r) {
      return swRow("role:" + r, "Allow " + r + " accounts to send", r === "school" ? "School administrators" : r === "admin" ? "Platform administrators" : "Class teachers", c.allowedRoles.indexOf(r) !== -1, off);
    }).join("");
    return '<section class="epd-card"><div class="epd-card-head"><div><h3>Digest controls</h3><p class="epd-muted">' +
      (off ? "Only the school admin can change these." : (S.dbSettings ? "Changes save instantly to your school account." : "Changes save on this device until the school account is set up.")) + '</p></div></div>' +
      swRow("enabled", "Evening digest", "Master switch for WhatsApp digests.", c.enabled, off) +
      swRow("requireApproval", "Require approval before sending", "Each digest must be approved first.", c.requireApproval, off) +
      swRow("whatsappOnly", "Skip parents without WhatsApp", "Invalid or landline numbers go to Skipped.", c.whatsappOnly, off) +
      swRow("includeFees", "Show fee balance", "Adds the outstanding fees line.", c.includeFees, off) +
      swRow("includeSickbay", "Show sickbay status", "Adds the sickbay line to the card.", c.includeSickbay, off) +
      swRow("allowEarlySend", "Allow sending before the send time", "For testing only. Turn off for normal use.", c.allowEarlySend, off) +
      '<div class="epd-sub">Who can press Send</div>' + roles + '</section>';
  }
  function deliveryHtml() {
    var c = S.cfg, dis = S.role === "teacher" ? " disabled" : "";
    return '<section class="epd-card"><div class="epd-card-head"><div><h3>Delivery</h3><p class="epd-muted">When and what parents see.</p></div></div><div class="epd-form">' +
      '<label class="epd-field"><span>Send time (Kampala)</span><input type="time" id="epdc-time" value="' + esc(c.sendTime) + '"' + dis + '></label>' +
      '<label class="epd-field"><span>Parent portal address</span><input type="text" id="epdc-portal" value="' + esc(c.portalUrl) + '"' + dis + '></label>' +
      '<label class="epd-field wide"><span>School notice on the card</span><input type="text" id="epdc-notice" value="' + esc(c.defaultNotice) + '"' + dis + '></label></div></section>';
  }
  function designHtml() {
    var c = S.cfg, dis = S.role === "teacher" ? " disabled" : "";
    var tpls = Object.keys(TEMPLATES).map(function (id) {
      var t = TEMPLATES[id];
      return '<button type="button" class="epd-tpl' + (c.templateId === id ? " on" : "") + '" data-act="tpl" data-id="' + id + '"' + dis + ' aria-pressed="' + (c.templateId === id) + '">' +
        '<span class="epd-swatch" style="background:' + t.primaryColor + ';box-shadow:inset 0 -10px 0 ' + t.accentColor + '"></span><span><strong>' + esc(t.name) + '</strong><small>' + esc(t.note) + '</small></span></button>';
    }).join("");
    return '<section class="epd-card"><div class="epd-card-head"><div><h3>Card design</h3><p class="epd-muted">Colours of the image card.</p></div></div><div class="epd-tpls">' + tpls + '</div></section>';
  }
  function previewHtml() {
    var row = visibleRows()[0] || S.rows.filter(function (r) { return r.has_whatsapp; })[0];
    if (!row) return "";
    var msg; try { msg = formalMessage(buildDigest(row), row, "https://…/digest-card.png"); } catch (_e) { return ""; }
    return '<section class="epd-card"><div class="epd-card-head"><div><h3>Message preview</h3><p class="epd-muted">Example for ' + esc(row.student_name) + '.</p></div></div><div class="epd-bubble">' + waHtml(msg) + '</div></section>';
  }
  function kpi(label, value, sub, tone, icon) {
    return '<div class="epd-kpi"><span class="epd-kpi-ic ' + tone + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg></span><div><div class="epd-kpi-l">' + label + '</div><div class="epd-kpi-v">' + value + '</div><div class="epd-kpi-s">' + sub + '</div></div></div>';
  }
  function tabBtn(id, label, n) { return '<button type="button" class="epd-tab' + (S.tab === id ? " on" : "") + '" data-act="tab" data-id="' + id + '" aria-current="' + (S.tab === id) + '">' + label + ' <b>' + n + '</b></button>'; }

  function pageHtml() {
    if (!S.cfg) return '<p class="epd-muted">Loading…</p>';
    var c = counts(), g = gate(), t = tpl(), sc = schoolInfo();
    var classes = Array.from(new Set(S.rows.map(function (r) { return r.class_name; }).filter(Boolean))).sort();
    var rows = visibleRows();
    var canBulk = liveSchool() && c.send > 0 && g.open && roleAllowed() && S.cfg.enabled;
    var bulkWhy = !g.open ? g.text : !roleAllowed() ? "Your role cannot send digests." : !S.cfg.enabled ? "The digest is switched off." : c.send ? "" : "Nothing waiting to be sent.";
    var schoolPick = "";
    if (S.role === "admin") {
      schoolPick = '<label class="epd-field inline light"><span>School</span><select id="epdSchoolSel">' + S.schools.map(function (s) {
        return '<option value="' + esc(s.id) + '"' + (s.id === S.sid ? " selected" : "") + '>' + esc(s.name) + '</option>'; }).join("") + '</select></label>';
    }
    var banner = S.notice ? '<div class="epd-banner ' + S.notice.kind + '" role="status">' + esc(S.notice.text) + '</div>' : "";
    var body;
    if (!liveSchool()) {
      body = '<div class="epd-empty"><strong>Sign in with a real school account to see live digests.</strong><p>This page reads today’s attendance, conduct, homework and fees from Supabase. ' + (S.role === "admin" ? "Pick a school above." : "You are currently in preview mode.") + '</p></div>';
    } else if (S.loading && !S.loaded) {
      body = '<div class="epd-empty"><strong>Building today’s queue…</strong></div>';
    } else if (!rows.length) {
      var msg = S.tab === "send" ? (S.rows.length ? "Nothing left to send here. Check the Sent and Skipped tabs." : "No digests yet today. Press Refresh queue to build them from today’s records.")
        : S.tab === "sent" ? "Nothing has been sent yet today." : "No parents were skipped.";
      body = '<div class="epd-empty"><strong>' + esc(msg) + '</strong></div>';
    } else body = '<ul class="epd-list">' + rows.map(rowHtml).join("") + '</ul>';

    var ic = {
      users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      skip: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>'
    };
    return '' +
      '<div class="epd-hero" style="--epd-b:' + t.accentColor + '"><div class="epd-hero-main"><span class="epd-hero-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span>' +
        '<div><h1>WhatsApp Evening Digest</h1><p>' + esc(sc.name || "Your school") + ' · a formal daily summary to every parent: attendance, conduct, homework and fees.</p>' +
        '<span class="epd-pill ' + (g.open ? "open" : "locked") + '"><i></i>' + (g.open ? "Open for sending" : "Locked until " + clock12(S.cfg.sendTime)) + '</span></div></div>' +
        '<div class="epd-hero-actions">' + schoolPick +
          '<button type="button" class="epd-btn light" data-act="refresh"' + (S.loading ? " disabled" : "") + '>' + (S.loading ? "Working…" : "↻ Refresh queue") + '</button>' +
          '<button type="button" class="epd-btn wa big" data-act="bulk"' + (canBulk ? "" : " disabled") + (bulkWhy ? ' title="' + esc(bulkWhy) + '"' : "") + '>Send to all parents (' + c.send + ')</button></div></div>' +
      '<div class="epd-kpis">' +
        kpi("Students today", S.rows.length, "checked this morning", "blue", ic.users) +
        kpi("Ready to send", c.send, c.pending ? c.pending + " awaiting approval" : "all approved", "amber", ic.send) +
        kpi("Sent", c.sent, "confirmed today", "green", ic.check) +
        kpi("Skipped", c.skip, "no valid WhatsApp", "slate", ic.skip) + '</div>' +
      '<div class="epd-gate ' + (g.open ? "open" : "locked") + '"><span class="epd-gate-dot" aria-hidden="true"></span><span>' + esc(g.text) + (roleAllowed() ? "" : " Your role cannot send; you can still review.") + '</span></div>' +
      banner +
      '<div class="epd-grid"><section class="epd-card epd-main"><div class="epd-card-head"><div><h3>Today’s digests</h3><p class="epd-muted">' + esc(longDate(kampalaParts().date)) + '</p></div></div>' +
        '<nav class="epd-tabs" aria-label="Digest groups">' + tabBtn("send", "To send", c.send) + tabBtn("sent", "Sent", c.sent) + tabBtn("skip", "Skipped", c.skip) + '</nav>' +
        '<div class="epd-tools"><input type="search" id="epdSearch" class="epd-search" placeholder="Search student or parent" value="' + esc(S.q) + '" aria-label="Search">' +
          '<select id="epdClass" aria-label="Class"><option value="all">All classes</option>' + classes.map(function (k) { return '<option' + (S.cls === k ? " selected" : "") + '>' + esc(k) + '</option>'; }).join("") + '</select>' +
          (S.tab === "send" && c.pending ? '<button type="button" class="epd-btn" data-act="approveall"' + (S.busy.approve ? " disabled" : "") + '>Approve all ' + c.pending + '</button>' : "") + '</div>' +
        body + '</section>' +
      '<aside class="epd-side">' + controlsHtml() + deliveryHtml() + designHtml() + previewHtml() + '</aside></div>';
  }

  function render() {
    var root = $("epdPageRoot");
    if (root) {
      var keep = document.activeElement && document.activeElement.id, selStart = null;
      if (keep === "epdSearch") selStart = document.activeElement.selectionStart;
      root.style.setProperty("--epd-a", tpl().primaryColor); root.style.setProperty("--epd-b", tpl().accentColor);
      root.innerHTML = pageHtml();
      if (keep === "epdSearch") { var s = $("epdSearch"); if (s) { s.focus(); try { s.setSelectionRange(selStart, selStart); } catch (_e) {} } }
    }
    renderSummaryCards();
  }
  function renderSummaryCards() {
    ["agAp", "settings"].forEach(function (host) {
      var h = $(host); if (!h) return;
      var slot = $("epdSlot-" + host);
      if (!slot) { slot = document.createElement("div"); slot.id = "epdSlot-" + host; slot.className = "epd-slot"; (host === "agAp" ? h.prepend(slot) : h.appendChild(slot)); }
      var c = counts(), line = S.loaded ? c.send + " to send · " + c.sent + " sent today" : "Open the page to build today’s queue";
      slot.innerHTML = '<div class="epd-mini"><div><strong>WhatsApp digest</strong><span>' + esc(line) + '</span></div><button type="button" class="epd-btn" data-act="gopage">Open</button></div>';
    });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var el = e.target.closest("[data-act]"); if (!el) return;
    var act = el.getAttribute("data-act"), id = el.getAttribute("data-id");
    if (act === "gopage") { showDigestPage(); return; }
    if (act === "fixsave") { fixSave(id); return; }
    if (act === "bulkgo") { bulkGo(); return; }
    if (act === "bulkopen") { bulkOpen(); return; }
    if (act === "bulkskip") { bulkSkip(); return; }
    if (act === "bulkend") { bulkEnd(); return; }
    if (!el.closest("#epdPageRoot")) return;
    if (act === "tab") { S.tab = id; render(); }
    else if (act === "refresh") { S.notice = null; refresh(true); }
        else if (act === "approve") approve([id]);
    else if (act === "approveall") approve(S.rows.filter(function (r) { return r.status === "pending" && r.has_whatsapp; }).map(function (r) { return r.id; }));
    else if (act === "hold") hold(id);
    else if (act === "preview") preview(id);
    else if (act === "open") openWhatsApp(id);
    else if (act === "share") shareImage(id);
    else if (act === "fix") fixNumber(id);
    else if (act === "confirm") confirmSent(id);
    else if (act === "tpl") { S.cfg = Object.assign({}, S.cfg, { templateId: id }); render(); autosave(); }
    else if (act === "bulk") bulkStart();
    else if (act === "sw") {
      var key = el.getAttribute("data-key"), next = Object.assign({}, S.cfg);
      if (key.indexOf("role:") === 0) {
        var rl = key.slice(5), arr = next.allowedRoles.slice(), ix = arr.indexOf(rl);
        if (ix === -1) arr.push(rl); else if (arr.length > 1) arr.splice(ix, 1); else { toast("At least one role must be allowed to send.", "err"); return; }
        next.allowedRoles = arr;
      } else next[key] = !next[key];
      S.cfg = next; render(); autosave();
    }
  }
  function onChange(e) {
    var t = e.target;
    if (t.id === "epdClass") { S.cls = t.value; render(); }
    else if (t.id === "epdc-time" || t.id === "epdc-portal" || t.id === "epdc-notice") {
      var nx = Object.assign({}, S.cfg);
      if (t.id === "epdc-time") nx.sendTime = t.value || "18:00";
      else if (t.id === "epdc-portal") nx.portalUrl = t.value.trim() || DEFAULTS.portalUrl;
      else nx.defaultNotice = t.value.trim() || DEFAULTS.defaultNotice;
      S.cfg = nx; render(); autosave();
    }
    else if (t.id === "epdSchoolSel") {
      S.sid = t.value; try { sessionStorage.setItem(ADMIN_SCHOOL_KEY, S.sid); } catch (_e) {}
      S.rows = []; S.loaded = false; S.cls = "all"; refresh(true);
    }
  }
  async function autosave() {
    if (S.role === "teacher") return;
    var r = await saveSettings(S.cfg);
    if (!r.ok) toast("Could not save: " + r.message, "err");
    else toast(r.local ? "Saved on this device." : "Setting saved. Refresh the queue to apply it to today’s digests.");
  }
  function onInput(e) { if (e.target.id === "epdSearch") { S.q = e.target.value; render(); } }
  /* ---------- mounting ---------- */
  function injectStyles() {
    if ($("epdStyles")) return;
    var css = [
      "#epdPageRoot{display:grid;gap:16px;max-width:1550px;width:100%;min-width:0;--epd-line:var(--line,#d8e2ef);--epd-surface:var(--surface,#fff);--epd-text:var(--text,#0f172a);--epd-muted:var(--muted,#475569);--epd-radius:var(--radius,16px)}",
      "#epdPageRoot *{box-sizing:border-box}",
      ".epd-muted{color:var(--epd-muted);font-size:13px;margin:2px 0 0;line-height:1.45}",
      /* hero banner (same look as the other menus) */
      ".epd-hero{background:linear-gradient(135deg,var(--navy,#061a38),var(--navy2,#0b3d82));color:#fff;border-radius:var(--epd-radius);padding:24px;box-shadow:0 12px 28px rgba(6,26,56,.18);display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;border-bottom:4px solid var(--epd-b,#d4a329);position:relative;overflow:hidden}",
      ".epd-hero:after{content:'';position:absolute;right:-60px;top:-80px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.12),transparent 70%);pointer-events:none}",
      ".epd-hero-main{display:flex;gap:16px;align-items:center;min-width:0;position:relative;z-index:1}",
      ".epd-hero-ic{flex:none;width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25)}",
      ".epd-hero-ic svg{width:26px;height:26px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
      ".epd-hero h1{margin:0 0 6px;font-size:clamp(20px,2.4vw,25px);font-weight:800;color:#fff;line-height:1.2}",
      ".epd-hero p{margin:0 0 10px;color:#dbeafe;font-size:13.5px;max-width:720px;line-height:1.55}",
      ".epd-pill{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28)}",
      ".epd-pill i{width:8px;height:8px;border-radius:50%;background:#f59e0b}.epd-pill.open i{background:#34d399}",
      ".epd-hero-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;position:relative;z-index:1}",
      /* buttons */
      ".epd-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:0 15px;border-radius:10px;border:1px solid var(--accent,#0b3d82);background:var(--accent,#0b3d82);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;transition:filter .15s,transform .15s}",
      ".epd-btn:hover:not(:disabled){filter:brightness(1.1);transform:translateY(-1px)}",
      ".epd-btn.ghost{background:transparent;color:var(--epd-text);border-color:var(--epd-line)}",
      ".epd-btn.ghost:hover:not(:disabled){border-color:var(--accent,#0b3d82);background:var(--accent-soft,#edf4fd);color:var(--accent,#0b3d82);filter:none}",
      ".epd-btn.light{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.32);color:#fff}",
      ".epd-btn.wa{background:linear-gradient(135deg,#0f9f6e,#0b7a54);border-color:#0b7a54;color:#fff}",
      ".epd-btn.big{min-height:44px;padding:0 20px;font-size:14px;box-shadow:0 6px 16px rgba(11,122,84,.35)}",
      ".epd-btn:disabled{opacity:.5;cursor:not-allowed;transform:none}",
      ".epd-btn:focus-visible,.epd-tab:focus-visible,.epd-tpl:focus-visible,.epd-switch:focus-visible,#epdPageRoot input:focus-visible,#epdPageRoot select:focus-visible{outline:2px solid var(--blue,#1769d2);outline-offset:2px}",
      /* stat tiles */
      ".epd-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}",
      ".epd-kpi{display:flex;gap:14px;align-items:center;padding:16px 18px;border:1px solid var(--epd-line);border-radius:var(--epd-radius);background:var(--epd-surface);box-shadow:0 2px 8px rgba(6,26,56,.04)}",
      ".epd-kpi-ic{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;border:1px solid transparent}",
      ".epd-kpi-ic svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
      ".epd-kpi-ic.blue{background:rgba(23,105,210,.12);color:#1769d2;border-color:rgba(23,105,210,.2)}",
      ".epd-kpi-ic.amber{background:rgba(217,119,6,.12);color:#b45309;border-color:rgba(217,119,6,.2)}",
      ".epd-kpi-ic.green{background:rgba(15,159,110,.12);color:#0f9f6e;border-color:rgba(15,159,110,.22)}",
      ".epd-kpi-ic.slate{background:rgba(100,116,139,.14);color:#475569;border-color:rgba(100,116,139,.22)}",
      ".epd-kpi-l{font-size:12.5px;color:var(--epd-muted);font-weight:650}",
      ".epd-kpi-v{font-size:clamp(22px,2.2vw,28px);font-weight:800;color:var(--epd-text);line-height:1.1;font-variant-numeric:tabular-nums}",
      ".epd-kpi-s{font-size:12px;color:var(--epd-muted)}",
      /* status strip + banners */
      ".epd-gate{display:flex;align-items:center;gap:10px;padding:11px 16px;border-radius:12px;border:1px solid var(--epd-line);background:var(--epd-surface);font-size:13px;color:var(--epd-text)}",
      ".epd-gate-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#d97706}.epd-gate.open .epd-gate-dot{background:#0f9f6e}",
      ".epd-banner{padding:11px 15px;border-radius:12px;font-size:13px;border:1px solid var(--epd-line);background:var(--epd-surface);color:var(--epd-text)}",
      ".epd-banner.err{border-color:rgba(214,69,69,.4);background:rgba(214,69,69,.08)}",
      ".epd-banner.ok{border-color:rgba(15,159,110,.4);background:rgba(15,159,110,.08)}",
      /* layout + cards */
      ".epd-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr);gap:18px;align-items:start}",
      ".epd-side{display:grid;gap:16px;min-width:0}",
      ".epd-card{background:var(--epd-surface);border:1px solid var(--epd-line);border-radius:var(--epd-radius);padding:20px;box-shadow:0 2px 10px rgba(6,26,56,.05);min-width:0}",
      ".epd-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}",
      ".epd-card h3{margin:0;font-size:16px;font-weight:800;color:var(--epd-text)}",
      /* tabs + tools + list */
      ".epd-tabs{display:flex;gap:4px;border-bottom:1px solid var(--epd-line);margin-bottom:12px}",
      ".epd-tab{background:none;border:0;border-bottom:3px solid transparent;padding:9px 14px;font:inherit;font-size:13.5px;font-weight:700;color:var(--epd-muted);cursor:pointer;margin-bottom:-1px}",
      ".epd-tab b{margin-left:5px;padding:1px 7px;border-radius:999px;background:rgba(148,163,184,.18);font-size:11.5px;font-variant-numeric:tabular-nums}",
      ".epd-tab.on{color:var(--accent,#0b3d82);border-bottom-color:var(--accent,#0b3d82)}.epd-tab.on b{background:var(--accent-soft,#edf4fd);color:var(--accent,#0b3d82)}",
      ".epd-tools{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.epd-search{flex:1;min-width:180px}",
      "#epdPageRoot input[type=text],#epdPageRoot input[type=time],#epdPageRoot input[type=search],#epdPageRoot select{min-height:38px;padding:0 12px;border-radius:10px;border:1px solid var(--input-border,#cbd5e1);background:var(--input-bg,#fff);color:var(--epd-text);font:inherit;font-size:13px;width:100%;box-shadow:var(--input-shadow,none)}",
      ".epd-tools select{width:auto;min-width:150px}",
      ".epd-list{list-style:none;margin:0;padding:0;border:1px solid var(--epd-line);border-radius:12px;overflow:hidden}",
      ".epd-row{display:grid;grid-template-columns:minmax(210px,1.2fr) minmax(190px,1.1fr) minmax(130px,.6fr) auto;gap:10px 16px;align-items:center;padding:13px 16px;border-top:1px solid var(--epd-line);background:var(--epd-surface)}",
      ".epd-row:first-child{border-top:0}.epd-row:hover{background:var(--surface-2,#f8fafd)}",
      ".epd-who{display:flex;gap:11px;align-items:center;min-width:0}",
      ".epd-avatar{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--navy,#061a38),var(--navy2,#0b3d82));color:#fff;font-size:13px;font-weight:800}",
      ".epd-student{font-size:14px;font-weight:700;color:var(--epd-text)}",
      ".epd-class{margin-left:6px;padding:1px 8px;border-radius:6px;background:var(--accent-soft,#edf4fd);font-size:11.5px;font-weight:700;color:var(--accent,#0b3d82)}",
      ".epd-parent{font-size:12.5px;color:var(--epd-muted);margin-top:1px}",
      ".epd-signals{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px}",
      ".epd-signals .ok{color:#0b7a53}.epd-signals .bad{color:#b4351f}.epd-signals .mute{color:var(--epd-muted)}",
      ".epd-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:rgba(148,163,184,.16);color:var(--epd-muted)}",
      ".epd-chip.good{background:rgba(15,159,110,.14);color:#0f9f6e}.epd-chip.info{background:rgba(23,105,210,.13);color:#1769d2}.epd-chip.warn{background:rgba(196,122,0,.15);color:#b45309}",
      ".epd-actions{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}",
      ".epd-actions .epd-btn{min-height:34px;padding:0 12px;font-size:12px}",
      ".epd-empty{padding:34px 20px;text-align:center;border:1px dashed var(--epd-line);border-radius:12px;color:var(--epd-text)}",
      ".epd-empty p{margin:6px auto 0;max-width:460px;font-size:13px;color:var(--epd-muted)}",
      /* settings: toggle switches */
      ".epd-set{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--epd-line)}",
      ".epd-set:first-of-type{border-top:0}",
      ".epd-set div{display:grid;gap:2px;min-width:0}.epd-set strong{font-size:13.5px;color:var(--epd-text)}.epd-set span{font-size:12px;color:var(--epd-muted);line-height:1.4}",
      ".epd-switch{position:relative;flex:none;width:42px;height:23px;border-radius:999px;border:0;background:rgba(148,163,184,.38);padding:0;cursor:pointer;transition:background .15s}",
      ".epd-switch[aria-checked=true]{background:var(--accent,#0b3d82)}",
      ".epd-switch span{position:absolute;top:3px;left:3px;width:17px;height:17px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.3)}",
      ".epd-switch[aria-checked=true] span{transform:translateX(19px)}",
      ".epd-switch:disabled{opacity:.5;cursor:not-allowed}",
      ".epd-sub{margin:14px 0 2px;font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--epd-muted)}",
      ".epd-form{display:grid;gap:12px}.epd-field{display:grid;gap:5px;font-size:12.5px;font-weight:700;color:var(--epd-text)}",
      ".epd-tpls{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}",
      ".epd-tpl{display:flex;gap:10px;align-items:center;text-align:left;padding:10px;border-radius:12px;border:1px solid var(--epd-line);background:var(--epd-surface);color:var(--epd-text);cursor:pointer;font:inherit}",
      ".epd-tpl.on{border-color:var(--accent,#0b3d82);box-shadow:0 0 0 2px rgba(23,105,210,.22)}.epd-tpl:disabled{cursor:default}",
      ".epd-tpl strong{display:block;font-size:12.5px}.epd-tpl small{color:var(--epd-muted);font-size:11.5px}",
      ".epd-swatch{flex:none;width:34px;height:46px;border-radius:6px}",
      ".epd-bubble{background:#d9fdd3;color:#111b21;border-radius:4px 14px 14px 14px;padding:12px 14px;font-size:13px;line-height:1.5;max-height:420px;overflow:auto;word-break:break-word;border:1px solid rgba(0,0,0,.06)}",
      ".epd-mini{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 18px;border:1px solid var(--epd-line);border-radius:var(--epd-radius,16px);background:linear-gradient(135deg,var(--navy,#061a38),var(--navy2,#0b3d82));color:#fff;margin-bottom:14px}",
      ".epd-mini div{display:grid}.epd-mini strong{font-size:14px;color:#fff}.epd-mini span{font-size:12.5px;color:#dbeafe}",
      ".epd-mini .epd-btn{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.35)}",
      /* modal + bulk */
      ".epd-modal{position:fixed;inset:0;z-index:9998;background:rgba(6,16,32,.62);display:none;align-items:center;justify-content:center;padding:16px}",
      ".epd-modal-card{width:min(540px,100%);max-height:94vh;overflow:auto;background:var(--epd-surface,#fff);color:var(--epd-text,#0f172a);border-radius:16px;padding:18px 20px;box-shadow:0 24px 60px rgba(0,0,0,.35)}",
      ".epd-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;font-size:16px}",
      ".epd-preview-img{display:block;width:100%;height:auto;border-radius:10px;border:1px solid var(--epd-line,#d8e2ef)}",
      ".epd-bulk-sum{margin:8px 0;padding-left:18px;font-size:13px;line-height:1.6}",
      ".epd-prog{height:8px;border-radius:999px;background:rgba(148,163,184,.25);overflow:hidden}.epd-prog i{display:block;height:100%;background:linear-gradient(90deg,#0f9f6e,#34d399);transition:width .25s}",
      ".epd-callout{margin:10px 0;padding:10px 12px;border-radius:10px;background:rgba(196,122,0,.12);font-size:13px}",
      ".epd-next{display:flex;gap:12px;align-items:center;margin:12px 0;padding:12px;border:1px solid var(--epd-line,#d8e2ef);border-radius:12px}.epd-next div{display:grid}.epd-next span:last-child{font-size:12.5px;color:var(--epd-muted,#475569)}",
      ".epd-form-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:16px;flex-wrap:wrap}.epd-row-gap{display:flex;gap:8px;flex-wrap:wrap}",
      ".epd-err{color:#b4351f;font-size:13px}",
      ".epd-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;max-width:min(560px,92vw);padding:12px 16px;border-radius:11px;background:#0f172a;color:#fff;font-size:13px;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}.epd-toast.err{background:#8f2a1a}",
      ".epd-nav-active{background:rgba(23,105,210,.12)!important;color:var(--blue,#1769d2)!important;font-weight:700!important}",
      "@media(max-width:1100px){.epd-grid{grid-template-columns:minmax(0,1fr)}}",
      "@media(max-width:900px){.epd-row{grid-template-columns:1fr auto;grid-template-areas:'who state' 'sig sig' 'act act'}.epd-who{grid-area:who}.epd-state{grid-area:state;text-align:right}.epd-signals{grid-area:sig}.epd-actions{grid-area:act;justify-content:flex-start}.epd-hero{padding:16px 15px}.epd-hero-actions{width:100%}.epd-hero-actions .epd-btn{flex:1 1 auto}}"
    ].join("\n");
    var st = document.createElement("style"); st.id = "epdStyles"; st.textContent = css; document.head.appendChild(st);
  }
  function mountPage() {
    if ($("evening-digest")) return;
    var main = document.querySelector("main.main") || document.querySelector("main") || document.body;
    var sec = document.createElement("section");
    sec.id = "evening-digest"; sec.className = "page";
    sec.innerHTML = '<div id="epdPageRoot"></div>';
    main.appendChild(sec);
  }
  var firstOpen = true;
  function showDigestPage() {
    mountPage();
    if (typeof window.showPage === "function") { try { window.showPage("evening-digest"); } catch (_e) {} }
    Array.prototype.slice.call(document.querySelectorAll(".page")).forEach(function (p) { p.classList.remove("active"); });
    var pg = $("evening-digest"); if (pg) pg.classList.add("active");
    Array.prototype.slice.call(document.querySelectorAll("nav button[data-page]")).forEach(function (b) { b.classList.remove("active", "epd-nav-active"); });
    var btn = $("epdSidebarMenuBtn"); if (btn) btn.classList.add("active", "epd-nav-active");
    var titleEl = $("pageTitle") || $("title"); if (titleEl) titleEl.textContent = "WhatsApp Digest";
    if (firstOpen) { firstOpen = false; refresh(true); } else { render(); }
  }
  function mountSidebar() {
    if ($("epdSidebarMenuBtn")) return;
    var smsBtn = document.querySelector('button[data-page="sms-broadcast"]');
    var anchor = smsBtn || document.querySelector('button[data-page="settings"]') || document.querySelector('button[data-page="appearance"]') ||
      document.querySelector('button[data-page="reports"]') || document.querySelector('button[data-page="homework"]');
    if (!anchor || !anchor.parentElement) return;
    var btn = document.createElement("button");
    btn.id = "epdSidebarMenuBtn"; btn.type = "button"; btn.setAttribute("data-page", "evening-digest");
    btn.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span>WhatsApp Digest';
    btn.onclick = showDigestPage;
    Array.prototype.slice.call(anchor.parentElement.querySelectorAll("button[data-page]")).forEach(function (other) {
      other.addEventListener("click", function () {
        btn.classList.remove("active", "epd-nav-active");
        var pg = $("evening-digest"); if (pg) pg.classList.remove("active");
      });
    });
    if (smsBtn) smsBtn.parentElement.insertBefore(btn, smsBtn.nextSibling); else anchor.parentElement.insertBefore(btn, anchor);
  }
  function tick() {
    if (!S.cfg || !$("epdPageRoot") || !($("evening-digest") || {}).classList || !$("evening-digest").classList.contains("active")) return;
    var o = gate().open;
    if (S.lastOpenState !== o) { S.lastOpenState = o; render(); }
    else { var el = document.querySelector(".epd-gate span"); if (el) el.textContent = gate().text + (roleAllowed() ? "" : " Your role cannot send; you can still review."); }
  }
  function init() {
    S.role = role();
    injectStyles(); mountPage(); mountSidebar(); renderSummaryCards();
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    setInterval(tick, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
