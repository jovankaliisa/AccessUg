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
  // Upload the PNG card to private storage and return a 7-day link (WhatsApp links cannot carry an image).
  async function cardLink(row, res) {
    try {
      var blob = res.blob;
      if (!blob && res.dataUrl) blob = await (await fetch(res.dataUrl)).blob();
      if (!blob) return "";
      var path = S.sid + "/" + row.digest_date + "/" + row.student_id + ".png";
      var up = await sb().storage.from("digest-cards").upload(path, blob, { contentType: "image/png", upsert: true });
      if (up.error) throw up.error;
      var sg = await sb().storage.from("digest-cards").createSignedUrl(path, 60 * 60 * 24 * 7);
      if (sg.error) throw sg.error;
      return sg.data.signedUrl;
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
    // Open the tab immediately (inside the click) so the browser does not block it later.
    var tab = window.open("about:blank", "_blank");
    S.busy[id] = true; render();
    try {
      var d = buildDigest(row), res = await L.generate(d.schoolCfg, d.student, d.daily);
      var link = await cardLink(row, res), msg = L.buildWhatsAppMessage(d.schoolCfg, d.student, d.daily), note;
      if (link) {
        msg += "\n\nToday’s digest card (tap to view):\n" + link;
        note = "WhatsApp opened with the card link. Press Send, then come back and confirm.";
      } else {
        var cp = await L.copyImageToClipboard(res);
        if (!(cp && cp.ok)) L.downloadPng(res);
        note = "Card upload failed, so the image was " + ((cp && cp.ok) ? "copied" : "downloaded") + ". Attach it in WhatsApp, press Send, then confirm here.";
      }
      var url = L.buildWhatsAppUrl(row.whatsapp_phone, msg);
      if (tab) tab.location.href = url; else window.location.href = url;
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
      var msg = L.buildWhatsAppMessage(d.schoolCfg, d.student, d.daily);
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
  function settingsHtml() {
    var c = S.cfg, canEdit = S.role !== "teacher";
    var dis = canEdit ? "" : " disabled";
    var tpls = Object.keys(TEMPLATES).map(function (id) {
      var t = TEMPLATES[id];
      return '<button type="button" class="epd-tpl' + (c.templateId === id ? " on" : "") + '" data-act="tpl" data-id="' + id + '"' + dis + ' aria-pressed="' + (c.templateId === id) + '">' +
        '<span class="epd-swatch" style="background:' + t.primaryColor + ';box-shadow:inset 0 -10px 0 ' + t.accentColor + '"></span>' +
        '<span><strong>' + esc(t.name) + '</strong><small>' + esc(t.note) + '</small></span></button>';
    }).join("");
    function chk(id, label, on) { return '<label class="epd-check"><input type="checkbox" id="epdc-' + id + '"' + (on ? " checked" : "") + dis + '><span>' + label + '</span></label>'; }
    var roles = ["school", "admin", "teacher"].map(function (r) {
      return '<label class="epd-check"><input type="checkbox" class="epd-role" value="' + r + '"' + (c.allowedRoles.indexOf(r) !== -1 ? " checked" : "") + dis + '><span>' + r.charAt(0).toUpperCase() + r.slice(1) + '</span></label>';
    }).join("");
    return '<section class="epd-panel" id="epdSettings"><div class="epd-panel-head"><div><h3>Digest settings</h3><p class="epd-muted">' +
      (canEdit ? (S.dbSettings ? "Saved to your school account." : "Not saved to the database yet.") : "Only the school admin can change these.") + '</p></div></div>' +
      '<div class="epd-form">' +
        '<label class="epd-field"><span>Send time (Kampala)</span><input type="time" id="epdc-time" value="' + esc(c.sendTime) + '"' + dis + '></label>' +
        '<label class="epd-field"><span>Parent portal address</span><input type="text" id="epdc-portal" placeholder="portal.yourschool.ug" value="' + esc(c.portalUrl) + '"' + dis + '></label>' +
        '<label class="epd-field wide"><span>School notice shown on every digest</span><input type="text" id="epdc-notice" value="' + esc(c.defaultNotice) + '"' + dis + '></label>' +
      '</div>' +
      '<div class="epd-sub">Card design</div><div class="epd-tpls">' + tpls + '</div>' +
      '<div class="epd-sub">Rules</div><div class="epd-checks">' +
        chk("enabled", "Digest switched on", c.enabled) + chk("approval", "Approve each digest before it can be sent", c.requireApproval) +
        chk("waonly", "Skip parents without WhatsApp", c.whatsappOnly) + chk("fees", "Show fee balance", c.includeFees) +
        chk("sick", "Show sickbay status", c.includeSickbay) + chk("early", "Allow sending before the send time (testing only)", c.allowEarlySend) +
      '</div><div class="epd-sub">Who can press Send</div><div class="epd-checks">' + roles + '</div>' +
      (canEdit ? '<div class="epd-form-foot"><span id="epdSaveMsg" class="epd-muted" role="status"></span><button type="button" class="epd-btn" data-act="save">Save settings</button></div>' : "") +
    '</section>';
  }
  function pageHtml() {
    var c = counts(), g = gate(), t = tpl();
    if (!S.cfg) return '<p class="epd-muted">Loading…</p>';
    var classes = Array.from(new Set(S.rows.map(function (r) { return r.class_name; }).filter(Boolean))).sort();
    var rows = visibleRows();
    var schoolPick = "";
    if (S.role === "admin") {
      schoolPick = '<label class="epd-field inline"><span>School</span><select id="epdSchoolSel">' + S.schools.map(function (s) {
        return '<option value="' + esc(s.id) + '"' + (s.id === S.sid ? " selected" : "") + '>' + esc(s.name) + '</option>'; }).join("") + '</select></label>';
    }
    var banner = S.notice ? '<div class="epd-banner ' + S.notice.kind + '" role="status">' + esc(S.notice.text) + '</div>' : "";
    var body;
    if (!liveSchool()) {
      body = '<div class="epd-empty"><strong>Sign in with a real school account to see live digests.</strong><p>This page reads today’s attendance, conduct, homework and fees from Supabase. ' +
        (S.role === "admin" ? "Pick a school above." : "You are currently in preview mode.") + '</p></div>';
    } else if (S.loading && !S.loaded) {
      body = '<div class="epd-empty"><strong>Building today’s queue…</strong></div>';
    } else if (!rows.length) {
      var msg = S.tab === "send" ? (S.rows.length ? "Nothing left to send here. Check the Sent and Skipped tabs." : "No digests yet today. Press Refresh queue to build them from today’s records.")
        : S.tab === "sent" ? "Nothing has been sent yet today." : "No parents were skipped.";
      body = '<div class="epd-empty"><strong>' + esc(msg) + '</strong></div>';
    } else {
      body = '<ul class="epd-list">' + rows.map(rowHtml).join("") + '</ul>';
    }
    return '' +
      '<header class="epd-head"><div><h1>WhatsApp digest</h1><p class="epd-muted">A formal daily summary for each parent: attendance, conduct, homework and fees.</p></div>' +
        '<div class="epd-head-actions">' + schoolPick +
        '<button type="button" class="epd-btn ghost" data-act="refresh"' + (S.loading ? " disabled" : "") + '>' + (S.loading ? "Working…" : "Refresh queue") + '</button>' +
        '<button type="button" class="epd-btn ghost" data-act="settings">' + (S.settingsOpen ? "Hide settings" : "Settings") + '</button></div></header>' +
      '<div class="epd-gate ' + (g.open ? "open" : "locked") + '" style="--epd-a:' + t.primaryColor + ';--epd-b:' + t.accentColor + '">' +
        '<span class="epd-gate-dot" aria-hidden="true"></span><div><strong>' + (g.open ? "Open for sending" : "Locked until " + clock12(S.cfg.sendTime)) + '</strong><span>' + esc(g.text) +
        (roleAllowed() ? "" : " Your role cannot send; you can still review.") + '</span></div>' +
        '<span class="epd-gate-tpl"><i style="background:' + t.primaryColor + ';box-shadow:inset 0 -6px 0 ' + t.accentColor + '"></i>' + esc(t.name) + '</span></div>' +
      banner +
      '<nav class="epd-tabs" aria-label="Digest groups">' +
        tabBtn("send", "To send", c.send) + tabBtn("sent", "Sent", c.sent) + tabBtn("skip", "Skipped", c.skip) + '</nav>' +
      '<div class="epd-tools"><input type="search" id="epdSearch" class="epd-search" placeholder="Search student or parent" value="' + esc(S.q) + '" aria-label="Search">' +
        '<select id="epdClass" aria-label="Class"><option value="all">All classes</option>' + classes.map(function (k) { return '<option' + (S.cls === k ? " selected" : "") + '>' + esc(k) + '</option>'; }).join("") + '</select>' +
        (S.tab === "send" && c.pending ? '<button type="button" class="epd-btn" data-act="approveall"' + (S.busy.approve ? " disabled" : "") + '>Approve all ' + c.pending + '</button>' : "") + '</div>' +
      body + (S.settingsOpen ? settingsHtml() : "");
  }
  function tabBtn(id, label, n) { return '<button type="button" class="epd-tab' + (S.tab === id ? " on" : "") + '" data-act="tab" data-id="' + id + '" aria-current="' + (S.tab === id) + '">' + label + ' <b>' + n + '</b></button>'; }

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
    if (!el.closest("#epdPageRoot")) return;
    if (act === "tab") { S.tab = id; render(); }
    else if (act === "refresh") { S.notice = null; refresh(true); }
    else if (act === "settings") { S.settingsOpen = !S.settingsOpen; render(); }
    else if (act === "approve") approve([id]);
    else if (act === "approveall") approve(S.rows.filter(function (r) { return r.status === "pending" && r.has_whatsapp; }).map(function (r) { return r.id; }));
    else if (act === "hold") hold(id);
    else if (act === "preview") preview(id);
    else if (act === "open") openWhatsApp(id);
    else if (act === "share") shareImage(id);
    else if (act === "fix") fixNumber(id);
    else if (act === "confirm") confirmSent(id);
    else if (act === "tpl") { S.cfg = Object.assign({}, S.cfg, { templateId: id }); render(); }
    else if (act === "save") saveFromForm();
  }
  function onChange(e) {
    var t = e.target;
    if (t.id === "epdClass") { S.cls = t.value; render(); }
    else if (t.id === "epdSchoolSel") {
      S.sid = t.value; try { sessionStorage.setItem(ADMIN_SCHOOL_KEY, S.sid); } catch (_e) {}
      S.rows = []; S.loaded = false; S.cls = "all"; refresh(true);
    }
  }
  function onInput(e) { if (e.target.id === "epdSearch") { S.q = e.target.value; render(); } }
  async function saveFromForm() {
    var g = function (id) { var el = $("epdc-" + id); return el ? el.checked : false; };
    var roles = Array.prototype.slice.call(document.querySelectorAll(".epd-role:checked")).map(function (x) { return x.value; });
    var next = Object.assign({}, S.cfg, {
      sendTime: $("epdc-time").value || "18:00", portalUrl: $("epdc-portal").value.trim(), defaultNotice: $("epdc-notice").value.trim() || DEFAULTS.defaultNotice,
      enabled: g("enabled"), requireApproval: g("approval"), whatsappOnly: g("waonly"), includeFees: g("fees"), includeSickbay: g("sick"), allowEarlySend: g("early"),
      allowedRoles: roles.length ? roles : ["school", "admin"]
    });
    var msg = $("epdSaveMsg"); if (msg) msg.textContent = "Saving…";
    var r = await saveSettings(next);
    if (!r.ok) { S.notice = { kind: "err", text: "Could not save to the database: " + r.message }; }
    else { S.notice = { kind: "ok", text: r.local ? "Saved on this device (preview mode)." : "Settings saved. Press Refresh queue to apply them to today’s digests." }; }
    render();
  }

  /* ---------- mounting ---------- */
  function injectStyles() {
    if ($("epdStyles")) return;
    var css = [
      "#epdPageRoot{display:grid;gap:14px;max-width:1100px}",
      ".epd-muted{color:var(--muted,#5b6b82);font-size:13px;margin:2px 0 0}",
      ".epd-head{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:flex-end}",
      ".epd-head h1{margin:0;font-size:24px;line-height:1.15;color:var(--ink,#0f172a)}",
      ".epd-head-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}",
      ".epd-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border-radius:9px;border:1px solid var(--navy,#061a38);background:var(--navy,#061a38);color:#fff;font:inherit;font-size:13px;font-weight:650;cursor:pointer;white-space:nowrap}",
      ".epd-btn:hover:not(:disabled){filter:brightness(1.12)}",
      ".epd-btn.ghost{background:transparent;color:var(--ink,#0f172a);border-color:var(--line,#d8e2ef)}",
      ".epd-btn.ghost:hover:not(:disabled){background:rgba(127,127,127,.1)}",
      ".epd-btn.wa{background:#0b7a53;border-color:#0b7a53}",
      ".epd-btn:disabled{opacity:.45;cursor:not-allowed}",
      ".epd-btn:focus-visible,.epd-tab:focus-visible,.epd-tpl:focus-visible,#epdPageRoot input:focus-visible,#epdPageRoot select:focus-visible{outline:2px solid var(--blue,#1769d2);outline-offset:2px}",
      ".epd-gate{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:12px;border:1px solid var(--line,#d8e2ef);background:var(--surface,#fff);border-left:5px solid var(--epd-a,#061a38)}",
      ".epd-gate div{display:grid;gap:1px;flex:1;min-width:0}",
      ".epd-gate strong{font-size:14px;color:var(--ink,#0f172a)}",
      ".epd-gate span{font-size:12.5px;color:var(--muted,#5b6b82)}",
      ".epd-gate-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#c2410c}",
      ".epd-gate.open .epd-gate-dot{background:#0b9a63}",
      ".epd-gate-tpl{flex:none;display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink,#0f172a)}",
      ".epd-gate-tpl i{width:18px;height:18px;border-radius:4px;display:inline-block}",
      ".epd-banner{padding:10px 14px;border-radius:10px;font-size:13px;border:1px solid var(--line,#d8e2ef);background:var(--surface,#fff);color:var(--ink,#0f172a)}",
      ".epd-banner.err{border-color:#e0a4a4;background:rgba(200,40,40,.08)}",
      ".epd-banner.ok{border-color:#9fd3bb;background:rgba(11,154,99,.08)}",
      ".epd-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line,#d8e2ef)}",
      ".epd-tab{background:none;border:0;border-bottom:3px solid transparent;padding:9px 14px;font:inherit;font-size:13.5px;font-weight:600;color:var(--muted,#5b6b82);cursor:pointer;margin-bottom:-1px}",
      ".epd-tab b{margin-left:4px;font-variant-numeric:tabular-nums}",
      ".epd-tab.on{color:var(--ink,#0f172a);border-bottom-color:var(--blue,#1769d2)}",
      ".epd-tools{display:flex;gap:8px;flex-wrap:wrap}",
      ".epd-search{flex:1;min-width:180px}",
      "#epdPageRoot input[type=text],#epdPageRoot input[type=time],#epdPageRoot input[type=search],#epdPageRoot select{min-height:36px;padding:0 11px;border-radius:9px;border:1px solid var(--line,#d8e2ef);background:var(--surface,#fff);color:var(--ink,#0f172a);font:inherit;font-size:13px}",
      ".epd-list{list-style:none;margin:0;padding:0;border:1px solid var(--line,#d8e2ef);border-radius:12px;background:var(--surface,#fff);overflow:hidden}",
      ".epd-row{display:grid;grid-template-columns:minmax(220px,1.3fr) minmax(200px,1.2fr) minmax(140px,.7fr) auto;gap:10px 16px;align-items:center;padding:12px 16px;border-top:1px solid var(--line,#d8e2ef)}",
      ".epd-row:first-child{border-top:0}",
      ".epd-who{display:flex;gap:11px;align-items:center;min-width:0}",
      ".epd-avatar{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--epd-a,#061a38);color:#fff;font-size:13px;font-weight:700}",
      ".epd-student{font-size:14px;font-weight:650;color:var(--ink,#0f172a)}",
      ".epd-class{margin-left:6px;padding:1px 7px;border-radius:6px;border:1px solid var(--line,#d8e2ef);font-size:11.5px;font-weight:600;color:var(--muted,#5b6b82)}",
      ".epd-parent{font-size:12.5px;color:var(--muted,#5b6b82);margin-top:1px}",
      ".epd-signals{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px}",
      ".epd-signals .ok{color:#0b7a53}.epd-signals .bad{color:#b4351f}.epd-signals .mute{color:var(--muted,#5b6b82)}",
      ".epd-chip{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;border:1px solid var(--line,#d8e2ef);color:var(--ink,#0f172a)}",
      ".epd-chip.good{color:#0b7a53;border-color:#9fd3bb;background:rgba(11,154,99,.08)}",
      ".epd-chip.info{color:var(--blue,#1769d2);border-color:rgba(23,105,210,.4);background:rgba(23,105,210,.08)}",
      ".epd-chip.warn{color:#9a5b00;border-color:#e3c27d;background:rgba(217,150,20,.1)}",
      ".epd-chip.muted{color:var(--muted,#5b6b82)}",
      ".epd-actions{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}",
      ".epd-empty{padding:34px 20px;text-align:center;border:1px dashed var(--line,#d8e2ef);border-radius:12px;color:var(--ink,#0f172a)}",
      ".epd-empty p{margin:6px auto 0;max-width:460px;font-size:13px;color:var(--muted,#5b6b82)}",
      ".epd-panel{padding:18px;border:1px solid var(--line,#d8e2ef);border-radius:12px;background:var(--surface,#fff)}",
      ".epd-panel h3{margin:0;font-size:16px;color:var(--ink,#0f172a)}",
      ".epd-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:14px}",
      ".epd-field{display:grid;gap:5px;font-size:12.5px;font-weight:600;color:var(--ink,#0f172a)}",
      ".epd-field.wide{grid-column:1/-1}.epd-field.inline{min-width:180px}",
      ".epd-sub{margin:18px 0 8px;font-size:13px;font-weight:700;color:var(--ink,#0f172a)}",
      ".epd-tpls{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}",
      ".epd-tpl{display:flex;gap:11px;align-items:center;text-align:left;padding:10px;border-radius:10px;border:1px solid var(--line,#d8e2ef);background:var(--surface,#fff);color:var(--ink,#0f172a);cursor:pointer;font:inherit}",
      ".epd-tpl.on{border-color:var(--blue,#1769d2);box-shadow:0 0 0 2px rgba(23,105,210,.25)}",
      ".epd-tpl:disabled{cursor:default}",
      ".epd-tpl strong{display:block;font-size:13px}.epd-tpl small{color:var(--muted,#5b6b82);font-size:12px}",
      ".epd-swatch{flex:none;width:40px;height:52px;border-radius:6px}",
      ".epd-checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px}",
      ".epd-check{display:flex;gap:9px;align-items:center;padding:9px 11px;border:1px solid var(--line,#d8e2ef);border-radius:9px;font-size:13px;color:var(--ink,#0f172a);cursor:pointer}",
      ".epd-form-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:16px}",
      ".epd-mini{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border:1px solid var(--line,#d8e2ef);border-radius:12px;background:var(--surface,#fff);margin-bottom:14px}",
      ".epd-mini div{display:grid}.epd-mini strong{font-size:14px;color:var(--ink,#0f172a)}.epd-mini span{font-size:12.5px;color:var(--muted,#5b6b82)}",
      ".epd-modal{position:fixed;inset:0;z-index:9998;background:rgba(6,16,32,.62);display:none;align-items:center;justify-content:center;padding:16px}",
      ".epd-modal-card{width:min(520px,100%);max-height:94vh;overflow:auto;background:var(--surface,#fff);color:var(--ink,#0f172a);border-radius:14px;padding:14px 16px}",
      ".epd-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}",
      ".epd-preview-img{display:block;width:100%;height:auto;border-radius:8px;border:1px solid var(--line,#d8e2ef)}",
      ".epd-err{color:#b4351f}",
      ".epd-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;max-width:min(560px,92vw);padding:12px 16px;border-radius:11px;background:#0f172a;color:#fff;font-size:13px;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}",
      ".epd-toast.err{background:#8f2a1a}",
      ".epd-nav-active{background:rgba(23,105,210,.12)!important;color:var(--blue,#1769d2)!important;font-weight:700!important}",
      "@media(max-width:900px){.epd-row{grid-template-columns:1fr auto;grid-template-areas:'who state' 'sig sig' 'act act'}.epd-who{grid-area:who}.epd-state{grid-area:state;text-align:right}.epd-signals{grid-area:sig}.epd-actions{grid-area:act;justify-content:flex-start}.epd-gate{flex-wrap:wrap}}",
      "@media(prefers-reduced-motion:no-preference){.epd-btn{transition:filter .15s,background .15s}}"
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
