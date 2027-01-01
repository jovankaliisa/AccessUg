/* Librarian: menu order, school logo, profile photo, issue reports. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, db = function () { return window.supabaseClient; };
  var nav = $("sidebarNav");
  function order() {
    var q = function (p) { return nav.querySelector('[data-page="' + p + '"]'); };
    var top = ["home", "mc-inbox", "mc-contacts", "messages", "access-ai"].map(q).filter(Boolean);
    if (top.every(function (b, i) { return nav.children[i] === b; })) return;
    top.slice().reverse().forEach(function (b) { nav.insertBefore(b, nav.firstChild); });
  }
  new MutationObserver(order).observe(nav, { childList: true }); order();

  function avatar(url) {
    document.querySelectorAll(".lib-avatar").forEach(function (el) {
      el.textContent = url ? "" : "AU";
      if (url) { var i = new Image(); i.alt = "Profile photo"; i.src = url; el.appendChild(i); }
    });
  }
  function say(id, m) { var e = $(id); e.textContent = m; e.className = "notice show"; }
  async function reports() {
    var r = await db().from("reports").select("created_at,subject,status").eq("school_id", window.schoolId).eq("reported_by", window.staffMember.id).order("created_at", { ascending: false }).limit(50);
    var list = $("libReportsList");
    list.textContent = r.error ? "Could not load reports: " + r.error.message : (r.data.length ? "" : "No reports yet.");
    (r.data || []).forEach(function (x) { var p = document.createElement("p"); p.textContent = String(x.created_at).slice(0, 10) + " · " + x.subject + " (" + (x.status || "open") + ")"; list.appendChild(p); });
  }
  document.addEventListener("library:ready", function () {
    var s = window.school, m = window.authUser.user_metadata || {};
    $("brandTitleText").textContent = s.name;
    if (s.logo_url) { var i = new Image(); i.alt = s.name + " logo"; i.src = s.logo_url; i.style.cssText = "width:100%;height:100%;object-fit:contain"; i.onload = function () { var k = $("brandLogoMark"); k.textContent = ""; k.style.background = "#fff"; k.appendChild(i); }; }
    avatar(m.avatar_url); reports();
  });
  $("libReportForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!window.staffMember) return say("libReportNotice", "Still loading your account. Try again shortly.");
    var button = e.target.querySelector("button"); button.disabled = true;
    var r = await db().from("reports").insert({ school_id: window.schoolId, reported_by: window.staffMember.id, report_type: "other", subject: $("libReportType").value + ": " + $("libReportSubject").value.trim(), description: $("libReportDescription").value.trim(), status: "open" });
    button.disabled = false;
    if (r.error) return say("libReportNotice", "Could not send: " + r.error.message);
    e.target.reset(); say("libReportNotice", "Report sent."); reports();
  });

  var img = null, c = $("libCropCanvas"), box = $("libCrop");
  function draw() { var s = Math.max(480 / img.width, 480 / img.height) * $("libCropZoom").value, w = img.width * s, h = img.height * s; c.getContext("2d").drawImage(img, (480 - w) / 2, (480 - h) / 2, w, h); }
  $("libPhotoPick").onclick = function () { $("libPhotoFile").click(); };
  $("libPhotoFile").onchange = function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f) return;
    var i = new Image(); i.onload = function () { img = i; $("libCropZoom").value = 1; draw(); box.showModal(); }; i.src = URL.createObjectURL(f);
  };
  $("libCropZoom").oninput = draw;
  $("libCropCancel").onclick = function () { box.close(); };
  async function setPhoto(url) { var r = await db().auth.updateUser({ data: { avatar_url: url } }); if (r.error) throw r.error; avatar(url); }
  $("libCropSave").onclick = function () {
    c.toBlob(async function (blob) {
      box.close();
      try {
        var path = window.authUser.id + "/avatar-" + Date.now() + ".webp", store = db().storage.from("avatars");
        var up = await store.upload(path, blob, { contentType: blob.type }); if (up.error) throw up.error;
        await setPhoto(store.getPublicUrl(path).data.publicUrl); $("libPhotoStatus").textContent = "Photo updated.";
      } catch (err) { $("libPhotoStatus").textContent = "Could not save photo: " + err.message; }
    }, "image/webp", 0.88);
  };
  $("libPhotoRemove").onclick = function () { setPhoto(null).catch(function (err) { $("libPhotoStatus").textContent = err.message; }); };
})();
