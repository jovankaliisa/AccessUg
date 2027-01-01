(function () {
  "use strict";

  const SUPABASE_URL = "https://iotmozwesvmieqvsonov.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_4dKiWSMcl6wCe5Nn6m0mcQ_Vi8HiSZZ";
  const ROLE_LABEL = "Director of Studies";
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
  const initials = (value) => String(value || "D").trim().split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "D";
  const today = () => new Date().toISOString().slice(0, 10);
  const client = window.AccessOffline.wrapClient(window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: window.AccessOffline.fetch }
  }));
  const defaults = { mode: "light", primary: "#0b3d82", sidebar: "#061a38", font: '"DM Sans",system-ui,-apple-system,sans-serif', radius: "14px" };
  const titles = {
    home: "Director of Studies Dashboard",
    "access-ai": "Access AI",
    inbox: "Staff Inbox",
    "mc-inbox": "Staff Inbox",
    "mc-contacts": "School Contacts",
    messages: "School Messages",
    "exam-schedule": "Exam Timetable & Invigilation",
    calendar: "Official School Calendar",
    reports: "Report an Issue",
    equipment: "Equipment Request",
    profile: "My Profile & Account Security",
    appearance: "Appearance Studio"
  };
  let session = null;
  let authUser = null;
  let staffMember = null;
  let school = null;
  let schoolId = null;
  let classes = [];
  let terms = [];

  window.supabaseClient = client;
  window.accessUgSupabaseClient = client;
  window.pageTitles = titles;

  function showNotice(id, text, kind) {
    const element = $(id);
    if (!element) return;
    element.textContent = text;
    element.className = "notice show " + (kind || "info");
  }

  function clearNotice(id) {
    const element = $(id);
    if (element) element.className = "notice";
  }

  function toast(text) {
    let element = $("dosToast");
    if (!element) {
      element = document.createElement("div");
      element.id = "dosToast";
      element.className = "toast";
      document.body.appendChild(element);
    }
    element.textContent = text;
    element.classList.add("show");
    window.setTimeout(() => element.classList.remove("show"), 3000);
  }

  function appearanceKey() {
    return "accessug_dos_appearance_" + (authUser?.id || "default");
  }

  function savedAppearance() {
    try {
      return JSON.parse(localStorage.getItem(appearanceKey()) || "{}") || {};
    } catch {
      return {};
    }
  }

  function applyAppearance(config) {
    const value = { ...defaults, ...config };
    document.documentElement.classList.toggle("theme-dark", value.mode === "dark");
    document.documentElement.style.setProperty("--navy2", value.primary);
    document.documentElement.style.setProperty("--blue", value.primary);
    document.documentElement.style.setProperty("--navy", value.sidebar);
    document.documentElement.style.setProperty("--sidebar-bg", `linear-gradient(180deg, ${value.sidebar}, ${value.primary})`);
    document.documentElement.style.setProperty("--font-sans", value.font);
    document.documentElement.style.setProperty("--radius", value.radius);
    if (value.mode === "light") document.documentElement.style.setProperty("--accent", value.primary);
    if ($("uiPrimaryColor")) $("uiPrimaryColor").value = value.primary;
    if ($("uiSidebarColor")) $("uiSidebarColor").value = value.sidebar;
    if ($("uiFontFamily")) $("uiFontFamily").value = value.font;
    if ($("uiRadius")) $("uiRadius").value = value.radius;
    document.querySelectorAll("[data-ui-mode]").forEach((button) => button.classList.toggle("active", button.dataset.uiMode === value.mode));
  }

  function saveAppearance(patch) {
    const value = { ...defaults, ...savedAppearance(), ...patch };
    try {
      localStorage.setItem(appearanceKey(), JSON.stringify(value));
    } catch (error) {
      showNotice("profilePageNotice", "Appearance could not be saved in this browser: " + error.message, "err");
      return;
    }
    applyAppearance(value);
  }

  function showPage(id) {
    const target = $(id);
    if (!target) return;
    document.querySelectorAll(".page").forEach((page) => page.classList.remove("active"));
    target.classList.add("active");
    document.querySelectorAll("[data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === id));
    if ($("pageTitle")) $("pageTitle").textContent = titles[id] || ROLE_LABEL;
    $("sidebar")?.classList.remove("open");
    $("mobileScrim")?.classList.remove("show");
    if (id === "exam-schedule") window.loadExamSchedule?.();
    if (id === "calendar") loadCalendar();
    if (id === "reports") loadReports();
    if (id === "profile") syncProfile();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  window.showPage = showPage;

  function bindNavigation() {
    document.querySelectorAll("#sidebarNav [data-page]").forEach((button) => {
      button.addEventListener("click", () => showPage(button.dataset.page));
    });
    document.querySelectorAll("[data-go]").forEach((button) => {
      const navigate = () => showPage(button.dataset.go);
      button.addEventListener("click", navigate);
      button.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate();
        }
      });
    });
    $("menuBtn")?.addEventListener("click", () => {
      $("sidebar")?.classList.toggle("open");
      $("mobileScrim")?.classList.toggle("show");
    });
    $("mobileScrim")?.addEventListener("click", () => {
      $("sidebar")?.classList.remove("open");
      $("mobileScrim")?.classList.remove("show");
    });
    $("navSearchInput")?.addEventListener("input", (event) => {
      const query = event.target.value.trim().toLowerCase();
      document.querySelectorAll("#sidebarNav [data-page]").forEach((button) => {
        button.style.display = !query || button.textContent.toLowerCase().includes(query) ? "" : "none";
      });
    });
    $("themeQuickToggle")?.addEventListener("click", () => {
      saveAppearance({ mode: savedAppearance().mode === "dark" ? "light" : "dark" });
    });
    document.querySelectorAll("[data-ui-mode]").forEach((button) => button.addEventListener("click", () => saveAppearance({ mode: button.dataset.uiMode })));
    document.querySelectorAll("[data-ui-preset]").forEach((button) => button.addEventListener("click", () => saveAppearance({ primary: button.dataset.uiPreset, sidebar: button.dataset.uiSidebar || defaults.sidebar })));
    $("uiSaveAppearanceBtn")?.addEventListener("click", () => saveAppearance({
      primary: $("uiPrimaryColor").value || defaults.primary,
      sidebar: $("uiSidebarColor").value || defaults.sidebar,
      font: $("uiFontFamily").value || defaults.font,
      radius: $("uiRadius").value || defaults.radius
    }));
    $("uiResetAppearanceBtn")?.addEventListener("click", () => {
      localStorage.removeItem(appearanceKey());
      applyAppearance(defaults);
    });
  }

  function setIdentity() {
    const name = staffMember.full_name || [staffMember.first_name, staffMember.last_name].filter(Boolean).join(" ") || authUser.email || ROLE_LABEL;
    const email = staffMember.email || authUser.email || "—";
    const badge = initials(name);
    $("welcome").textContent = "Welcome, " + name.split(/\s+/)[0];
    $("staffDisplayName").textContent = name;
    $("staffRoleLine").textContent = "Role: " + ROLE_LABEL;
    $("staffSchoolLine").textContent = "School: " + (school.name || "School");
    $("staffEmailLine").textContent = "Email: " + email;
    $("staffDeptLine").textContent = "Department: " + (staffMember.department || "Academics");
    $("profileAvatar").textContent = badge;
    $("profilePageAvatar").textContent = badge;
    $("profilePageDisplayName").textContent = name;
    $("profilePageReadName").textContent = name;
    $("profilePageReadDept").textContent = staffMember.department || "Academics";
    $("profilePageEmail").textContent = email;
    $("profilePageSchool").textContent = school.name || "School";
    $("dosSchoolBadge").textContent = school.name || "School";
    if (school.logo_url) {
      $("brandLogoMark").innerHTML = '<img alt="" src="' + esc(school.logo_url) + '" style="width:100%;height:100%;object-fit:contain;border-radius:inherit">';
    } else {
      $("brandLogoMark").textContent = initials(school.name || "AU");
    }
    window.dosContext = {
      staff: { name, email, role: ROLE_LABEL },
      school: { id: schoolId, name: school.name || "School", school_type: school.school_type || "" },
      classes: [],
      academicTerms: [],
      examSummary: { upcoming: 0, supervised: 0 }
    };
  }

  async function loadAcademicOverview() {
    const [classResult, termResult] = await Promise.all([
      client.from("classes").select("id,name,level,stream,status,academic_year").eq("school_id", schoolId).order("name"),
      client.from("academic_terms").select("id,name,academic_year,term_number,start_date,end_date,status,is_current").eq("school_id", schoolId).order("academic_year", { ascending: false }).order("term_number", { ascending: false })
    ]);
    if (classResult.error) throw new Error("Could not load classes: " + classResult.error.message);
    if (termResult.error) throw new Error("Could not load academic terms: " + termResult.error.message);
    classes = classResult.data || [];
    terms = termResult.data || [];
    const activeClasses = classes.filter((item) => !item.status || ["active", "open"].includes(String(item.status).toLowerCase()));
    $("dosClassCount").textContent = String(activeClasses.length);
    const currentTerm = terms.find((item) => item.is_current || String(item.status || "").toLowerCase() === "current") || terms[0];
    $("dosTermName").textContent = currentTerm?.name || "Not set";
    $("dosTermYear").textContent = currentTerm?.academic_year ? "Academic year " + currentTerm.academic_year : "Academic term";
    window.dosContext.classes = activeClasses.map((item) => ({
      id: item.id,
      name: item.name || [item.level, item.stream].filter(Boolean).join(" ")
    }));
    window.dosContext.academicTerms = terms.map((item) => ({
      name: item.name,
      academic_year: item.academic_year,
      start_date: item.start_date,
      end_date: item.end_date,
      status: item.status
    }));
    return { classes: activeClasses, currentTerm };
  }

  function renderCalendar(rows) {
    const wrap = $("dosCalendarEvents");
    if (!wrap) return;
    if (!rows.length) {
      wrap.innerHTML = '<div class="empty">No upcoming school events have been published.</div>';
      return;
    }
    wrap.innerHTML = rows.map((item) => {
      const date = String(item.event_date || "").slice(0, 10);
      return '<div class="notice-row"><div class="notice-main"><strong>' + esc(item.title || "School event") + '</strong><p>' + esc(item.description || item.category || "Official school event") + '</p><div class="notice-meta font-mono">' + esc(date) + '</div></div></div>';
    }).join("");
  }

  async function loadCalendar() {
    const wrap = $("dosCalendarEvents");
    if (!wrap || !schoolId) return;
    wrap.innerHTML = '<div class="empty">Loading school calendar…</div>';
    const result = await client.from("school_calendar_events").select("id,title,event_date,category,description").eq("school_id", schoolId).gte("event_date", today()).order("event_date", { ascending: true }).limit(80);
    if (result.error) {
      wrap.innerHTML = '<div class="empty">Could not load the school calendar: ' + esc(result.error.message) + '</div>';
      return;
    }
    renderCalendar(result.data || []);
  }

  function renderReports(rows) {
    const wrap = $("dosReportsList");
    if (!wrap) return;
    if (!rows.length) {
      wrap.innerHTML = '<div class="empty">No reports submitted yet.</div>';
      return;
    }
    wrap.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Type</th><th>Subject</th><th>Status</th><th>Details</th></tr></thead><tbody>' + rows.map((item) => (
      '<tr><td class="font-mono">' + esc(String(item.created_at || "").slice(0, 10)) + '</td><td>' + esc(String(item.report_type || "other").replace(/_/g, " ")) + '</td><td>' + esc(item.subject || "—") + '</td><td><span class="badge neutral">' + esc(item.status || "open") + '</span></td><td>' + esc(item.description || "—") + '</td></tr>'
    )).join("") + "</tbody></table></div>";
  }

  async function loadReports() {
    const wrap = $("dosReportsList");
    if (!wrap || !schoolId) return;
    wrap.innerHTML = '<div class="empty">Loading reports…</div>';
    const result = await client.from("reports").select("created_at,report_type,subject,status,description").eq("school_id", schoolId).eq("reported_by", staffMember.id || authUser.id).order("created_at", { ascending: false }).limit(100);
    if (result.error) {
      wrap.innerHTML = '<div class="empty">Could not load reports: ' + esc(result.error.message) + '</div>';
      return;
    }
    renderReports(result.data || []);
  }

  function syncProfile() {
    if (!staffMember || !school || !authUser) return;
    $("profilePageDisplayName").textContent = staffMember.full_name || authUser.email || ROLE_LABEL;
    $("profilePageEmail").textContent = staffMember.email || authUser.email || "—";
    $("profilePageSchool").textContent = school.name || "School";
  }

  async function submitReport(event) {
    event.preventDefault();
    const subject = $("dosReportSubject").value.trim();
    const description = $("dosReportDescription").value.trim();
    if (!subject || !description) {
      showNotice("dosReportNotice", "Add a subject and describe the issue before sending.", "err");
      return;
    }
    const button = $("dosReportForm").querySelector('[type="submit"]');
    button.disabled = true;
    const result = await client.from("reports").insert({
      school_id: schoolId,
      reported_by: staffMember.id || authUser.id,
      report_type: $("dosReportType").value,
      subject,
      description,
      status: "open",
      reporter_type: "staff"
    });
    button.disabled = false;
    if (result.error) {
      showNotice("dosReportNotice", "Could not submit report: " + result.error.message, "err");
      return;
    }
    $("dosReportForm").reset();
    showNotice("dosReportNotice", "Report submitted to school administration.", "ok");
    await loadReports();
  }

  async function updatePassword() {
    const password = $("pageNewPassword").value;
    if (password.length < 8) {
      showNotice("profilePageNotice", "Use a password with at least 8 characters.", "err");
      return;
    }
    if (password !== $("pageConfirmPassword").value) {
      showNotice("profilePageNotice", "The passwords do not match.", "err");
      return;
    }
    const result = await client.auth.updateUser({ password });
    if (result.error) {
      showNotice("profilePageNotice", "Could not update password: " + result.error.message, "err");
      return;
    }
    $("pageNewPassword").value = "";
    $("pageConfirmPassword").value = "";
    showNotice("profilePageNotice", "Password updated successfully.", "ok");
  }

  async function refreshWorkspace() {
    if (!schoolId) return;
    clearNotice("homeNotice");
    try {
      await loadAcademicOverview();
      await window.loadExamSchedule?.();
      await loadCalendar();
      await loadReports();
    } catch (error) {
      showNotice("homeNotice", error.message, "err");
    }
  }
  window.refreshDosWorkspace = refreshWorkspace;

  function accountGuard(message) {
    let guard = $("dosAccountGuard");
    if (!guard) {
      guard = document.createElement("div");
      guard.id = "dosAccountGuard";
      guard.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:#061a38;color:#fff;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui,sans-serif";
      guard.innerHTML = '<div style="max-width:430px"><h2 style="color:#fff">Director of Studies access required</h2><p id="dosGuardMessage" style="color:#c4d6f5;line-height:1.6"></p><button id="dosGuardSignout" type="button" style="padding:12px 20px;border-radius:12px;border:1px solid #fff;background:none;color:#fff;font-weight:700;margin:6px">Sign out</button></div>';
      document.body.appendChild(guard);
      $("dosGuardSignout").addEventListener("click", async () => {
        await client.auth.signOut();
        location.replace("./index.html");
      });
    }
    $("dosGuardMessage").textContent = message;
  }

  async function init() {
    window.AccessOffline.initBanner({ context: "dashboard" });
    bindNavigation();
    applyAppearance({ ...defaults, ...savedAppearance() });
    $("dosExamRefresh")?.addEventListener("click", () => window.loadExamSchedule?.());
    $("dosCalendarRefresh")?.addEventListener("click", loadCalendar);
    $("dashSyncBtn")?.addEventListener("click", refreshWorkspace);
    $("dosReportForm")?.addEventListener("submit", submitReport);
    $("pageChangePasswordBtn")?.addEventListener("click", updatePassword);
    $("bellBtn")?.addEventListener("click", () => showPage("inbox"));
    $("logoutBtn")?.addEventListener("click", async () => {
      await client.auth.signOut();
      location.replace("./index.html");
    });

    const sessionResult = await client.auth.getSession();
    if (sessionResult.error) {
      accountGuard("Could not verify your session: " + sessionResult.error.message);
      return;
    }
    session = sessionResult.data.session;
    authUser = session?.user || null;
    if (!authUser) {
      location.replace("./index.html");
      return;
    }
    window.authUser = authUser;

    let staffResult = await client.from("staff").select("*").eq("user_id", authUser.id).maybeSingle();
    if (staffResult.error) {
      accountGuard("Could not verify your staff profile: " + staffResult.error.message);
      return;
    }
    if (!staffResult.data && authUser.email) {
      const storedSchoolId = localStorage.getItem("accessug_school_id") || sessionStorage.getItem("accessug_staff_school_id");
      if (!storedSchoolId) {
        accountGuard("No staff profile is linked to this login. Ask your school administrator to check the staff account.");
        return;
      }
      staffResult = await client.from("staff").select("*").eq("school_id", storedSchoolId).ilike("email", authUser.email).maybeSingle();
    }
    staffMember = staffResult.data;
    if (!staffMember) {
      accountGuard("No staff profile is linked to this login. Ask your school administrator to check the staff account.");
      return;
    }
    const role = String(staffMember.staff_role || staffMember.role || "").trim().toLowerCase().replace(/[-_]+/g, " ");
    if (!["director of studies", "dos", "director studies"].includes(role)) {
      accountGuard("This account is registered as " + (staffMember.staff_role || staffMember.role || "staff") + ", not Director of Studies.");
      return;
    }
    schoolId = staffMember.school_id;
    if (!schoolId) {
      accountGuard("Your staff profile is not linked to a school.");
      return;
    }
    const schoolResult = await client.from("schools").select("id,name,school_type,logo_url").eq("id", schoolId).maybeSingle();
    if (schoolResult.error || !schoolResult.data) {
      accountGuard("Could not load your school profile" + (schoolResult.error ? ": " + schoolResult.error.message : "."));
      return;
    }
    school = schoolResult.data;
    window.staffMember = staffMember;
    window.school = school;
    window.schoolId = schoolId;
    setIdentity();
    await refreshWorkspace();
    document.querySelectorAll(".page.active").forEach((page) => {
      if (page.id === "home") $("pageTitle").textContent = titles.home;
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init().catch((error) => accountGuard(error.message)));
  else init().catch((error) => accountGuard(error.message));
})();
