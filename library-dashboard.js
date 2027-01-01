(function () {
  "use strict";

  const SUPABASE_URL = "https://iotmozwesvmieqvsonov.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_4dKiWSMcl6wCe5Nn6m0mcQ_Vi8HiSZZ";
  const ROLE_LABEL = "Librarian";
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
  const today = () => {
    const date = new Date();
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  };
  const client = window.AccessOffline.wrapClient(window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: window.AccessOffline.fetch }
  }));
  const defaults = { mode: "light", primary: "#0b3d82", sidebar: "#061a38", font: '"DM Sans",system-ui,-apple-system,sans-serif', radius: "14px" };
  const titles = {
    home: "Librarian Dashboard", catalogue: "Book Catalogue", circulation: "Circulation Desk",
    loans: "Active Loans", overdue: "Overdue Follow-up", inventory: "Stock & Lost Copies",
    borrowers: "Borrower Directory", reports: "Library Reports", "access-ai": "Access AI",
    inbox: "Staff Inbox", "mc-inbox": "Staff Inbox", "mc-contacts": "School Contacts",
    messages: "School Messages", profile: "My Profile & Account Security", appearance: "Appearance Studio"
  };
  let authUser = null;
  let staffMember = null;
  let school = null;
  let schoolId = null;
  let books = [];
  let loans = [];
  let students = [];
  let teachers = [];
  let busy = false;

  window.supabaseClient = client;
  window.accessUgSupabaseClient = client;
  window.pageTitles = titles;

  function notice(id, text, kind) {
    const element = $(id);
    if (!element) return;
    element.textContent = text;
    element.className = "notice show " + (kind || "info");
  }

  function clearNotice(id) {
    if ($(id)) $(id).className = "notice";
  }

  function availability(book) {
    return Math.max(0, Number(book.total_copies || 0) - Number(book.out_copies || 0) - Number(book.lost_copies || 0));
  }

  function openQty(loan) {
    return Math.max(0, Number(loan.qty || 0) - Number(loan.returned_qty || 0) - Number(loan.lost_qty || 0));
  }

  function isOverdue(loan) {
    return openQty(loan) > 0 && loan.due_on && loan.due_on < today();
  }

  function borrowerName(type, id) {
    const rows = type === "student" ? students : teachers;
    const row = rows.find((item) => item.id === id);
    return row ? [row.first_name, row.last_name].filter(Boolean).join(" ") || row.email || "Borrower" : "Borrower";
  }

  function escapeCsv(value) {
    return '"' + String(value ?? "").replace(/"/g, '""') + '"';
  }

  function downloadCsv(name, headers, rows) {
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  function savedAppearance() {
    try { return JSON.parse(localStorage.getItem("accessug_librarian_appearance_" + (authUser?.id || "default")) || "{}") || {}; }
    catch { return {}; }
  }

  function applyAppearance(patch) {
    const value = { ...defaults, ...patch };
    document.documentElement.classList.toggle("theme-dark", value.mode === "dark");
    document.documentElement.style.setProperty("--navy2", value.primary);
    document.documentElement.style.setProperty("--blue", value.primary);
    document.documentElement.style.setProperty("--navy", value.sidebar);
    document.documentElement.style.setProperty("--sidebar-bg", `linear-gradient(180deg, ${value.sidebar}, ${value.primary})`);
    document.documentElement.style.setProperty("--font-sans", value.font);
    document.documentElement.style.setProperty("--radius", value.radius);
    document.querySelectorAll("[data-ui-mode]").forEach((button) => button.classList.toggle("active", button.dataset.uiMode === value.mode));
    if ($("uiPrimaryColor")) $("uiPrimaryColor").value = value.primary;
    if ($("uiSidebarColor")) $("uiSidebarColor").value = value.sidebar;
    if ($("uiFontFamily")) $("uiFontFamily").value = value.font;
    if ($("uiRadius")) $("uiRadius").value = value.radius;
  }

  function saveAppearance(patch) {
    try {
      localStorage.setItem("accessug_librarian_appearance_" + (authUser?.id || "default"), JSON.stringify({ ...defaults, ...savedAppearance(), ...patch }));
      applyAppearance({ ...savedAppearance(), ...patch });
    } catch (error) {
      notice("profileNotice", "Appearance could not be saved: " + error.message, "err");
    }
  }

  function showPage(id) {
    const page = $(id);
    if (!page) return;
    document.querySelectorAll(".page").forEach((item) => item.classList.remove("active"));
    page.classList.add("active");
    document.querySelectorAll("#sidebarNav [data-page]").forEach((button) => button.classList.toggle("active", button.dataset.page === id));
    if ($("pageTitle")) $("pageTitle").textContent = titles[id] || ROLE_LABEL;
    $("sidebar")?.classList.remove("open");
    $("mobileScrim")?.classList.remove("show");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  window.showPage = showPage;

  function accountGuard(message) {
    let guard = $("libraryAccountGuard");
    if (!guard) {
      guard = document.createElement("div");
      guard.id = "libraryAccountGuard";
      guard.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:#061a38;color:#fff;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui,sans-serif";
      guard.innerHTML = '<div style="max-width:430px"><h2 style="color:#fff">Librarian access required</h2><p id="libraryGuardMessage" style="color:#c4d6f5;line-height:1.6"></p><button id="libraryGuardSignout" type="button" style="padding:12px 20px;border-radius:12px;border:1px solid #fff;background:none;color:#fff;font-weight:700;margin:6px">Sign out</button></div>';
      document.body.appendChild(guard);
      $("libraryGuardSignout").addEventListener("click", async () => {
        await client.auth.signOut();
        location.replace("./index.html");
      });
    }
    $("libraryGuardMessage").textContent = message;
  }

  function showAccessError(error) {
    const text = error?.message || String(error);
    ["libraryNotice", "catalogueNotice", "circulationNotice", "inventoryNotice"].forEach((id) => {
      if ($(id)) notice(id, text, "err");
    });
  }

  async function loadData() {
    const [context, bookResult, loanResult, studentResult, teacherResult] = await Promise.all([
      client.rpc("library_context"),
      client.from("library_books").select("id,school_id,title,subject,class_level,author,category,shelf,total_copies,replacement_cost,out_copies,lost_copies,created_at").eq("school_id", schoolId).order("title"),
      client.from("library_loans").select("id,school_id,book_id,borrower_type,borrower_id,borrower_name,qty,returned_qty,lost_qty,issued_on,due_on,note,closed_on").eq("school_id", schoolId).order("issued_on", { ascending: false }).limit(2000),
      client.from("students").select("id,first_name,last_name,class_level").eq("school_id", schoolId).order("first_name").limit(5000),
      client.from("teachers").select("id,first_name,last_name,email,status").eq("school_id", schoolId).order("first_name").limit(2000)
    ]);
    for (const result of [context, bookResult, loanResult, studentResult, teacherResult]) {
      if (result.error) throw new Error(result.error.message);
    }
    const libraryContext = context.data || {};
    if (libraryContext.school_id && libraryContext.school_id !== schoolId) throw new Error("Library access is limited to your assigned school.");
    if (libraryContext.allowed === false) throw new Error("Your school account does not have permission to manage the library.");
    books = bookResult.data || [];
    loans = loanResult.data || [];
    students = studentResult.data || [];
    teachers = (teacherResult.data || []).filter((row) => !row.status || ["active", "current"].includes(String(row.status).toLowerCase()));
    window.librarianContext = {
      staff: { name: staffMember.full_name || [staffMember.first_name, staffMember.last_name].filter(Boolean).join(" ") || authUser.email, email: authUser.email },
      school: { name: school.name || "School", school_type: school.school_type || "" },
      librarySummary: {
        catalogueTitles: books.length,
        copiesAvailable: books.reduce((total, item) => total + availability(item), 0),
        activeLoans: loans.filter((item) => openQty(item) > 0).length,
        overdueLoans: loans.filter(isOverdue).length
      }
    };
    render();
  }

  function buildBookForm() {
    const section = $("catalogue");
    const card = document.createElement("div");
    card.className = "card";
    card.id = "bookEditorCard";
    card.hidden = true;
    card.innerHTML = '<div class="card-head"><div><h3 id="bookEditorTitle">Add a Book</h3><div class="muted">Update school catalogue fields and total holdings.</div></div></div><form id="bookForm" class="exam-form"><input id="bookId" type="hidden"/><label>Title<input id="bookTitle" required maxlength="240"/></label><label>Author<input id="bookAuthor" maxlength="160"/></label><label>Subject<input id="bookSubject" maxlength="120"/></label><label>Category<select id="bookCategory"><option>Textbook</option><option>Reference</option><option>Fiction</option><option>Non-fiction</option><option>Revision</option><option>Other</option></select></label><label>Class level<input id="bookClassLevel" maxlength="80" placeholder="Optional"/></label><label>Shelf / Location<input id="bookShelf" maxlength="120"/></label><label>Total copies<input id="bookTotal" type="number" min="0" required/></label><label>Replacement cost<input id="bookCost" type="number" min="0" step="1" value="0" required/></label><button class="btn" type="submit">Save Book</button><button class="btn secondary" id="cancelBookEdit" type="button">Cancel</button></form>';
    section.insertBefore(card, section.querySelector(".card"));
    $("newBookBtn").addEventListener("click", () => openBookEditor());
    $("cancelBookEdit").addEventListener("click", () => { card.hidden = true; });
    $("bookForm").addEventListener("submit", saveBook);
  }

  function openBookEditor(book) {
    const card = $("bookEditorCard");
    $("bookForm").reset();
    $("bookId").value = book?.id || "";
    $("bookTitle").value = book?.title || "";
    $("bookAuthor").value = book?.author || "";
    $("bookSubject").value = book?.subject || "";
    $("bookCategory").value = book?.category || "Textbook";
    $("bookClassLevel").value = book?.class_level || "";
    $("bookShelf").value = book?.shelf || "";
    $("bookTotal").value = book?.total_copies ?? 0;
    $("bookCost").value = book?.replacement_cost ?? 0;
    $("bookEditorTitle").textContent = book ? "Edit Catalogue Record" : "Add a Book";
    card.hidden = false;
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function saveBook(event) {
    event.preventDefault();
    const id = $("bookId").value;
    const existing = books.find((book) => book.id === id);
    const total = Number($("bookTotal").value);
    if (!Number.isInteger(total) || total < Number(existing?.out_copies || 0) + Number(existing?.lost_copies || 0)) {
      notice("catalogueNotice", "Total copies cannot be lower than the copies on loan plus lost copies.", "err");
      return;
    }
    const payload = {
      school_id: schoolId,
      title: $("bookTitle").value.trim(),
      author: $("bookAuthor").value.trim() || null,
      subject: $("bookSubject").value.trim() || null,
      category: $("bookCategory").value,
      class_level: $("bookClassLevel").value.trim() || null,
      shelf: $("bookShelf").value.trim() || null,
      total_copies: total,
      replacement_cost: Number($("bookCost").value) || 0
    };
    const button = $("bookForm").querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const result = id
        ? await client.from("library_books").update(payload).eq("id", id).eq("school_id", schoolId)
        : await client.from("library_books").insert(payload);
      if (result.error) throw new Error(result.error.message);
      $("bookEditorCard").hidden = true;
      notice("catalogueNotice", id ? "Catalogue record updated." : "Book added to the catalogue.", "ok");
      await loadData();
    } catch (error) {
      notice("catalogueNotice", "Could not save catalogue record: " + error.message, "err");
    } finally {
      button.disabled = false;
    }
  }

  function fillBorrowers() {
    const type = $("borrowerType")?.value || "student";
    const select = $("borrowerId");
    if (!select) return;
    const rows = type === "student" ? students : teachers;
    select.innerHTML = '<option value="">Select borrower</option>' + rows.map((row) => {
      const name = [row.first_name, row.last_name].filter(Boolean).join(" ") || row.email || "Borrower";
      const detail = type === "student" ? row.class_level : row.email;
      return '<option value="' + esc(row.id) + '">' + esc(name + (detail ? " · " + detail : "")) + "</option>";
    }).join("");
  }

  function fillIssueOptions() {
    $("issueBook").innerHTML = '<option value="">Select available book</option>' + books.filter((book) => availability(book) > 0).map((book) =>
      '<option value="' + esc(book.id) + '">' + esc(book.title + " · " + availability(book) + " available") + "</option>"
    ).join("");
    const open = loans.filter((loan) => openQty(loan) > 0);
    $("returnLoan").innerHTML = '<option value="">Select loan</option>' + open.map((loan) => {
      const book = books.find((item) => item.id === loan.book_id);
      return '<option value="' + esc(loan.id) + '">' + esc((book?.title || "Book") + " · " + loan.borrower_name + " · " + openQty(loan) + " out") + "</option>";
    }).join("");
    fillBorrowers();
  }

  function renderBooks() {
    const query = ($("bookSearch")?.value || "").trim().toLowerCase();
    const category = $("bookCategoryFilter")?.value || "";
    const rows = books.filter((book) => (!category || book.category === category)
      && (!query || [book.title, book.author, book.subject, book.shelf, book.category].some((value) => String(value || "").toLowerCase().includes(query))));
    $("catalogueTable").innerHTML = rows.length ? '<div class="table-wrap"><table><thead><tr><th>Title / Author</th><th>Subject</th><th>Category</th><th>Shelf</th><th>Total</th><th>Available</th><th></th></tr></thead><tbody>' +
      rows.map((book) => '<tr><td><strong>' + esc(book.title) + '</strong><div class="muted">' + esc(book.author || "Author not recorded") + '</div></td><td>' + esc(book.subject || book.class_level || "—") + '</td><td>' + esc(book.category) + '</td><td>' + esc(book.shelf || "—") + '</td><td>' + Number(book.total_copies || 0) + '</td><td>' + availability(book) + '</td><td><button class="btn small secondary" data-edit-book="' + esc(book.id) + '" type="button">Edit</button></td></tr>').join("") +
      "</tbody></table></div>" : '<div class="empty">No catalogue records match this search.</div>';
    const categories = [...new Set(books.map((book) => book.category).filter(Boolean))].sort();
    const select = $("bookCategoryFilter");
    const selected = select.value;
    select.innerHTML = '<option value="">All categories</option>' + categories.map((item) => '<option value="' + esc(item) + '">' + esc(item) + "</option>").join("");
    select.value = categories.includes(selected) ? selected : "";
  }

  function loansTable(items, includeReturn) {
    if (!items.length) return '<div class="empty">No matching loans.</div>';
    return '<div class="table-wrap"><table><thead><tr><th>Book</th><th>Borrower</th><th>Issued</th><th>Due</th><th>Out</th><th>Status</th>' + (includeReturn ? "<th>Return</th>" : "") + "</tr></thead><tbody>" +
      items.map((loan) => {
        const book = books.find((item) => item.id === loan.book_id);
        const overdue = isOverdue(loan);
        return "<tr><td><strong>" + esc(book?.title || "Book removed") + "</strong></td><td>" + esc(loan.borrower_name) + '<div class="muted">' + esc(loan.borrower_type) + "</div></td><td>" + esc(loan.issued_on || "—") + "</td><td>" + esc(loan.due_on || "Not set") + "</td><td>" + openQty(loan) + "</td><td><span class=\"exam-status " + (overdue ? "cancelled" : "scheduled") + '">' + (overdue ? "Overdue" : "Open") + "</span></td>" +
          (includeReturn ? '<td><button class="btn small secondary" data-start-return="' + esc(loan.id) + '" type="button">Return / Lost</button></td>' : "") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  function renderBorrowers() {
    const query = ($("borrowerSearch")?.value || "").trim().toLowerCase();
    const type = $("directoryType")?.value || "all";
    const list = [
      ...(type === "all" || type === "student" ? students.map((row) => ({ ...row, type: "student", detail: row.class_level || "Student" })) : []),
      ...(type === "all" || type === "teacher" ? teachers.map((row) => ({ ...row, type: "teacher", detail: row.email || "Teacher" })) : [])
    ].filter((row) => [row.first_name, row.last_name, row.detail].some((value) => String(value || "").toLowerCase().includes(query)));
    $("borrowerTable").innerHTML = list.length ? '<div class="table-wrap"><table><thead><tr><th>Name</th><th>Type</th><th>Class / Contact</th></tr></thead><tbody>' +
      list.slice(0, 1000).map((row) => "<tr><td><strong>" + esc([row.first_name, row.last_name].filter(Boolean).join(" ") || "Borrower") + "</strong></td><td>" + esc(row.type) + "</td><td>" + esc(row.detail) + "</td></tr>").join("") +
      "</tbody></table></div>" : '<div class="empty">No matching borrowers.</div>';
  }

  function render() {
    $("libBookCount").textContent = String(books.length);
    $("libAvailableCount").textContent = String(books.reduce((sum, book) => sum + availability(book), 0));
    $("libLoanCount").textContent = String(loans.filter((loan) => openQty(loan) > 0).length);
    $("libOverdueCount").textContent = String(loans.filter(isOverdue).length);
    renderBooks();
    fillIssueOptions();
    const open = loans.filter((loan) => openQty(loan) > 0);
    $("activeLoansTable").innerHTML = loansTable(open, true);
    $("overdueLoansTable").innerHTML = loansTable(open.filter(isOverdue), true);
    $("inventoryTable").innerHTML = books.length ? '<div class="table-wrap"><table><thead><tr><th>Title</th><th>Shelf</th><th>Total</th><th>On loan</th><th>Lost</th><th>Available</th><th></th></tr></thead><tbody>' +
      books.map((book) => '<tr><td><strong>' + esc(book.title) + '</strong><div class="muted">' + esc(book.category) + '</div></td><td>' + esc(book.shelf || "—") + '</td><td>' + Number(book.total_copies || 0) + '</td><td>' + Number(book.out_copies || 0) + '</td><td>' + Number(book.lost_copies || 0) + '</td><td>' + availability(book) + '</td><td><button class="btn small secondary" data-edit-book="' + esc(book.id) + '" type="button">Adjust Stock</button></td></tr>').join("") +
      "</tbody></table></div>" : '<div class="empty">No catalogue records yet.</div>';
    renderBorrowers();
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const dueSoonDate = [nextWeek.getFullYear(), String(nextWeek.getMonth() + 1).padStart(2, "0"), String(nextWeek.getDate()).padStart(2, "0")].join("-");
    const dueSoon = open.filter((loan) => loan.due_on && loan.due_on <= dueSoonDate).sort((a, b) => String(a.due_on).localeCompare(String(b.due_on))).slice(0, 6);
    $("libDuePreview").innerHTML = dueSoon.length ? loansTable(dueSoon, false) : '<div class="empty">No open loans due within the next seven days.</div>';
    $("libOverview").innerHTML = '<div class="profile-readonly"><div><span>Catalogue titles</span><strong>' + books.length + '</strong></div><div><span>Readers in directory</span><strong>' + (students.length + teachers.length) + "</strong></div><div><span>Open loans</span><strong>" + open.length + "</strong></div><div><span>Lost copies</span><strong>" + books.reduce((sum, book) => sum + Number(book.lost_copies || 0), 0) + "</strong></div></div>";
    $("profileName").textContent = staffMember.full_name || [staffMember.first_name, staffMember.last_name].filter(Boolean).join(" ") || "Librarian";
    $("profileSchool").textContent = school.name || "—";
    $("profileEmail").textContent = authUser.email || staffMember.email || "—";
    document.querySelectorAll("[data-edit-book]").forEach((button) => button.addEventListener("click", () => openBookEditor(books.find((book) => book.id === button.dataset.editBook))));
    document.querySelectorAll("[data-start-return]").forEach((button) => button.addEventListener("click", () => {
      $("returnLoan").value = button.dataset.startReturn;
      $("returnQty").value = String(openQty(loans.find((loan) => loan.id === button.dataset.startReturn)));
      $("lostQty").value = "0";
      showPage("circulation");
      $("returnBookForm").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
  }

  async function issueBook(event) {
    event.preventDefault();
    if (busy) return;
    const book = books.find((item) => item.id === $("issueBook").value);
    const qty = Number($("issueQty").value);
    if (!book || !Number.isInteger(qty) || qty < 1 || qty > availability(book)) {
      notice("circulationNotice", "Choose a book and a quantity within the available stock.", "err");
      return;
    }
    busy = true;
    const button = $("issueBookForm").querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const result = await client.rpc("library_issue", {
        p_book: book.id,
        p_type: $("borrowerType").value,
        p_borrower: $("borrowerId").value,
        p_qty: qty,
        p_due: $("issueDue").value || null,
        p_note: $("issueNote").value.trim() || null
      });
      if (result.error) throw new Error(result.error.message);
      $("issueBookForm").reset();
      fillBorrowers();
      notice("circulationNotice", "Book issued and loan recorded.", "ok");
      await loadData();
    } catch (error) {
      notice("circulationNotice", "Could not issue book: " + error.message, "err");
    } finally {
      busy = false;
      button.disabled = false;
    }
  }

  async function returnBook(event) {
    event.preventDefault();
    if (busy) return;
    const loan = loans.find((item) => item.id === $("returnLoan").value);
    const returned = Number($("returnQty").value);
    const lost = Number($("lostQty").value);
    if (!loan || !Number.isInteger(returned) || !Number.isInteger(lost) || returned < 0 || lost < 0 || returned + lost < 1 || returned + lost > openQty(loan)) {
      notice("circulationNotice", "Enter returned and lost quantities that total between one and the copies still out.", "err");
      return;
    }
    busy = true;
    const button = $("returnBookForm").querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const result = await client.rpc("library_return", { p_loan: loan.id, p_returned: returned, p_lost: lost });
      if (result.error) throw new Error(result.error.message);
      $("returnBookForm").reset();
      notice("circulationNotice", "Return and lost-copy totals recorded.", "ok");
      await loadData();
    } catch (error) {
      notice("circulationNotice", "Could not record return: " + error.message, "err");
    } finally {
      busy = false;
      button.disabled = false;
    }
  }

  async function refresh() {
    if (!schoolId) return;
    try {
      clearNotice("libraryNotice");
      await loadData();
    } catch (error) {
      showAccessError(error);
    }
  }

  async function updatePassword() {
    const password = $("newPassword").value;
    if (password.length < 8) return notice("profileNotice", "Password must contain at least 8 characters.", "err");
    if (password !== $("confirmPassword").value) return notice("profileNotice", "The passwords do not match.", "err");
    const result = await client.auth.updateUser({ password });
    if (result.error) return notice("profileNotice", "Password could not be updated: " + result.error.message, "err");
    $("newPassword").value = "";
    $("confirmPassword").value = "";
    notice("profileNotice", "Password updated successfully.", "ok");
  }

  function bind() {
    document.querySelectorAll("#sidebarNav [data-page]").forEach((button) => button.addEventListener("click", () => showPage(button.dataset.page)));
    document.querySelectorAll("[data-go]").forEach((button) => {
      const go = () => showPage(button.dataset.go);
      button.addEventListener("click", go);
      button.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); go(); }
      });
    });
    $("menuBtn")?.addEventListener("click", () => { $("sidebar").classList.toggle("open"); $("mobileScrim").classList.toggle("show"); });
    $("mobileScrim")?.addEventListener("click", () => { $("sidebar").classList.remove("open"); $("mobileScrim").classList.remove("show"); });
    $("navSearchInput")?.addEventListener("input", (event) => {
      const query = event.target.value.trim().toLowerCase();
      document.querySelectorAll("#sidebarNav [data-page]").forEach((button) => { button.style.display = !query || button.textContent.toLowerCase().includes(query) ? "" : "none"; });
      document.querySelectorAll("#sidebarNav .nav-group-label").forEach((label) => { label.style.display = !query || label.textContent.toLowerCase().includes(query) ? "" : "none"; });
    });
    $("libraryRefreshBtn")?.addEventListener("click", refresh);
    $("bookSearch")?.addEventListener("input", renderBooks);
    $("bookCategoryFilter")?.addEventListener("change", renderBooks);
    $("borrowerSearch")?.addEventListener("input", renderBorrowers);
    $("directoryType")?.addEventListener("change", renderBorrowers);
    $("borrowerType")?.addEventListener("change", fillBorrowers);
    $("issueBookForm")?.addEventListener("submit", issueBook);
    $("returnBookForm")?.addEventListener("submit", returnBook);
    $("exportBooksBtn")?.addEventListener("click", () => downloadCsv("accessug-library-catalogue.csv",
      ["Title", "Author", "Subject", "Category", "Class level", "Shelf", "Total copies", "Available", "On loan", "Lost", "Replacement cost"],
      books.map((book) => [book.title, book.author, book.subject, book.category, book.class_level, book.shelf, book.total_copies, availability(book), book.out_copies, book.lost_copies, book.replacement_cost])));
    $("exportLoansBtn")?.addEventListener("click", () => downloadCsv("accessug-library-loans.csv",
      ["Book", "Borrower", "Borrower type", "Issued", "Due", "Quantity", "Returned", "Lost", "Open"],
      loans.map((loan) => [books.find((book) => book.id === loan.book_id)?.title || "", loan.borrower_name, loan.borrower_type, loan.issued_on, loan.due_on, loan.qty, loan.returned_qty, loan.lost_qty, openQty(loan)])));
    $("bellBtn")?.addEventListener("click", () => showPage("inbox"));
    $("logoutBtn")?.addEventListener("click", async () => { await client.auth.signOut(); location.replace("./index.html"); });
    $("changePasswordBtn")?.addEventListener("click", updatePassword);
    $("themeQuickToggle")?.addEventListener("click", () => saveAppearance({ mode: document.documentElement.classList.contains("theme-dark") ? "light" : "dark" }));
    document.querySelectorAll("[data-ui-mode]").forEach((button) => button.addEventListener("click", () => saveAppearance({ mode: button.dataset.uiMode })));
    document.querySelectorAll("[data-ui-preset]").forEach((button) => button.addEventListener("click", () => saveAppearance({ primary: button.dataset.uiPreset, sidebar: button.dataset.uiSidebar })));
    $("saveAppearanceBtn")?.addEventListener("click", () => saveAppearance({ primary: $("uiPrimaryColor").value, sidebar: $("uiSidebarColor").value, font: $("uiFontFamily").value, radius: $("uiRadius").value }));
    $("resetAppearanceBtn")?.addEventListener("click", () => saveAppearance(defaults));
  }

  async function init() {
    window.AccessOffline.initBanner({ context: "dashboard" });
    bind();
    buildBookForm();
    applyAppearance({ ...defaults, ...savedAppearance() });
    const sessionResult = await client.auth.getSession();
    if (sessionResult.error) return accountGuard("Could not verify your session: " + sessionResult.error.message);
    authUser = sessionResult.data.session?.user || null;
    if (!authUser) return location.replace("./index.html");
    window.authUser = authUser;

    let result = await client.from("staff").select("*").eq("user_id", authUser.id).maybeSingle();
    if (result.error) return accountGuard("Could not verify your staff profile: " + result.error.message);
    if (!result.data && authUser.email) {
      const storedSchoolId = localStorage.getItem("accessug_school_id") || sessionStorage.getItem("accessug_staff_school_id");
      if (storedSchoolId) result = await client.from("staff").select("*").eq("school_id", storedSchoolId).ilike("email", authUser.email).maybeSingle();
    }
    staffMember = result.data;
    if (!staffMember) return accountGuard("No staff profile is linked to this login. Ask your school administrator to check the staff account.");
    const role = String(staffMember.staff_role || staffMember.role || "").trim().toLowerCase().replace(/[-_]+/g, " ");
    if (!["librarian", "school librarian", "library"].includes(role)) return accountGuard("This account is registered as " + (staffMember.staff_role || staffMember.role || "staff") + ", not Librarian.");
    schoolId = staffMember.school_id;
    if (!schoolId) return accountGuard("Your staff profile is not linked to a school.");
    const schoolResult = await client.from("schools").select("id,name,school_type,logo_url").eq("id", schoolId).maybeSingle();
    if (schoolResult.error || !schoolResult.data) return accountGuard("Could not load your school profile" + (schoolResult.error ? ": " + schoolResult.error.message : "."));
    school = schoolResult.data;
    $("librarySchoolBadge").textContent = school.name || "School";
    $("welcome").textContent = "Welcome, " + (staffMember.first_name || staffMember.full_name || "Librarian");
    $("profileName").textContent = staffMember.full_name || [staffMember.first_name, staffMember.last_name].filter(Boolean).join(" ") || "Librarian";
    $("profileSchool").textContent = school.name || "—";
    $("profileEmail").textContent = authUser.email || staffMember.email || "—";
    window.staffMember = staffMember;
    window.school = school;
    document.dispatchEvent(new Event("library:ready"));
    window.schoolId = schoolId;
    await refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init().catch(accountGuard));
  else init().catch(accountGuard);
})();
