/* Access UG: Library hub (school, admin) and extra Director of Studies menus. */
(function () {
  var file = location.pathname.split("/").pop(), DOS = file.indexOf("dos-") === 0, ADMIN = file.indexOf("admin-") === 0;
  var db = function () { return window.supabaseClient; }, school = null;
  var h = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var today = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kampala" }); };
  async function get(table, cols, order) {
    var q = db().from(table).select(cols).eq("school_id", school).limit(500);
    if (order) q = q.order(order, { ascending: false });
    var r = await q; if (r.error) throw r.error; return r.data || [];
  }
  function table(head, rows) {
    return rows.length ? '<div class="card" style="overflow-x:auto"><table style="width:100%;text-align:left"><tr>' + head.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + h(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>" : '<div class="card">No records yet.</div>';
  }
  async function names(t, cols) { var m = {}; (await get(t, cols)).forEach(function (x) { m[x.id] = x.name || x.full_name || ((x.first_name || "") + " " + (x.last_name || "")); }); return m; }

  var DOS_PAGES = {
    "dos-classes": ["Classes & Streams", async function () { var s = await names("staff", "id,full_name"); return table(["Class", "Level", "Stream", "Year", "Class teacher", "Status"], (await get("classes", "*", "name")).map(function (c) { return [c.name, c.level, c.stream, c.academic_year, s[c.class_teacher_id], c.status]; })); }],
    "dos-teachers": ["Teaching Staff", async function () { return table(["Name", "Role", "Department", "Phone", "Status"], (await get("staff", "full_name,role,staff_role,department,phone,status")).filter(function (x) { return /teach/i.test(x.role + " " + x.staff_role); }).map(function (x) { return [x.full_name, x.staff_role || x.role, x.department, x.phone, x.status]; })); }],
    "dos-timetable": ["Timetable", async function () { var c = await names("classes", "id,name"), s = await names("staff", "id,full_name"); return table(["Day", "Start", "End", "Class", "Subject", "Teacher", "Room"], (await get("timetable_slots", "*", "day_of_week")).map(function (x) { return [x.day_of_week, x.start_time, x.end_time, c[x.class_id], x.subject_name, s[x.teacher_id], x.room]; })); }],
    "dos-results": ["Exam Results", async function () { var s = await names("students", "id,first_name,last_name"); return table(["Learner", "Exam", "Subject", "Score", "Grade", "Year"], (await get("exam_results", "*", "created_at")).map(function (x) { return [s[x.student_id], x.exam_name, x.subject_name, x.score + "/" + x.max_score, x.grade, x.academic_year]; })); }],
    "dos-tattend": ["Teacher Attendance", async function () { var s = await names("staff", "id,full_name"); return table(["Date", "Teacher", "Clock in", "Status"], (await get("teacher_attendance", "*", "attendance_date")).map(function (x) { return [x.attendance_date, s[x.teacher_id], x.clock_in, x.status]; })); }],
    "dos-lattend": ["Learner Attendance", async function () { var s = await names("students", "id,first_name,last_name"), c = await names("classes", "id,name"); return table(["Date", "Learner", "Class", "Status"], (await get("student_attendance", "*", "attendance_date")).map(function (x) { return [x.attendance_date, s[x.student_id], c[x.class_id], x.status]; })); }],
    "dos-terms": ["Academic Terms", async function () { return table(["Term", "Year", "Starts", "Ends", "Status"], (await get("academic_terms", "*", "start_date")).map(function (x) { return [x.name, x.academic_year, x.start_date, x.end_date, x.status]; })); }]
  };
  var LIB = { "lib-hub": ["Library", async function () {
    var b = await get("library_books", "*", "created_at"), l = (await get("library_loans", "*", "issued_on")).filter(function (x) { return !x.closed_on; });
    var late = l.filter(function (x) { return x.due_on && x.due_on < today(); }), sum = function (k) { return b.reduce(function (n, x) { return n + (+x[k] || 0); }, 0); };
    var kpi = [["Titles", b.length], ["Copies", sum("total_copies")], ["Out", sum("out_copies")], ["Lost", sum("lost_copies")], ["Overdue loans", late.length]];
    return '<div class="card" style="display:flex;flex-wrap:wrap;gap:24px">' + kpi.map(function (k) { return "<div>" + k[0] + '<br><b style="font-size:22px">' + k[1] + "</b></div>"; }).join("") + '</div><p><button type="button" class="btn secondary" data-x="ops-hub">Operations Hub</button> <a class="btn secondary" href="library-dashboard.html" target="_blank" rel="noopener">Open librarian workspace</a></p><h3>Open loans</h3>' + table(["Borrower", "Type", "Copies", "Issued", "Due"], l.map(function (x) { return [x.borrower_name, x.borrower_type, x.qty - x.returned_qty - x.lost_qty, x.issued_on, x.due_on]; })) + "<h3>Catalogue</h3>" + table(["Title", "Subject", "Shelf", "Copies"], b.map(function (x) { return [x.title, x.subject, x.shelf, x.total_copies]; }));
  }] };
  var PAGES = DOS ? DOS_PAGES : LIB;

  async function open(id) {
    window.showPage ? window.showPage(id) : window.show(id);
    var out = document.getElementById(id).lastChild;
    if (!school) { out.textContent = "Choose a school first."; return; }
    out.textContent = "Loading…";
    try { out.innerHTML = await PAGES[id][1](); } catch (e) { out.innerHTML = '<div class="card">Could not load: ' + h(e.message) + "</div>"; }
  }
  function build() {
    var nav = document.getElementById("sidebarNav"), home = document.getElementById("dashboard") || document.getElementById("home");
    if (!nav || !home) return;
    Object.keys(PAGES).forEach(function (id) {
      var s = document.createElement("section"); s.className = "page"; s.id = id;
      s.innerHTML = '<div class="hero"><div><h1>' + h(PAGES[id][0]) + "</h1></div></div><div></div>"; home.parentNode.appendChild(s);
      try { titles[id] = PAGES[id][0]; } catch (e) {} try { pageTitles[id] = PAGES[id][0]; } catch (e) {}
    });
    var button = function (id) { var b = document.createElement("button"); b.type = "button"; b.dataset.page = id; b.textContent = (DOS ? "▤ " : "📚 ") + PAGES[id][0]; b.onclick = function () { open(id); }; return b; };
    if (DOS) {
      var before = nav.querySelector('[data-page="exam-schedule"]');
      Object.keys(PAGES).forEach(function (id) { before.parentNode.insertBefore(button(id), before); });
    } else {
      var place = function () {
        var labels = [].slice.call(nav.querySelectorAll(".nav-group-label"));
        [/^staff workspaces/i, /^campus ops sync/i].forEach(function (re, i) {
          var g = labels.filter(function (l) { return re.test(l.textContent.trim()); })[0];
          if (!g || nav.querySelector('[data-lib="' + i + '"]')) return;
          var b = button("lib-hub"); b.dataset.lib = i; g.parentNode.insertBefore(b, g.nextSibling);
        });
      };
      place(); [2000, 5000, 12000].forEach(function (t) { setTimeout(place, t); });
    }
    document.addEventListener("click", function (e) { var x = e.target.closest("[data-x]"); if (x) (window.showPage || window.show)(x.dataset.x); });
    if (ADMIN) {
      var sel = document.createElement("select"); sel.innerHTML = '<option value="">Choose a school…</option>';
      document.getElementById("lib-hub").insertBefore(sel, document.getElementById("lib-hub").lastChild);
      db().from("schools").select("id,name").order("name").then(function (r) { (r.data || []).forEach(function (s) { sel.add(new Option(s.name, s.id)); }); });
      sel.onchange = function () { school = sel.value; open("lib-hub"); };
    }
  }
  var tries = 0;
  (async function start() {
    try {
      var w = (await db().rpc("ag_my_workspace")).data;
      if (w && w.authenticated) { school = ADMIN ? null : w.school_id; return build(); }
    } catch (e) {}
    if (++tries < 20) setTimeout(start, 1500);
  })();
})();
