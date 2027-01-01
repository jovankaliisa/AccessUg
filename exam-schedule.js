(function () {
  "use strict";

  const metaRole = document.querySelector('meta[name="accessug-exam-role"]')?.content || "";
  const role = metaRole.toLowerCase();
  const client = () => window.supabaseClient;
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
  const state = { schoolId: null, sessions: [], classes: [], subjects: [], terms: [], teachers: [], busy: false };
  const manager = role === "dos" || role === "school";

  function isParentView() {
    return role === "student"
      && (localStorage.getItem("accessug_parent_mode") === "true" || window.parentMode === true);
  }

  function notice(text, type) {
    const element = $("examScheduleNotice") || $("examRoleNotice");
    if (!element) return;
    element.textContent = text;
    element.className = "notice show " + (type || "info");
  }

  function findSchoolId() {
    return window.schoolId || window.school?.id || window.currentSchoolId
      || window.teacher?.school_id || window.student?.school_id
      || localStorage.getItem("accessug_school_id")
      || sessionStorage.getItem("accessug_staff_school_id");
  }

  function pageContainer() {
    return document.querySelector(".content") || document.querySelector("main") || document.body;
  }

  function ensureSurface() {
    if ($("examScheduleWorkspace")) return $("examScheduleWorkspace");
    const pageId = "exam-schedule";
    let page = $(pageId);
    if (!page) {
      page = document.createElement("section");
      page.id = pageId;
      page.className = "page";
      page.innerHTML = '<div class="hero"><div><h1>Exam Timetable &amp; Invigilation</h1><p>Class examinations, rooms, times, and supervising teachers.</p></div><div class="hero-actions"><button class="btn secondary" id="examRoleRefresh" type="button">Refresh Timetable</button></div></div><div class="notice" id="examRoleNotice"></div><div id="examRoleWorkspace"></div>';
      pageContainer().appendChild(page);
    }
    const nav = document.getElementById("sidebarNav");
    if (nav && !nav.querySelector('[data-page="exam-schedule"]')) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.page = pageId;
      button.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect height="18" rx="2" width="18" x="3" y="4"></rect><path d="M16 2v4M8 2v4M3 10h18"></path></svg></span>Exam Timetable';
      const anchor = nav.querySelector('[data-page="calendar"],[data-page="timetable"],[data-page="assessments"]');
      if (anchor) anchor.parentNode.insertBefore(button, anchor);
      else nav.appendChild(button);
      button.addEventListener("click", showPage);
    }
    window.pageTitles = window.pageTitles || window.titles || {};
    window.pageTitles[pageId] = role === "teacher" ? "My Invigilation" : role === "student" ? "My Exam Schedule" : role === "admin" ? "School Exam Overview" : "Exam Timetable & Invigilation";
    $("examRoleRefresh")?.addEventListener("click", load);
    return $("examRoleWorkspace");
  }

  function showPage() {
    const existing = document.querySelector(".page.active");
    if (existing?.id === "exam-schedule") return;
    if (typeof window.showPage === "function") window.showPage("exam-schedule");
    else {
      document.querySelectorAll(".page").forEach((page) => page.classList.remove("active"));
      $("exam-schedule")?.classList.add("active");
    }
  }

  function clsName(item) {
    return item?.classes?.name || [item?.classes?.level, item?.classes?.stream].filter(Boolean).join(" ") || "Class";
  }

  function teacherName(item) {
    const teacher = item?.teachers;
    return teacher?.full_name || [teacher?.first_name, teacher?.last_name].filter(Boolean).join(" ") || "Unassigned";
  }

  function timeText(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function selectedSessions() {
    return state.sessions.filter((item) => item.status !== "cancelled");
  }

  function buildSessionMarkup(item, canCancel) {
    const term = item.academic_terms?.name ? item.academic_terms.name + (item.academic_terms.academic_year ? " " + item.academic_terms.academic_year : "") : "Academic term";
    const supervisor = teacherName(item);
    return '<article class="exam-session-card"><div class="exam-session-main"><div class="exam-session-top"><strong>' + esc(item.title || item.subjects?.name || "Class examination") + '</strong><span class="exam-status ' + esc(item.status || "scheduled") + '">' + esc(item.status || "scheduled") + '</span></div><div class="exam-session-meta"><span><b>Class</b> ' + esc(clsName(item)) + '</span><span><b>Subject</b> ' + esc(item.subjects?.name || "—") + '</span><span><b>Term</b> ' + esc(term) + '</span><span><b>Room</b> ' + esc(item.room || "Not set") + '</span><span><b>Starts</b> ' + esc(timeText(item.starts_at)) + '</span><span><b>Ends</b> ' + esc(timeText(item.ends_at)) + '</span><span><b>Supervisor</b> ' + esc(supervisor) + '</span></div></div>' + (canCancel && item.status !== "cancelled" ? '<button class="btn small secondary exam-cancel" data-exam-cancel="' + esc(item.id) + '" type="button">Cancel</button>' : "") + '</article>';
  }

  function render() {
    const target = $("examScheduleWorkspace") || $("examRoleWorkspace");
    if (!target) return;
    const rows = selectedSessions();
    const isAdmin = role === "admin";
    const managerActions = manager && !isAdmin;
    const upcoming = rows.filter((item) => item.status === "scheduled" && new Date(item.starts_at).getTime() >= Date.now());
    if (role === "dos" && $("dosExamCount")) {
      $("dosExamCount").textContent = String(upcoming.length);
      $("dosSupervisedCount").textContent = String(upcoming.filter((item) => !!item.supervisor_teacher_id).length);
      window.dosContext = window.dosContext || {};
      window.dosContext.examSummary = { upcoming: upcoming.length, supervised: upcoming.filter((item) => !!item.supervisor_teacher_id).length };
      const preview = $("dosUpcomingExams");
      if (preview) preview.innerHTML = upcoming.length
        ? upcoming.slice(0, 5).map((item) => buildSessionMarkup(item, false)).join("")
        : '<div class="empty">No upcoming exam sessions.</div>';
    }
    let form = "";
    if (managerActions) {
      form = '<div class="card exam-form-card"><div class="card-head"><div><h3>Schedule an Examination</h3><div class="muted">Assign a class, subject, term, room, time, and supervising teacher.</div></div></div><form id="examScheduleForm" class="exam-form"><label>Class<select id="examClass" required><option value="">Select class</option></select></label><label>Subject<select id="examSubject" required><option value="">Select subject</option></select></label><label>Academic Term<select id="examTerm" required><option value="">Select term</option></select></label><label>Supervising Teacher<select id="examSupervisor" required><option value="">Select teacher</option></select></label><label>Examination Room<input id="examRoom" required maxlength="120" placeholder="e.g. Main Hall"/></label><label>Start Date &amp; Time<input id="examStartsAt" type="datetime-local" required/></label><label>End Date &amp; Time<input id="examEndsAt" type="datetime-local" required/></label><label>Exam Title<input id="examTitle" maxlength="160" placeholder="Optional (defaults to subject)"/></label><button class="btn" type="submit">Publish Exam Session</button></form></div>';
    }
    const rowsMarkup = rows.length ? rows.map((item) => buildSessionMarkup(item, managerActions)).join("") : '<div class="empty">No exam sessions are scheduled.</div>';
    target.innerHTML = form + '<div class="card"><div class="card-head"><div><h3>' + (role === "teacher" ? "Assigned Invigilation" : role === "student" ? "Student Exam Schedule" : role === "admin" ? "School Exam Overview" : "Published Exam Sessions") + '</h3><div class="muted">' + (role === "teacher" ? "Sessions assigned to you as the supervising teacher." : role === "student" ? "Examinations scheduled for the selected student's class." : role === "admin" ? "Read-only overview across schools." : "Review scheduled sessions and supervisor assignments.") + '</div></div></div><div class="exam-session-list">' + rowsMarkup + '</div></div>';
    if (managerActions) {
      fillOptions();
      $("examScheduleForm").addEventListener("submit", createSession);
      $("examClass").addEventListener("change", fillSubjects);
    }
    target.querySelectorAll("[data-exam-cancel]").forEach((button) => button.addEventListener("click", () => cancelSession(button.dataset.examCancel)));
  }

  function fillSelect(id, rows, label) {
    const select = $(id);
    if (!select) return;
    const initial = select.options[0]?.outerHTML || '<option value="">Select</option>';
    select.innerHTML = initial + rows.map((item) => '<option value="' + esc(item.id) + '">' + esc(label(item)) + '</option>').join("");
  }

  function fillOptions() {
    fillSelect("examClass", state.classes, (item) => item.name || [item.level, item.stream].filter(Boolean).join(" "));
    fillSelect("examTerm", state.terms, (item) => (item.name || "Term") + (item.academic_year ? " " + item.academic_year : ""));
    fillSelect("examSupervisor", state.teachers, (item) => item.full_name || [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email || "Teacher");
    fillSubjects();
  }

  function fillSubjects() {
    const classId = $("examClass")?.value;
    const links = state.subjects.filter((item) => !item.class_id || item.class_id === classId);
    fillSelect("examSubject", links, (item) => item.name || "Subject");
  }

  async function loadOptions() {
    const [classes, terms, teachers, links, subjects] = await Promise.all([
      client().from("classes").select("id,name,level,stream").eq("school_id", state.schoolId).order("name"),
      client().from("academic_terms").select("id,name,academic_year,status,is_current").eq("school_id", state.schoolId).order("academic_year", { ascending: false }).order("term_number", { ascending: false }),
      client().from("teachers").select("id,first_name,last_name,email,status").eq("school_id", state.schoolId).order("first_name"),
      client().from("school_subjects").select("class_id,subject_id").eq("school_id", state.schoolId).eq("active", true),
      client().from("subjects").select("id,name").eq("active", true).order("name")
    ]);
    for (const result of [classes, terms, teachers, links, subjects]) {
      if (result.error) throw new Error(result.error.message);
    }
    const subjectById = new Map((subjects.data || []).map((item) => [item.id, item]));
    state.classes = classes.data || [];
    state.terms = terms.data || [];
    state.teachers = (teachers.data || []).filter((item) => !item.status || ["active", "current"].includes(String(item.status).toLowerCase()));
    state.subjects = (links.data || []).map((link) => ({ ...link, ...(subjectById.get(link.subject_id) || {}) })).filter((item) => item.id);
  }

  async function resolveActorFilter() {
    const auth = await client().auth.getUser();
    if (auth.error) throw new Error(auth.error.message);
    const uid = auth.data.user?.id;
    if (!uid) throw new Error("Please sign in again to view exam sessions.");
    if (role === "teacher") {
      const result = await client().from("teachers").select("id,school_id").or("auth_user_id.eq." + uid + ",user_id.eq." + uid).limit(1).maybeSingle();
      if (result.error) throw new Error(result.error.message);
      if (!result.data) throw new Error("No teacher profile is linked to this account.");
      return { schoolId: result.data.school_id, teacherId: result.data.id };
    }
    if (role === "student") {
      let student = null;
      const cachedId = localStorage.getItem("accessug_student_id");
      if (isParentView() && cachedId) {
        const linked = await client().from("students").select("id,school_id,class_id,class_level").eq("id", cachedId).maybeSingle();
        if (linked.error) throw new Error(linked.error.message);
        student = linked.data;
      } else {
        const result = await client().from("students").select("id,school_id,class_id,class_level").or("auth_user_id.eq." + uid + ",user_id.eq." + uid).limit(1).maybeSingle();
        if (result.error) throw new Error(result.error.message);
        student = result.data;
        if (!student && cachedId) {
          const cached = await client().from("students").select("id,school_id,class_id,class_level").eq("id", cachedId).maybeSingle();
          if (cached.error) throw new Error(cached.error.message);
          student = cached.data;
        }
      }
      if (!student) throw new Error("No student profile is linked to this account.");
      const schoolId = student.school_id;
      let classId = student.class_id;
      if (!classId && student.class_level) {
        const classes = await client().from("classes").select("id,name,level,stream").eq("school_id", schoolId);
        if (classes.error) throw new Error(classes.error.message);
        const legacyName = String(student.class_level).trim().toLowerCase();
        const match = (classes.data || []).find((item) => [item.name, item.level, [item.level, item.stream].filter(Boolean).join(" ")].some((value) => String(value || "").trim().toLowerCase() === legacyName));
        classId = match?.id || null;
      }
      if (!classId) throw new Error("Your student profile is not linked to a class.");
      return { schoolId, studentId: student.id, classId };
    }
    let schoolId = findSchoolId();
    if (!schoolId && role === "school") {
      const result = await client().from("schools").select("id").or("owner_user_id.eq." + uid + ",created_by.eq." + uid).limit(1).maybeSingle();
      if (result.error) throw new Error(result.error.message);
      schoolId = result.data?.id;
    }
    return { schoolId };
  }

  async function load() {
    const target = ensureSurface();
    if (!target || !client()) return;
    target.innerHTML = '<div class="card"><div class="empty">Loading exam timetable…</div></div>';
    try {
      const actor = await resolveActorFilter();
      state.schoolId = actor.schoolId || state.schoolId;
      if (manager && !state.schoolId) throw new Error("Your school could not be determined.");
      if (manager) await loadOptions();
      let query = client().from("exam_sessions").select("id,school_id,title,class_id,subject_id,term_id,supervisor_teacher_id,room,starts_at,ends_at,status,created_at,classes(name,level,stream),subjects(name),teachers(first_name,last_name),academic_terms(name,academic_year),schools(name)").order("starts_at", { ascending: true });
      if (role !== "admin") query = query.eq("school_id", state.schoolId);
      if (role === "teacher") query = query.eq("supervisor_teacher_id", actor.teacherId);
      if (role === "student") query = query.eq("class_id", actor.classId);
      const result = await query.limit(500);
      if (result.error) throw new Error(result.error.message);
      state.sessions = result.data || [];
      render();
      if (role === "admin") {
        const target = $("examScheduleWorkspace") || $("examRoleWorkspace");
        target.querySelectorAll(".exam-session-card").forEach((card, index) => {
          const item = selectedSessions()[index];
          if (item?.schools?.name) {
            const schoolTag = document.createElement("span");
            schoolTag.className = "exam-school-tag";
            schoolTag.textContent = item.schools.name;
            card.querySelector(".exam-session-top")?.appendChild(schoolTag);
          }
        });
      }
    } catch (error) {
      target.innerHTML = '<div class="card"><div class="empty">Could not load exam sessions: ' + esc(error.message) + '</div></div>';
      notice("Exam timetable unavailable. Check your account access and database migration.", "err");
    }
  }

  async function createSession(event) {
    event.preventDefault();
    if (state.busy) return;
    const start = new Date($("examStartsAt").value);
    const end = new Date($("examEndsAt").value);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      notice("The exam end time must be after its start time.", "err");
      return;
    }
    const subject = state.subjects.find((item) => item.id === $("examSubject").value);
    if (!subject || !state.classes.some((item) => item.id === $("examClass").value)) {
      notice("Select a class and one of its assigned subjects.", "err");
      return;
    }
    if (!state.teachers.some((item) => item.id === $("examSupervisor").value)) {
      notice("Assign a supervising teacher before publishing this exam.", "err");
      return;
    }
    state.busy = true;
    const button = $("examScheduleForm").querySelector('[type="submit"]');
    button.disabled = true;
    const user = await client().auth.getUser();
    const result = await client().from("exam_sessions").insert({
      school_id: state.schoolId,
      class_id: $("examClass").value,
      subject_id: subject.id,
      term_id: $("examTerm").value,
      supervisor_teacher_id: $("examSupervisor").value || null,
      title: $("examTitle").value.trim() || subject.name,
      room: $("examRoom").value.trim(),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: "scheduled",
      created_by: user.data.user?.id || null
    });
    state.busy = false;
    button.disabled = false;
    if (result.error) {
      notice("Could not publish exam session: " + result.error.message, "err");
      return;
    }
    $("examScheduleForm").reset();
    notice("Exam session published to the school timetable.", "ok");
    await load();
  }

  async function cancelSession(id) {
    if (state.busy || !window.confirm("Cancel this exam session? It will remain visible as cancelled.")) return;
    state.busy = true;
    const result = await client().from("exam_sessions").update({ status: "cancelled" }).eq("id", id).eq("school_id", state.schoolId);
    state.busy = false;
    if (result.error) {
      notice("Could not cancel exam session: " + result.error.message, "err");
      return;
    }
    notice("Exam session cancelled.", "ok");
    await load();
  }

  function injectStyles() {
    if ($("examScheduleCss")) return;
    const style = document.createElement("style");
    style.id = "examScheduleCss";
    style.textContent = ".exam-form-card{margin-bottom:16px}.exam-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.exam-form label{display:grid;gap:5px;font-weight:700;font-size:12px}.exam-form input,.exam-form select{width:100%;min-width:0;padding:10px 11px;border:1px solid var(--input-border,#cbd5e1);border-radius:10px;background:var(--input-bg,#fff);color:var(--text,#0f172a)}.exam-form button{align-self:end}.exam-session-list{display:grid;gap:10px}.exam-session-card{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:14px;border:1px solid var(--line,#d8e2ef);border-radius:12px;background:var(--surface-2,#f8fafd)}.exam-session-main{min-width:0;flex:1}.exam-session-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px}.exam-session-top strong{font-size:15px}.exam-status,.exam-school-tag{display:inline-flex;align-items:center;padding:3px 8px;border-radius:999px;background:#dbeafe;color:#1d4ed8;font-size:11px;font-weight:800;text-transform:capitalize}.exam-status.cancelled{background:#fee2e2;color:#991b1b}.exam-status.completed{background:#dcfce7;color:#166534}.exam-school-tag{background:#ede9fe;color:#5b21b6}.exam-session-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;color:var(--muted,#475569);font-size:12px}.exam-session-meta b{color:var(--text,#0f172a);margin-right:4px}.exam-cancel{flex:none}.exam-session-card .btn:disabled{opacity:.55}@media(max-width:700px){.exam-form{grid-template-columns:1fr}.exam-session-card{display:block}.exam-cancel{margin-top:12px}.exam-session-meta{grid-template-columns:1fr}}";
    document.head.appendChild(style);
  }

  injectStyles();
  window.loadExamSchedule = load;
  if (role !== "dos") ensureSurface();
  if (role !== "dos") {
    window.setTimeout(() => {
      if (role === "teacher" || role === "student" || role === "admin" || role === "school") load();
    }, 500);
  }
})();
