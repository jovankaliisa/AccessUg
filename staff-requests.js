/* Access UG: equipment requests, school funds and the signed-in account guard. */
(function () {
  var file = location.pathname.split("/").pop() || "";
  var $ = function (i) { return document.getElementById(i); };
  var db = function () { return window.supabaseClient; };
  var ws = null, uid = null, rows = [], finance = false, isBursar = false, busy = false, host = null, badge = null;
  function h(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function money(n) { return "UGX " + Number(n || 0).toLocaleString("en-US"); }

  /* ---- account guard: never show another account's or another school's workspace ---- */
  function block(title, text) {
    if ($("agGuard")) return;
    var d = document.createElement("div"); d.id = "agGuard";
    d.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:#061a38;color:#fff;display:grid;place-items:center;padding:24px;text-align:center;font-family:Inter,system-ui,sans-serif";
    d.innerHTML = '<div style="max-width:380px"><h2 style="color:#fff">' + h(title) + '</h2><p style="color:#c4d6f5;line-height:1.6">' + h(text) + '</p><button type="button" data-a="reload" style="padding:12px 20px;border-radius:12px;border:0;font-weight:700;margin:6px">Reload</button><button type="button" data-a="out" style="padding:12px 20px;border-radius:12px;border:1px solid #fff;background:none;color:#fff;font-weight:700;margin:6px">Sign out</button></div>';
    d.onclick = async function (e) {
      var a = e.target.dataset.a; if (!a) return;
      if (a === "out") { await db().auth.signOut(); }
      ["accessug_school_id", "accessug_school_name"].forEach(function (k) { localStorage.removeItem(k); sessionStorage.removeItem(k); });
      if (a === "out") location.replace("./index.html"); else location.reload();
    };
    document.body.appendChild(d);
  }
  async function watch() {
    try {
      var s = await db().auth.getSession(), u = s.data && s.data.session && s.data.session.user;
      if (u && uid && u.id !== uid) block("Account changed", "Another account signed in on this browser. Reload to continue with it, or sign out and sign in with your school account. Use a separate browser for the platform admin.");
    } catch (e) {}
  }

  /* ---- page ---- */
  function css() {
    if ($("agReqCss")) return;
    var s = document.createElement("style"); s.id = "agReqCss";
    s.textContent = ".agr{display:grid;gap:14px;max-width:820px;color:var(--text,#0f172a)}.agr-hero{background:linear-gradient(135deg,#061a38,#0b3d82);border-radius:18px;padding:20px}.agr-hero h1,.agr-hero p{color:#fff!important;margin:0 0 6px;font-size:14px}.agr-hero h1{font-size:22px}"
      + ".agr-card{background:var(--surface,#fff);border:1px solid var(--line,#e2e8f0);border-radius:16px;padding:16px;min-width:0;overflow-wrap:anywhere}.agr-card h3{margin:0 0 6px}"
      + ".agr label{display:block;margin-top:10px;font-weight:700;font-size:13px}.agr input,.agr select,.agr textarea{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:11px;border-radius:10px;border:1px solid var(--line,#cbd5e1);background:var(--surface,#fff);color:inherit;font:inherit}"
      + ".agr button{margin:10px 8px 0 0;padding:10px 15px;border-radius:10px;border:1px solid var(--line,#cbd5e1);background:var(--surface,#fff);color:inherit;font-weight:700;cursor:pointer}.agr button.p{background:#0b3d82;border-color:#0b3d82;color:#fff}"
      + ".agr-money{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.agr-money b{display:block;font-size:19px}.agr-item{border-top:1px solid var(--line,#e2e8f0);padding:12px 0}.agr-tag{display:inline-block;border-radius:99px;padding:3px 9px;font-size:11.5px;font-weight:700;background:#fef3c7;color:#92400e}.agr-tag.approved,.agr-tag.purchased{background:#d1fae5;color:#065f46}.agr-tag.rejected{background:#fee2e2;color:#991b1b}";
    document.head.appendChild(s);
  }
  function build() {
    css();
    var school = file === "school-dashboard.html";
    var title = school ? "Requests & Spending" : isBursar ? "Requests & Spending" : "Equipment Request";
    var box = document.createElement("div"); box.className = "agr";
    box.innerHTML = '<div class="agr-hero"><h1>' + h(title) + '</h1><p>' + (finance ? "Staff equipment requests and money spent from fees learners have paid." : "Ask for the equipment you need. The school and the bursar see it.") + '</p></div>'
      + (finance ? '<div class="agr-card"><div class="agr-money" id="agrMoney">Loading funds…</div></div>' : "")
      + '<div class="agr-card"><h3>New equipment request</h3><form id="agrForm"><label>Equipment<input name="item" required minlength="2" maxlength="200"></label><label>Quantity<input name="quantity" type="number" min="1" max="100000" value="1" required></label><label>Estimated total cost (UGX, optional)<input name="est_cost" type="number" min="0"></label><label>Priority<select name="priority"><option>Normal</option><option>High Priority</option><option>Urgent</option></select></label><label>Why is it needed?<textarea name="reason" rows="3" maxlength="2000"></textarea></label><button class="p" type="submit">Send request</button></form></div>'
      + (finance ? '<div class="agr-card"><h3>Record other spending</h3><form id="agrSpend"><label>What was it for?<input name="what" required minlength="2" maxlength="300"></label><label>Amount (UGX)<input name="amount" type="number" min="1" required></label><button class="p" type="submit">Record spending</button></form></div>' : "")
      + '<p id="agrMsg" role="status"></p><div class="agr-card"><h3>' + (finance ? "Staff requests" : "My requests") + '</h3><div id="agrList">Loading…</div></div>'
      + (finance ? '<div class="agr-card"><h3>Spending history</h3><div id="agrExp">Loading…</div></div>' : "");
    var nav = $("sidebarNav"), anchor = $("reports");
    if (nav && anchor) {
      var page = document.createElement("section"); page.className = "page"; page.id = "equipment"; page.appendChild(box); anchor.parentNode.insertBefore(page, anchor);
      var b = document.createElement("button"); b.type = "button"; b.dataset.page = "equipment";
      b.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/></svg></span>' + h(title);
      if (finance) { badge = document.createElement("span"); badge.className = "nav-badge"; badge.style.display = "none"; b.appendChild(badge); }
      var before = nav.querySelector('[data-page="reports"]');
      if (before) before.parentNode.insertBefore(b, before); else nav.appendChild(b);
      try { pageTitles.equipment = title; } catch (e) {}
      try { titles.equipment = title; } catch (e) {}
      b.addEventListener("click", function () { window.showPage("equipment"); load(); });
      host = page;
    } else {
      var main = document.querySelector("main") || document.body; box.style.marginTop = "16px"; main.appendChild(box); host = box;
    }
    var vc = document.createElement("div"); vc.className = "agr";
    vc.innerHTML = '<div class="agr-card"><h3>' + (finance ? "Payment vouchers" : "My payment vouchers") + '</h3><small>' + (finance ? "Match the code the staff member shows you before paying." : "Show this code to the bursar to collect your money.") + '</small><div id="agvList">Loading…</div></div>';
    vc.addEventListener("click", act);
    if (nav && anchor) {
      var vp = document.createElement("section"); vp.className = "page"; vp.id = "vouchers"; vp.appendChild(vc); anchor.parentNode.insertBefore(vp, anchor);
      var vb = document.createElement("button"); vb.type = "button"; vb.dataset.page = "vouchers"; vb.textContent = "🎟 Payment Vouchers"; b.parentNode.insertBefore(vb, b.nextSibling);
      try { pageTitles.vouchers = "Payment Vouchers"; } catch (e) {}
      try { titles.vouchers = "Payment Vouchers"; } catch (e) {}
      vb.addEventListener("click", function () { window.showPage("vouchers"); load(); });
    } else box.appendChild(vc);
    box.addEventListener("submit", submit); box.addEventListener("click", act);
    load(); setInterval(function () { if (!document.hidden && (finance || host.offsetParent) && !box.contains(document.activeElement)) load(); }, 30000);
    window.addEventListener("accessug:synced", load);
  }
  function vouchers() {
    var list = rows.filter(function (x) { return x.status === "approved" || x.status === "purchased"; });
    $("agvList").innerHTML = list.length ? list.map(function (x) {
      var code = x.id.slice(0, 8).toUpperCase(), paid = x.status === "purchased", own = x.requested_by === uid, done = paid || x.requester_spent_at;
      var state = paid ? "Paid · expired" : x.requester_spent_at ? "Marked spent · expired" + (finance ? " (not yet in the books)" : "") : "Approved · show to the bursar";
      return '<div class="agr-item" style="border:2px dashed var(--line,#94a3b8);border-radius:14px;padding:14px;margin-top:10px' + (done ? ";opacity:.6" : "") + '"><b style="font-size:20px;letter-spacing:2px">' + code + "</b><br><b>" + money(paid ? x.spent : x.est_cost) + "</b> · " + h(x.item) + "<br><small>" + h(x.requester_name) + " (" + h(x.requester_role) + ") · approved " + (x.decided_at ? new Date(x.decided_at).toLocaleDateString("en-GB") : "") + "</small><br><b>" + state + "</b><br>"
        + (finance && !paid ? '<label>Amount paid (UGX)<input type="number" min="1" data-amt="v' + x.id + '" value="' + (+x.est_cost || "") + '"></label><button type="button" class="p" data-buy="' + x.id + '" data-from="v">Mark as paid</button>' : "")
        + (own && !x.requester_spent_at ? '<button type="button" data-used="' + x.id + '">Mark as spent</button>' : "") + "</div>";
    }).join("") : "No approved vouchers yet.";
  }
  function say(t) { $("agrMsg").textContent = t; $("agrMsg").scrollIntoView({ block: "nearest" }); }
  async function load() {
    var r = await db().from("staff_requests").select("*").eq("school_id", ws.school_id).order("created_at", { ascending: false }).limit(200);
    if (r.error) { $("agrList").textContent = "Could not load requests: " + r.error.message; return; }
    rows = finance ? r.data : r.data.filter(function (x) { return x.requested_by === uid; });
    var waiting = finance ? rows.filter(function (x) { return x.status === "pending"; }).length : 0;
    if (badge) { badge.textContent = waiting; badge.style.display = waiting ? "" : "none"; }
    $("agrList").innerHTML = rows.length ? rows.map(function (x) {
      if (x._pending && !x.status) return '<div class="agr-item"><b>' + h(x.quantity) + " × " + h(x.item) + '</b> <span class="agr-tag">waiting to send</span><br><small>Saved on this phone. It goes to the school when you are online.</small></div>';
      var open = finance && x.status !== "purchased" && x.status !== "rejected";
      return '<div class="agr-item"><b>' + h(x.quantity) + " × " + h(x.item) + '</b> <span class="agr-tag ' + h(x.status) + '">' + h(x.status) + "</span><br><small>" + h(x.requester_name) + " (" + h(x.requester_role) + ") · " + h(x.priority) + " · " + new Date(x.created_at).toLocaleDateString("en-GB") + (+x.est_cost ? " · about " + money(x.est_cost) : "") + (x.spent ? " · spent " + money(x.spent) : "") + "</small>" + (x.reason ? "<br>" + h(x.reason) : "") + (x.decision_note ? "<br><small>Note: " + h(x.decision_note) + "</small>" : "")
        + (open ? '<label>Amount paid (UGX)<input type="number" min="1" data-amt="' + x.id + '" value="' + (+x.est_cost || "") + '"></label><button type="button" class="p" data-buy="' + x.id + '">Pay for it</button>' + (x.status === "pending" ? '<button type="button" data-ok="' + x.id + '">Approve</button>' : "") + '<button type="button" data-no="' + x.id + '">Reject</button>' : "") + "</div>";
    }).join("") : "No requests yet.";
    vouchers();
    if (!finance) return;
    var f = await db().rpc("school_funds", { p_school: ws.school_id });
    $("agrMoney").innerHTML = f.error ? h(f.error.message) : "<div>Fees paid by learners<b>" + money(f.data.collected) + "</b></div><div>Spent<b>" + money(f.data.spent) + "</b></div><div>Available to spend<b>" + money(f.data.available) + "</b></div>";
    var e = await db().from("school_expenses").select("*").eq("school_id", ws.school_id).order("created_at", { ascending: false }).limit(100);
    var old = await db().from("bursar_records").select("title,amount,record_date,recorded_by_name").eq("school_id", ws.school_id).eq("collection", "expenses").order("created_at", { ascending: false }).limit(100);
    var oldHtml = !old.error && old.data && old.data.length ? '<h3 style="margin-top:18px">Earlier ledger entries, not counted in funds</h3>' + old.data.map(function (x) { return '<div class="agr-item"><b>' + money(x.amount) + "</b> · " + h(x.title) + "<br><small>" + h(x.recorded_by_name) + " · " + h(x.record_date) + "</small></div>"; }).join("") : "";
    $("agrExp").innerHTML = e.error ? "Could not load spending." : e.data.length ? e.data.map(function (x) { return '<div class="agr-item"><b>' + money(x.amount) + "</b> · " + h(x.description) + "<br><small>" + h(x.spent_by_name) + " · " + new Date(x.created_at).toLocaleString("en-GB") + "</small></div>"; }).join("") : "Nothing spent yet.";
    $("agrExp").innerHTML += oldHtml;
  }
  async function run(work, done, later) {
    if (busy) return; busy = true;
    try { var r = await work(); if (r.error) throw r.error; say(r.queued && later ? later : done); await load(); return true; }
    catch (e) { say(/needs internet|failed to fetch|no internet|networkerror/i.test(e.message || "") ? "This needs internet. Nothing was saved, so try again when you are online." : e.message || "Something went wrong."); }
    finally { busy = false; }
  }
  async function submit(e) {
    e.preventDefault(); e.stopPropagation(); var f = e.target, v = f.elements;
    var ok = f.id === "agrForm"
      ? await run(function () { return db().from("staff_requests").insert({ school_id: ws.school_id, requested_by: uid, item: v.namedItem("item").value.trim() /* v.item is a built-in method, not the field */, quantity: +v.quantity.value, est_cost: +v.est_cost.value || 0, priority: v.priority.value, reason: v.reason.value.trim() || null }); }, "Request sent to the school and bursar.", "Saved on this phone. It will reach the school when you are online.")
      : confirmSpend(+v.amount.value) && await run(function () { return db().rpc("school_spend", { p_school: ws.school_id, p_amount: +v.amount.value, p_description: v.what.value.trim() }); }, "Spending recorded.");
    if (ok) f.reset();
  }
  function confirmSpend(n) { return window.confirm("Record " + money(n) + " as spent? This cannot be undone."); }
  function act(e) {
    var d = e.target.dataset || {};
    if (d.buy) { var n = +document.querySelector('[data-amt="' + (d.from || "") + d.buy + '"]').value; if (!(n > 0)) return say("Enter the amount paid."); if (confirmSpend(n)) run(function () { return db().rpc("school_spend", { p_school: ws.school_id, p_amount: n, p_description: "", p_request: d.buy }); }, "Payment recorded."); }
    if (d.used && window.confirm("Mark this voucher as spent? It expires and cannot be used again.")) run(function () { return db().rpc("req_mark_spent", { p_id: d.used }); }, "Voucher marked as spent.");
    if (d.ok) run(function () { return db().rpc("req_decide", { p_id: d.ok, p_approve: true }); }, "Approved.");
    if (d.no) run(function () { return db().rpc("req_decide", { p_id: d.no, p_approve: false }); }, "Rejected.");
  }

  async function start(tries) {
    if (!db()) { if (tries < 20) setTimeout(function () { start(tries + 1); }, 500); return; }
    try {
      var s = await db().auth.getSession(), u = s.data && s.data.session && s.data.session.user;
      if (!u) { if (tries < 20) setTimeout(function () { start(tries + 1); }, 1000); return; }
      uid = u.id; setInterval(watch, 4000); db().auth.onAuthStateChange(function () { setTimeout(watch, 0); });
      var r = await db().rpc("ag_my_workspace"); if (r.error) throw r.error; ws = r.data || {};
      if (ws.is_admin) return block("Platform admin is signed in", "This is a school workspace. Sign out and sign in with the school or staff account. Use a separate browser for the platform admin.");
      if (!ws.school_id) return;
      isBursar = ws.role_key === "bursar" || file === "bursar-dashboard.html";
      finance = isBursar || !!ws.is_head || file === "school-dashboard.html";
      build();
    } catch (e) { console.warn("[requests]", e); if (tries < 5) setTimeout(function () { start(tries + 1); }, 3000); }
  }
  if (document.readyState === "complete") start(0); else window.addEventListener("load", function () { start(0); });
})();
