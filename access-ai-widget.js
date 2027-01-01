(function(){
  var __AG_SB_KEY = "sb_publishable_4dKiWSMcl6wCe5Nn6m0mcQ_Vi8HiSZZ";
  var __AG_SB_URL = "https://iotmozwesvmieqvsonov.supabase.co/functions/v1/access-ai";
  var __AG_PRE_URL = "https://ais-pre-suobjuzdiu7gwojqcg2j3u-759040626115.europe-west1.run.app/api/access-ai";
  var __AG_THINK_LABELS = { low: "Fast", medium: "Balanced", high: "Deep" };
  var __AG_SVG_NS = "http://www.w3.org/2000/svg";
  var __agThinking = "low";
  try {
    var __svTh = localStorage.getItem("accessug_ai_thinking");
    if (__svTh === "low" || __svTh === "medium" || __svTh === "high") __agThinking = __svTh;
  } catch (e) {}

  function __agOrdinal(n){
    var m = n % 100;
    if (m >= 11 && m <= 13) return n + "th";
    if (n % 10 === 1) return n + "st";
    if (n % 10 === 2) return n + "nd";
    if (n % 10 === 3) return n + "rd";
    return n + "th";
  }
  function __agNameOf(x){
    if (!x) return "Student";
    var full = [x.first_name, x.last_name].filter(Boolean).join(" ").trim();
    return full || x.full_name || x.student_name || x.name || "Student";
  }
  function __agCombineScore(o){
    if (!o) return null;
    if (o.f != null && Number.isFinite(o.f)) return o.f;
    if (o.e != null && o.a != null) return (o.a / Math.max(1, o.amax || 20)) * 20 + (o.e / Math.max(1, o.emax || 80)) * 80;
    if (o.e != null) return (o.e / Math.max(1, o.emax || 80)) * 100;
    if (o.a != null) return (o.a / Math.max(1, o.amax || 20)) * 100;
    return null;
  }
  function __agRankFromRows(aRows, eRows){
    var bySS = {};
    (aRows || []).forEach(function(r){
      if (r.mark == null || r.mark === "") return;
      var k = String(r.student_id) + "|" + String(r.subject_id);
      var o = bySS[k] = bySS[k] || { sid: r.student_id };
      o.a = Number(r.mark); o.amax = Number(r.max_mark || 20) || 20;
    });
    (eRows || []).forEach(function(r){
      var k = String(r.student_id) + "|" + String(r.subject_id);
      var o = bySS[k] = bySS[k] || { sid: r.student_id };
      if (r.final_mark != null && r.final_mark !== "") o.f = Number(r.final_mark);
      if (r.end_term_mark != null && r.end_term_mark !== "") { o.e = Number(r.end_term_mark); o.emax = Number(r.max_mark || 80) || 80; }
      if (o.a == null && r.assessment_mark != null && r.assessment_mark !== "") { o.a = Number(r.assessment_mark); o.amax = 20; }
    });
    var totals = {};
    Object.keys(bySS).forEach(function(k){
      var o = bySS[k];
      var pct = __agCombineScore(o);
      if (pct == null || !Number.isFinite(pct)) return;
      var t = totals[o.sid] = totals[o.sid] || { sum: 0, cnt: 0 };
      t.sum += pct; t.cnt += 1;
    });
    var list = Object.keys(totals).map(function(sid){
      return { sid: sid, avg: Math.round((totals[sid].sum / totals[sid].cnt) * 100) / 100 };
    }).sort(function(a, b){ return b.avg - a.avg; });
    for (var i = 0; i < list.length; i++) {
      var higher = 0, tied = 0;
      for (var j = 0; j < list.length; j++) {
        if (list[j].avg > list[i].avg) higher++;
        else if (list[j].avg === list[i].avg) tied++;
      }
      list[i].rank = higher + 1;
      list[i].tiedCount = tied;
    }
    return list;
  }
  function __agNeedsRanking(q){
    return /\b(rank|ranks|ranking|rankings|position|positions|pos|top|best|first|last|bottom|1st|2nd|3rd|lead|leader|leaderboard|standing|average|score|scores|marks|grade|grades|result|results|performing|performance|how is)\b/i.test(String(q || ""));
  }
  async function __agComputeStaffRankings(cl, sid, clsList, stus, promptText){
    try {
      var tr = await cl.from("academic_terms").select("id,academic_year,term_number,name,is_current").eq("school_id", sid).order("is_current", { ascending: false }).order("academic_year", { ascending: false }).order("term_number", { ascending: false }).limit(5);
      var curTerm = (!tr.error && Array.isArray(tr.data) && tr.data.length) ? (tr.data.find(function(x){ return x.is_current; }) || tr.data[0]) : null;
      var termLabel = curTerm ? [curTerm.academic_year, curTerm.name || (curTerm.term_number ? "Term " + curTerm.term_number : "")].filter(Boolean).join(" ") : "Current records";
      var clsMap = {};
      (clsList || []).forEach(function(c){ clsMap[String(c.id)] = c.name || [c.level, c.stream].filter(Boolean).join(" ") || "Class"; });
      var groups = {};
      (stus || []).forEach(function(s){
        var cname = (s.class_id && clsMap[String(s.class_id)]) || String(s.class_level || "Unassigned").trim() || "Unassigned";
        var key = s.class_id ? String(s.class_id) : "lbl:" + cname.toLowerCase();
        if (!groups[key]) groups[key] = { name: cname, students: [] };
        groups[key].students.push(s);
      });
      var lowQ = String(promptText || "").toLowerCase();
      var keys = Object.keys(groups);
      var matchedKeys = keys.filter(function(k){
        var g = groups[k];
        if (g.name && lowQ.indexOf(g.name.toLowerCase()) >= 0) return true;
        return g.students.some(function(s){ var nm = __agNameOf(s).toLowerCase(); return nm.length > 3 && lowQ.indexOf(nm) >= 0; });
      });
      var targetKeys = matchedKeys.length ? matchedKeys.slice(0, 6) : keys.slice(0, 6);
      var out = [];
      for (var ti = 0; ti < targetKeys.length; ti++) {
        var grp = groups[targetKeys[ti]];
        var ids = grp.students.map(function(s){ return s.id; }).filter(Boolean);
        if (!ids.length) continue;
        var eQ = cl.from("end_term_results").select("student_id,subject_id,assessment_mark,end_term_mark,final_mark,max_mark").eq("school_id", sid).in("student_id", ids).limit(10000);
        var aQ = cl.from("assessments").select("student_id,subject_id,mark,max_mark").eq("school_id", sid).in("student_id", ids).limit(10000);
        if (curTerm) { eQ = eQ.eq("term_id", curTerm.id); aQ = aQ.eq("term_id", curTerm.id); }
        var pair = await Promise.all([eQ, aQ]);
        var ranked = __agRankFromRows((!pair[1].error ? pair[1].data : []), (!pair[0].error ? pair[0].data : []));
        var stuById = {};
        grp.students.forEach(function(s){ stuById[String(s.id)] = __agNameOf(s); });
        var fullRows = ranked.map(function(r){ return { rank: r.rank, ordinal: __agOrdinal(r.rank), tiedCount: r.tiedCount, name: stuById[String(r.sid)] || "Student", avg: r.avg }; });
        var matchedStudents = fullRows.filter(function(r){ return lowQ.indexOf(r.name.toLowerCase()) >= 0 || r.name.toLowerCase().split(/\s+/).some(function(w){ return w.length > 3 && lowQ.indexOf(w) >= 0; }); });
        out.push({
          verified: true,
          className: grp.name,
          termName: termLabel,
          enrolledCount: grp.students.length,
          rankedCount: fullRows.length,
          classAverage: fullRows.length ? Math.round((fullRows.reduce(function(s, r){ return s + r.avg; }, 0) / fullRows.length) * 100) / 100 : null,
          matchedStudents: matchedStudents.slice(0, 15),
          standings: fullRows.slice(0, 40)
        });
      }
      return out;
    } catch (e) {
      return [];
    }
  }

  var __agRead = function(n){ if (window.AccessApp && window.AccessApp.state && n in window.AccessApp.state) return window.AccessApp.state[n]; return typeof window[n] !== "undefined" ? window[n] : null; };
  function __agGetWorkspaceContext(){ return __agRead("librarianContext") || __agRead("dosContext") || {}; }
  function __agIsLibrarian(){ return /library-dashboard/.test(location.pathname) || !!__agRead("librarianContext"); }
  function __agGetRoleMeta(){
    var d = __agGetWorkspaceContext(), staff = d.staff || {}, sch = d.school || {}, label = __agIsLibrarian() ? "Librarian" : "Director of Studies";
    return { role: __agIsLibrarian() ? "staff" : "teacher", isParent: false, userName: staff.name || label, schoolName: sch.name || "School", userLabel: label, modeText: label + " Workspace" };
  }
  function __agGetAccess(){
    var gov = __agRead("governanceState") || {}, settings = gov.settings || {}, ac = settings.access_control || {};
    var d = __agGetWorkspaceContext(), staff = d.staff || {}, u = __agRead("authUser") || {};
    var em = String(staff.email || u.email || "").trim().toLowerCase();
    var ov = em && ac.user_overrides ? ac.user_overrides[em] : null;
    var roleConfig = __agIsLibrarian() ? ac.librarian : ac.dos;
    var label = __agIsLibrarian() ? "Librarian" : "Director of Studies";
    var lv = (ov && ov.ai_level) ? String(ov.ai_level) : ((roleConfig && roleConfig.ai_level) ? String(roleConfig.ai_level) : ((ac.staff && ac.staff.ai_level) ? String(ac.staff.ai_level) : "standard"));
    return { level: lv, modeText: label + " Workspace", isParent: false, lockText: "Access AI is disabled for your access level by School Administration." };
  }
  function __agGetWelcome(){
    if (__agIsLibrarian()) return {
      heading: "Librarian Assistant",
      body: "Ask for help with catalogue organisation, circulation workflows, stock checks, and overdue follow-up.",
      starters: [
        "Summarize the current library stock and open loans",
        "Suggest a process for following up overdue books",
        "Help me plan a school library stocktake",
        "How should I organize books by subject and class?"
      ]
    };
    return {
      heading: "Director of Studies Assistant",
      body: "Ask about academic programmes, exam scheduling, invigilation coverage, school terms, or general academic coordination.",
      starters: [
        "Summarize the upcoming exam schedule",
        "Which teacher is supervising each upcoming exam?",
        "Help me plan an exam timetable",
        "Summarize the academic terms and classes"
      ]
    };
  }
  function __agOpenFullPage(){
    if (typeof window.showPage === "function") window.showPage("access-ai");
  }
  async function __agBuildCtxAsync(promptText){
    var d = __agGetWorkspaceContext(), staff = d.staff || {}, sch = d.school || {};
    if (__agIsLibrarian()) return {
      librarian: { name: staff.name || "Librarian", role: "Librarian" },
      school: { name: sch.name || "School", school_type: sch.school_type || "" },
      librarySummary: d.librarySummary || {}
    };
    return {
      directorOfStudies: { name: staff.name || "Director of Studies", role: "Director of Studies" },
      school: { name: sch.name || "School", school_type: sch.school_type || "" },
      classes: Array.isArray(d.classes) ? d.classes.map(function(c){ return { name: c.name || "Class" }; }) : [],
      academicTerms: Array.isArray(d.academicTerms) ? d.academicTerms : [],
      examSummary: d.examSummary || { upcoming: 0, supervised: 0 }
    };
  }

  function __agGetUrls(){
    var u = [];
    if (window.ACCESSUG_AI_ENDPOINT) u.push(String(window.ACCESSUG_AI_ENDPOINT));
    try { var sv = localStorage.getItem("accessug_ai_endpoint"); if (sv) u.push(String(sv)); } catch (e) {}
    var host = location.hostname || "";
    var isLocal = location.protocol.indexOf("http") === 0 && (host.slice(-8) === ".run.app" || ((host === "localhost" || host === "127.0.0.1") && (location.port === "3000" || !location.port)));
    if (isLocal) {
      u.push("/api/access-ai");
      u.push(__AG_SB_URL);
    } else {
      u.push(__AG_SB_URL);
      u.push(__AG_PRE_URL);
    }
    return u.filter(function(x, i, a){ return x && a.indexOf(x) === i; });
  }

  async function __agGetToken(forceRefresh){
    var cl = window.supabaseClient || (typeof supabaseClient !== "undefined" ? supabaseClient : null);
    if (!cl || !cl.auth) return "";
    try {
      if (forceRefresh && typeof cl.auth.refreshSession === "function") {
        var rr = await cl.auth.refreshSession();
        var rs = rr && rr.data && rr.data.session;
        if (rs && !rs.offline && rs.access_token && rs.access_token !== "offline") return rs.access_token;
      }
      var ss = await cl.auth.getSession();
      var sess = ss && ss.data && ss.data.session;
      if (sess && !sess.offline && sess.access_token && sess.access_token !== "offline") {
        if (sess.expires_at && sess.expires_at * 1000 - Date.now() < 30000 && typeof cl.auth.refreshSession === "function") {
          var rf = await cl.auth.refreshSession().catch(function(){ return null; });
          if (rf && rf.data && rf.data.session && rf.data.session.access_token && rf.data.session.access_token !== "offline") return rf.data.session.access_token;
        }
        return sess.access_token;
      }
    } catch (e) {}
    return "";
  }

  function __agBuildHeaders(url, tok){
    var h = { "Content-Type": "application/json", "Accept": "text/event-stream, application/json" };
    if (url.indexOf(".supabase.co") >= 0) h["apikey"] = __AG_SB_KEY;
    else h["X-Requested-With"] = "AccessUG-AI";
    if (tok && tok !== "offline") h["Authorization"] = "Bearer " + tok;
    return h;
  }

  async function __agReadSse(res, onEvent, signal){
    if (!res.body || typeof res.body.getReader !== "function") return false;
    var reader = res.body.getReader();
    var dec = new TextDecoder();
    var buf = "";
    try {
      while (true) {
        if (signal && signal.aborted) break;
        var part = await reader.read();
        if (part.done) break;
        buf += dec.decode(part.value, { stream: true }).replace(/\r\n/g, "\n");
        var idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          var chunk = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 2);
          if (!chunk) continue;
          var lines = chunk.split("\n");
          for (var li = 0; li < lines.length; li++) {
            var ln = lines[li];
            if (ln.indexOf("data:") === 0) {
              var raw = ln.slice(5).trim();
              if (!raw || raw === "[DONE]") continue;
              try { onEvent(JSON.parse(raw)); } catch (e) {}
            }
          }
        }
      }
    } finally {
      try { reader.releaseLock(); } catch (e) {}
    }
    return true;
  }

  function __agSafeUrl(raw){
    if (typeof raw !== "string" || !raw.trim()) return null;
    try {
      var u = new URL(raw.trim());
      return (u.protocol === "http:" || u.protocol === "https:") ? u.toString() : null;
    } catch (e) { return null; }
  }

  function __agCleanSources(list){
    if (!Array.isArray(list)) return [];
    var seen = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item || typeof item !== "object") continue;
      var u = __agSafeUrl(item.url);
      if (!u || seen[u]) continue;
      seen[u] = true;
      var title = (typeof item.title === "string" && item.title.trim()) ? item.title.trim().slice(0, 100) : u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      out.push({ url: u, title: title });
      if (out.length >= 6) break;
    }
    return out;
  }

  async function __agStreamOrPost(payload, hooks){
    var urls = __agGetUrls();
    var tok = await __agGetToken(false);
    var refreshed = false;
    var authErr = "", serverErr = "", netErr = "";
    var userSignal = hooks && hooks.signal ? hooks.signal : null;
    var reqBody = JSON.stringify(Object.assign({}, payload, { stream: true, webSearch: true, textOnly: true }));

    for (var i = 0; i < urls.length; i++) {
      if (userSignal && userSignal.aborted) { var ae = new Error("Cancelled"); ae.name = "AbortError"; throw ae; }
      var url = urls[i];
      var isPrimary = url === "/api/access-ai" || url === __AG_SB_URL;
      for (var attempt = 0; attempt < 2; attempt++) {
        var ac = new AbortController();
        var timedOut = false;
        var timer = setTimeout(function(){ timedOut = true; ac.abort(); }, 60000);
        var onAbort = function(){ ac.abort(); };
        if (userSignal) userSignal.addEventListener("abort", onAbort, { once: true });
        try {
          var res = await fetch(url, { method: "POST", headers: __agBuildHeaders(url, tok), body: reqBody, signal: ac.signal });
          clearTimeout(timer);
          if (userSignal) userSignal.removeEventListener("abort", onAbort);

          if (res.status === 401) {
            var d401 = await res.json().catch(function(){ return {}; });
            var m401 = d401.error || "Your session has expired. Please sign in again to use Access AI.";
            if (!refreshed && attempt === 0) {
              refreshed = true;
              var nt = await __agGetToken(true);
              if (nt) { tok = nt; continue; }
            }
            if (!authErr) authErr = m401;
            if (isPrimary && tok && url === __AG_SB_URL) throw new Error(m401);
            break;
          }

          var ct = (res.headers.get("content-type") || "").toLowerCase();
          if (res.ok && ct.indexOf("text/event-stream") >= 0) {
            var full = "", thought = "", streamErr = "", sources = [];
            await __agReadSse(res, function(ev){
              if (!ev || typeof ev !== "object") return;
              if (ev.type === "delta" && typeof ev.text === "string") {
                full += ev.text;
                if (hooks && hooks.onDelta) hooks.onDelta(full, thought, sources);
              } else if (ev.type === "thought" && typeof ev.text === "string") {
                thought += ev.text;
                if (hooks && hooks.onDelta) hooks.onDelta(full, thought, sources);
              } else if (ev.type === "sources" && Array.isArray(ev.sources)) {
                sources = __agCleanSources(ev.sources);
                if (hooks && hooks.onDelta) hooks.onDelta(full, thought, sources);
              } else if (ev.type === "error" && ev.error) {
                streamErr = String(ev.error);
              }
            }, userSignal);
            if (userSignal && userSignal.aborted) { var ce = new Error("Cancelled"); ce.name = "AbortError"; throw ce; }
            if (streamErr && !full) { serverErr = streamErr; break; }
            return { reply: full || "No response returned.", thought: thought, sources: sources };
          }

          if (ct.indexOf("application/json") >= 0) {
            var data = await res.json().catch(function(){ return {}; });
            if (res.ok) {
              var rep = String(data.reply || data.text || "").trim() || "No response returned.";
              var th = typeof data.thought === "string" ? data.thought : "";
              var src = __agCleanSources(data.sources);
              if (hooks && hooks.onDelta) hooks.onDelta(rep, th, src);
              return { reply: rep, thought: th, sources: src };
            }
            var errMsg = data.error || ("Access AI error (" + res.status + ")");
            if (res.status === 400 || res.status === 403 || res.status === 429) {
              if (!serverErr) serverErr = errMsg;
              if (isPrimary) throw new Error(errMsg);
              break;
            }
            if (!serverErr) serverErr = errMsg;
            break;
          }

          if (!serverErr && res.status !== 404) serverErr = "HTTP " + res.status;
          break;
        } catch (e) {
          clearTimeout(timer);
          if (userSignal) userSignal.removeEventListener("abort", onAbort);
          if ((userSignal && userSignal.aborted) || (e && e.name === "AbortError" && !timedOut)) {
            var ab = new Error("Cancelled"); ab.name = "AbortError"; throw ab;
          }
          if (e && e.message && (e.message === authErr || e.message === serverErr)) throw e;
          netErr = timedOut ? "Request timed out" : (e && e.message ? e.message : String(e));
          if (attempt === 0 && !timedOut) { await new Promise(function(r){ setTimeout(r, 900); }); continue; }
          break;
        }
      }
    }
    if (serverErr || authErr || netErr) {
      var offlineFallback = __agLocalAssistantFallback(payload);
      if (!tok && offlineFallback) {
        if (hooks && hooks.onDelta) hooks.onDelta(offlineFallback, "", []);
        return { reply: offlineFallback, thought: "", sources: [] };
      }
    }
    if (serverErr) throw new Error(serverErr);
    if (authErr) throw new Error(authErr);
    throw new Error("Could not reach Access AI right now (" + (netErr || "network error") + "). Check your connection and try again.");
  }

  function __agLocalAssistantFallback(payload){
    var p = String((payload && payload.prompt) || "").toLowerCase();
    var c = (payload && payload.contextData) || {};
    var allowed = (typeof window.isStudentResetAllowedForTeacher === "function") ? window.isStudentResetAllowedForTeacher() : false;
    if (/password|reset|audit|permission|admin/.test(p)) {
      return "### Password & Permissions Status\n- **Student Password Reset Permission:** " + (allowed ? "**ALLOWED (ON)**" : "**DISABLED (OFF)** by School Administration") + "\n- Updating your own password under **My Profile** logs a **Pending Review** entry for your School Admin.";
    }
    return "### Teacher Workspace Summary (Offline / Preview)\n- **Teacher:** " + ((c.teacher && c.teacher.name) || "Ronald Kato") + "\n- **Assigned Classes:** " + (Array.isArray(c.classes) ? c.classes.length : 0) + "\n- **Students:** " + (c.studentCount || 0) + "\n- **Student Password Reset Permission:** " + (allowed ? "ON" : "OFF") + "\n\nAsk about your classes, /20 & /80 marks, or password reset governance—live cloud AI activates automatically once signed in online.";
  }

  /* ---- Safe DOM SVG & Text-Only Markdown Builders ---- */
  function __agSvg(kind){
    var svg = document.createElementNS(__AG_SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (kind === "spark") {
      svg.setAttribute("fill", "currentColor");
      var p = document.createElementNS(__AG_SVG_NS, "path");
      p.setAttribute("d", "M12 2l2.35 6.65L21 11l-6.65 2.35L12 20l-2.35-6.65L3 11l6.65-2.35L12 2z");
      svg.appendChild(p);
    } else if (kind === "send") {
      svg.setAttribute("fill", "currentColor");
      var ps = document.createElementNS(__AG_SVG_NS, "path");
      ps.setAttribute("d", "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z");
      svg.appendChild(ps);
    } else if (kind === "stop") {
      svg.setAttribute("fill", "currentColor");
      var r = document.createElementNS(__AG_SVG_NS, "rect");
      r.setAttribute("x", "6"); r.setAttribute("y", "6"); r.setAttribute("width", "12"); r.setAttribute("height", "12"); r.setAttribute("rx", "2.5");
      svg.appendChild(r);
    } else if (kind === "copy") {
      svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "2");
      var rc = document.createElementNS(__AG_SVG_NS, "rect");
      rc.setAttribute("x", "9"); rc.setAttribute("y", "9"); rc.setAttribute("width", "13"); rc.setAttribute("height", "13"); rc.setAttribute("rx", "2");
      var pc = document.createElementNS(__AG_SVG_NS, "path");
      pc.setAttribute("d", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1");
      svg.appendChild(rc); svg.appendChild(pc);
    }
    return svg;
  }

  function __agAppendInline(parent, text){
    // Strip any accidental markdown image syntax strictly to keep responses text-only.
    var clean = String(text || "").replace(/!\[([^\]]*)\]\([^)]+\)/g, function(_, alt){ return alt && alt.trim() ? "[" + alt.trim() + "]" : ""; });
    var re = /(`[^`\n]+`|\*\*[^*]+?\*\*|\*[^\s*][^*]*?\*|\[[^\]]+\]\([^\s)]+\))/g;
    var last = 0, m;
    while ((m = re.exec(clean)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(clean.slice(last, m.index)));
      var tok = m[0];
      if (tok.charAt(0) === "`") {
        var code = document.createElement("code");
        code.textContent = tok.slice(1, -1);
        parent.appendChild(code);
      } else if (tok.slice(0, 2) === "**") {
        var strong = document.createElement("strong");
        __agAppendInline(strong, tok.slice(2, -2));
        parent.appendChild(strong);
      } else if (tok.charAt(0) === "*") {
        var em = document.createElement("em");
        em.textContent = tok.slice(1, -1);
        parent.appendChild(em);
      } else if (tok.charAt(0) === "[") {
        var lm = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(tok);
        var href = lm ? __agSafeUrl(lm[2]) : null;
        if (lm && href) {
          var a = document.createElement("a");
          a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
          a.textContent = lm[1];
          parent.appendChild(a);
        } else {
          parent.appendChild(document.createTextNode(lm ? lm[1] : tok));
        }
      }
      last = re.lastIndex;
    }
    if (last < clean.length) parent.appendChild(document.createTextNode(clean.slice(last)));
  }

  function __agBuildBody(txt){
    var frag = document.createDocumentFragment();
    var lines = String(txt || "").replace(/\r\n/g, "\n").split("\n");
    var listEl = null, listTag = "", para = [];
    function flushPara(){
      if (!para.length) return;
      var p = document.createElement("p");
      for (var pi = 0; pi < para.length; pi++) {
        if (pi > 0) p.appendChild(document.createElement("br"));
        __agAppendInline(p, para[pi]);
      }
      frag.appendChild(p);
      para = [];
    }
    function closeList(){
      if (listEl) { frag.appendChild(listEl); listEl = null; listTag = ""; }
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], tr = ln.trim();
      if (!tr) { flushPara(); closeList(); continue; }
      var ul = /^(?:[-*•])\s+(.+)$/.exec(tr);
      if (ul) {
        flushPara();
        if (listTag !== "ul") { closeList(); listEl = document.createElement("ul"); listTag = "ul"; }
        var li = document.createElement("li");
        __agAppendInline(li, ul[1]);
        listEl.appendChild(li);
        continue;
      }
      var ol = /^\d+[.)]\s+(.+)$/.exec(tr);
      if (ol) {
        flushPara();
        if (listTag !== "ol") { closeList(); listEl = document.createElement("ol"); listTag = "ol"; }
        var oli = document.createElement("li");
        __agAppendInline(oli, ol[1]);
        listEl.appendChild(oli);
        continue;
      }
      closeList();
      var hd = /^#{1,4}\s+(.+)$/.exec(tr);
      if (hd) {
        flushPara();
        var h = document.createElement("h5");
        __agAppendInline(h, hd[1]);
        frag.appendChild(h);
        continue;
      }
      para.push(ln);
    }
    flushPara(); closeList();
    return frag;
  }

  /* ---- State & Dual-Pane Sync (Full Page + Quick Floating Panel) ---- */
  var aiHistory = [];
  var aiBusy = false;
  var __agAbort = null;
  var __agQuickOpen = false;
  var __agPanes = [
    { key: "full", msgId: "agAiMessages", formId: "agAiForm", inputId: "agAiInput", sendId: "agAiSendBtn", clearId: "agAiClearBtn", scrollId: "agAiScrollBtn", lockId: "agAiLockNotice", cardId: "agAiCard", thinkId: "agAiThinkGroup", userScrolled: false, lastAutoAt: 0, minH: 38, maxH: 132 },
    { key: "quick", msgId: "agAiQuickMessages", formId: "agAiQuickForm", inputId: "agAiQuickInput", sendId: "agAiQuickSendBtn", clearId: "agAiQuickClearBtn", scrollId: "agAiQuickScrollBtn", lockId: "agAiQuickLockNotice", cardId: "agAiQuickCard", thinkId: "agAiQuickThinkGroup", userScrolled: false, lastAutoAt: 0, minH: 36, maxH: 110 }
  ];

  function __agScrollBottom(pane, smooth){
    var box = document.getElementById(pane.msgId);
    if (!box) return;
    pane.lastAutoAt = Date.now();
    var target = Math.max(0, box.scrollHeight - box.clientHeight);
    if (smooth && typeof box.scrollTo === "function") {
      try { box.scrollTo({ top: target, behavior: "smooth" }); } catch (e) { box.scrollTop = target; }
    } else {
      box.scrollTop = target;
    }
    var btn = document.getElementById(pane.scrollId);
    if (btn) btn.classList.remove("show");
  }

  function __agUpdateScrollBtn(pane){
    var box = document.getElementById(pane.msgId);
    var btn = document.getElementById(pane.scrollId);
    if (!box || !btn) return;
    var dist = box.scrollHeight - box.scrollTop - box.clientHeight;
    if (dist <= 24) pane.userScrolled = false;
    btn.classList.toggle("show", pane.userScrolled && dist > 60 && aiHistory.length > 0);
  }

  function __agAutoResizePane(pane){
    var inp = document.getElementById(pane.inputId);
    if (!inp) return;
    inp.style.height = pane.minH + "px";
    var h = Math.min(pane.maxH, Math.max(pane.minH, inp.scrollHeight));
    inp.style.height = h + "px";
  }

  function __agSetBusy(busy){
    aiBusy = busy;
    for (var i = 0; i < __agPanes.length; i++) {
      var btn = document.getElementById(__agPanes[i].sendId);
      if (!btn) continue;
      btn.setAttribute("data-busy", busy ? "1" : "0");
      btn.disabled = false;
      btn.replaceChildren(__agSvg(busy ? "stop" : "send"));
      btn.setAttribute("aria-label", busy ? "Stop generating" : "Send message");
      btn.title = busy ? "Stop generating" : "Send";
    }
  }

  function __agSyncThinkUi(){
    for (var p = 0; p < __agPanes.length; p++) {
      var grp = document.getElementById(__agPanes[p].thinkId);
      if (!grp) continue;
      var btns = grp.querySelectorAll("[data-ai-think]");
      for (var i = 0; i < btns.length; i++) {
        var on = btns[i].getAttribute("data-ai-think") === __agThinking;
        btns[i].classList.toggle("active", on);
        btns[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
    }
  }

  function __agSyncViewport(){
    var pg = document.getElementById("access-ai");
    var isOpen = Boolean(pg && pg.classList.contains("active"));
    document.body.classList.toggle("ag-ai-page-open", isOpen);
    document.documentElement.classList.toggle("ag-ai-page-open", isOpen);
    var vv = window.visualViewport;
    var vh = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--ag-ai-doc-h", Math.round(vh) + "px");
    if (isOpen && pg) {
      var top = pg.getBoundingClientRect().top;
      if (top < 0) top = 0;
      pg.style.setProperty("--ag-ai-vh", Math.max(260, Math.floor(vh - top)) + "px");
      if (!__agPanes[0].userScrolled) __agScrollBottom(__agPanes[0], false);
    }
    var qp = document.getElementById("agAiQuickPanel");
    if (qp) {
      if (__agQuickOpen) {
        var topOff = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        qp.style.top = topOff + "px";
        qp.style.height = Math.max(280, Math.round(vh)) + "px";
        qp.style.maxHeight = Math.max(280, Math.round(vh)) + "px";
        if (!__agPanes[1].userScrolled) __agScrollBottom(__agPanes[1], false);
      } else {
        qp.style.top = "";
        qp.style.height = "";
        qp.style.maxHeight = "";
      }
    }
    if (typeof window.__agClampFabPos === "function") window.__agClampFabPos();
  }

  function __agSyncFab(){
    var fab = document.getElementById("agAiFab");
    var pg = document.getElementById("access-ai");
    if (!fab) return;
    var onPage = Boolean(pg && pg.classList.contains("active"));
    fab.classList.toggle("ag-ai-fab-hidden", onPage || __agQuickOpen);
    if (!onPage && !__agQuickOpen && typeof window.__agClampFabPos === "function") window.__agClampFabPos();
  }

  function __agSetQuickOpen(open, focusInput){
    var qp = document.getElementById("agAiQuickPanel");
    var bd = document.getElementById("agAiQuickBackdrop");
    if (!qp) return;
    var acc = __agGetAccess();
    if (open && acc.level === "off") return;
    __agQuickOpen = Boolean(open);
    qp.classList.toggle("open", __agQuickOpen);
    qp.setAttribute("aria-hidden", __agQuickOpen ? "false" : "true");
    if (bd) {
      bd.classList.toggle("open", __agQuickOpen);
      bd.setAttribute("aria-hidden", __agQuickOpen ? "false" : "true");
    }
    __agSyncFab();
    if (__agQuickOpen) {
      __agPanes[1].userScrolled = false;
      __agRenderAll(false);
      __agSyncViewport();
      __agScrollBottom(__agPanes[1], false);
      if (focusInput !== false) {
        var qi = document.getElementById("agAiQuickInput");
        if (qi) { try { qi.focus({ preventScroll: true }); } catch (e) { qi.focus(); } }
      }
    } else {
      qp.style.top = "";
      qp.style.height = "";
      qp.style.maxHeight = "";
    }
  }
  window.agOpenAiDrawer = function(){ __agSetQuickOpen(true, true); };

  function __agBuildMsgNode(m, idx){
    var wrap = document.createElement("div");
    wrap.className = "ag-ai-msg " + (m.role === "user" ? "user" : "ai") + (m.error ? " error" : "");
    wrap.setAttribute("data-ag-idx", String(idx));
    if (m.role === "user") {
      var bub = document.createElement("div");
      bub.className = "ag-ai-bubble";
      bub.appendChild(__agBuildBody(m.text));
      wrap.appendChild(bub);
      return wrap;
    }
    var head = document.createElement("div");
    head.className = "ag-ai-ai-head";
    var who = document.createElement("div");
    who.className = "ag-ai-ai-who";
    var dot = document.createElement("span");
    dot.className = "ag-ai-ai-dot";
    dot.appendChild(__agSvg("spark"));
    var lbl = document.createElement("span");
    lbl.textContent = "Access AI";
    who.appendChild(dot);
    who.appendChild(lbl);
    if (m.thinkingLabel) {
      var ml = document.createElement("span");
      ml.className = "ag-ai-ai-mode";
      ml.textContent = "· " + m.thinkingLabel;
      who.appendChild(ml);
    }
    head.appendChild(who);
    if (!m.pending && m.text && !m.error) {
      var cp = document.createElement("button");
      cp.type = "button";
      cp.className = "ag-ai-copy-btn";
      cp.setAttribute("aria-label", "Copy response");
      cp.appendChild(__agSvg("copy"));
      var cpt = document.createElement("span");
      cpt.textContent = "Copy";
      cp.appendChild(cpt);
      cp.addEventListener("click", function(){
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(m.text).then(function(){
            cpt.textContent = "Copied";
            setTimeout(function(){ cpt.textContent = "Copy"; }, 1600);
          }).catch(function(){});
        }
      });
      head.appendChild(cp);
    }
    wrap.appendChild(head);

    if (m.thought && String(m.thought).trim()) {
      var det = document.createElement("details");
      det.className = "ag-ai-thought";
      var sum = document.createElement("summary");
      sum.textContent = "Thinking summary";
      var tb = document.createElement("div");
      tb.className = "ag-ai-thought-body";
      tb.textContent = m.thought;
      det.appendChild(sum);
      det.appendChild(tb);
      wrap.appendChild(det);
    }

    if (m.pending && !m.text) {
      var th = document.createElement("div");
      th.className = "ag-ai-thinking";
      var dots = document.createElement("span");
      dots.className = "ag-ai-dots";
      dots.appendChild(document.createElement("span"));
      dots.appendChild(document.createElement("span"));
      dots.appendChild(document.createElement("span"));
      var tt = document.createElement("span");
      tt.textContent = "Thinking…";
      th.appendChild(dots);
      th.appendChild(tt);
      wrap.appendChild(th);
    } else {
      var body = document.createElement("div");
      body.className = "ag-ai-msg-body";
      body.appendChild(__agBuildBody(m.text));
      wrap.appendChild(body);
    }

    if (!m.pending && Array.isArray(m.sources) && m.sources.length) {
      var sr = document.createElement("div");
      sr.className = "ag-ai-sources";
      var sl = document.createElement("span");
      sl.className = "ag-ai-sources-lbl";
      sl.textContent = "Sources";
      sr.appendChild(sl);
      for (var si = 0; si < m.sources.length; si++) {
        var href = __agSafeUrl(m.sources[si].url);
        if (!href) continue;
        var sa = document.createElement("a");
        sa.href = href; sa.target = "_blank"; sa.rel = "noopener noreferrer";
        sa.textContent = m.sources[si].title || href;
        sa.title = href;
        sr.appendChild(sa);
      }
      wrap.appendChild(sr);
    }
    return wrap;
  }

  function __agBuildWelcomeNode(rm){
    var w = __agGetWelcome(rm);
    var box = document.createElement("div");
    box.className = "ag-ai-welcome";
    var mk = document.createElement("div");
    mk.className = "ag-ai-welcome-mark";
    mk.appendChild(__agSvg("spark"));
    var h = document.createElement("h4");
    h.textContent = w.heading;
    var p = document.createElement("p");
    p.textContent = w.body;
    box.appendChild(mk); box.appendChild(h); box.appendChild(p);
    var list = document.createElement("div");
    list.className = "ag-ai-starters";
    (w.starters || []).forEach(function(q){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ag-ai-starter";
      b.textContent = q;
      b.addEventListener("click", function(){ void __agSend(q); });
      list.appendChild(b);
    });
    box.appendChild(list);
    return box;
  }

  function __agRenderPane(pane, scrollBottom, smooth){
    var box = document.getElementById(pane.msgId);
    if (!box) return;
    var rm = __agGetRoleMeta();
    var thread = document.createElement("div");
    thread.className = "ag-ai-thread";
    if (!aiHistory.length) {
      thread.appendChild(__agBuildWelcomeNode(rm));
    } else {
      for (var i = 0; i < aiHistory.length; i++) {
        thread.appendChild(__agBuildMsgNode(aiHistory[i], i));
      }
    }
    box.replaceChildren(thread);
    if (scrollBottom && !pane.userScrolled) {
      requestAnimationFrame(function(){ __agScrollBottom(pane, smooth); });
    } else {
      __agUpdateScrollBtn(pane);
    }
  }

  function __agRenderAll(scrollBottom, smooth){
    for (var i = 0; i < __agPanes.length; i++) {
      __agRenderPane(__agPanes[i], scrollBottom, smooth);
    }
  }

  function __agPatchLastMsg(aIdx){
    for (var i = 0; i < __agPanes.length; i++) {
      var pane = __agPanes[i];
      var box = document.getElementById(pane.msgId);
      if (!box) continue;
      var el = box.querySelector('[data-ag-idx="' + aIdx + '"]');
      var next = __agBuildMsgNode(aiHistory[aIdx], aIdx);
      if (el && el.parentNode) el.parentNode.replaceChild(next, el);
      else __agRenderPane(pane, false, false);
      if (!pane.userScrolled) __agScrollBottom(pane, false);
      else __agUpdateScrollBtn(pane);
    }
  }

  function __agRefresh(){
    var acc = __agGetAccess();
    var fab = document.getElementById("agAiFab");
    if (fab) fab.style.display = acc.level === "off" ? "none" : "inline-flex";
    if (acc.level === "off" && __agQuickOpen) __agSetQuickOpen(false, false);

    var mb = document.getElementById("agAiModeBadge");
    if (mb) { mb.textContent = acc.modeText || ""; mb.classList.toggle("parent", Boolean(acc.isParent)); }
    var qm = document.getElementById("agAiQuickMode");
    if (qm) { qm.textContent = acc.modeText || ""; qm.classList.toggle("parent", Boolean(acc.isParent)); }
    var bdg = document.getElementById("agAiAccessBadge");
    if (bdg) bdg.textContent = "Access Level: " + acc.level.charAt(0).toUpperCase() + acc.level.slice(1);

    for (var i = 0; i < __agPanes.length; i++) {
      var pane = __agPanes[i];
      var card = document.getElementById(pane.cardId);
      if (card) card.style.display = acc.level === "off" ? "none" : "flex";
      var lock = document.getElementById(pane.lockId);
      if (lock) {
        if (acc.level === "off") {
          lock.className = "notice show warn";
          lock.textContent = acc.lockText || "Access AI is disabled for your access level by School Administration.";
        } else {
          lock.className = "notice";
          lock.textContent = "";
        }
      }
    }
    __agSyncFab();
    __agSyncThinkUi();
    __agRenderAll(false, false);
    __agSyncViewport();
  }
  window.agRefreshAccessAi = __agRefresh;

  async function __agSend(rawText){
    var acc = __agGetAccess();
    var q = String(rawText || "").trim();
    if (!q || aiBusy || acc.level === "off") return;

    for (var i = 0; i < __agPanes.length; i++) {
      var inp = document.getElementById(__agPanes[i].inputId);
      if (inp) { inp.value = ""; __agAutoResizePane(__agPanes[i]); }
      __agPanes[i].userScrolled = false;
    }

    var rm = __agGetRoleMeta();
    var thinkLvl = __agThinking;
    var thinkLbl = __AG_THINK_LABELS[thinkLvl] || "Fast";
    var prior = aiHistory.filter(function(m){ return !m.error && !m.pending && m.text; }).slice(-8).map(function(m){ return { role: m.role, text: m.text }; });

    aiHistory.push({ role: "user", text: q });
    var aIdx = aiHistory.length;
    aiHistory.push({ role: "assistant", text: "", thought: "", sources: [], pending: true, thinking: thinkLvl, thinkingLabel: thinkLbl });

    __agRenderAll(true, true);
    setTimeout(function(){
      for (var k = 0; k < __agPanes.length; k++) {
        if (!__agPanes[k].userScrolled) __agScrollBottom(__agPanes[k], false);
      }
    }, 60);

    __agAbort = new AbortController();
    __agSetBusy(true);

    var rafPending = false;
    function paintLive(){
      rafPending = false;
      __agPatchLastMsg(aIdx);
    }
    function schedulePaint(){
      if (!rafPending) { rafPending = true; requestAnimationFrame(paintLive); }
    }

    try {
      var ctx = await __agBuildCtxAsync(q);
      var activePageEl = document.querySelector(".page.active");
      var data = await __agStreamOrPost({
        role: rm.role,
        isParent: Boolean(rm.isParent),
        userName: rm.userName,
        schoolName: rm.schoolName,
        currentPage: activePageEl ? activePageEl.id : "access-ai",
        accessLevel: acc.level,
        thinkingLevel: thinkLvl,
        prompt: q,
        history: prior,
        contextData: ctx
      }, {
        signal: __agAbort.signal,
        onDelta: function(txt, th, src){
          aiHistory[aIdx].text = txt;
          if (th) aiHistory[aIdx].thought = th;
          if (src && src.length) aiHistory[aIdx].sources = src;
          schedulePaint();
        }
      });
      aiHistory[aIdx].pending = false;
      aiHistory[aIdx].text = data.reply || aiHistory[aIdx].text || "No response returned.";
      if (data.thought) aiHistory[aIdx].thought = data.thought;
      if (data.sources && data.sources.length) aiHistory[aIdx].sources = data.sources;
      paintLive();
    } catch (err) {
      aiHistory[aIdx].pending = false;
      if (err && err.name === "AbortError") {
        if (!aiHistory[aIdx].text) { aiHistory[aIdx].text = "Response stopped."; aiHistory[aIdx].error = false; }
      } else {
        aiHistory[aIdx].error = true;
        aiHistory[aIdx].text = (err && err.message) ? err.message : "Could not reach Access AI right now. Please try again.";
      }
      paintLive();
    } finally {
      __agAbort = null;
      __agSetBusy(false);
    }
  }

  /* ---- Wire Controls ---- */
  __agPanes.forEach(function(pane){
    var box = document.getElementById(pane.msgId);
    if (box) {
      var markManual = function(){
        var dist = box.scrollHeight - box.scrollTop - box.clientHeight;
        if (dist > 48) { pane.userScrolled = true; __agUpdateScrollBtn(pane); }
      };
      box.addEventListener("wheel", markManual, { passive: true });
      box.addEventListener("touchmove", markManual, { passive: true });
      box.addEventListener("scroll", function(){
        var dist = box.scrollHeight - box.scrollTop - box.clientHeight;
        if (dist <= 24) pane.userScrolled = false;
        else if (Date.now() - (pane.lastAutoAt || 0) > 500 && dist > 96) pane.userScrolled = true;
        __agUpdateScrollBtn(pane);
      }, { passive: true });
    }
    var sbtn = document.getElementById(pane.scrollId);
    if (sbtn) {
      sbtn.addEventListener("click", function(){
        pane.userScrolled = false;
        __agScrollBottom(pane, true);
      });
    }
    var tgrp = document.getElementById(pane.thinkId);
    if (tgrp) {
      tgrp.addEventListener("click", function(e){
        var b = e.target && e.target.closest ? e.target.closest("[data-ai-think]") : null;
        if (!b) return;
        var lv = b.getAttribute("data-ai-think");
        if (lv === "low" || lv === "medium" || lv === "high") {
          __agThinking = lv;
          try { localStorage.setItem("accessug_ai_thinking", lv); } catch (err) {}
          __agSyncThinkUi();
        }
      });
    }
    var inp = document.getElementById(pane.inputId);
    if (inp) {
      inp.addEventListener("input", function(){ __agAutoResizePane(pane); });
      inp.addEventListener("keydown", function(e){
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          var isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
          if (!isTouch) {
            e.preventDefault();
            if (!aiBusy) void __agSend(inp.value || "");
          }
        }
      });
    }
    var form = document.getElementById(pane.formId);
    if (form) {
      form.addEventListener("submit", function(e){
        e.preventDefault();
        if (aiBusy) { if (__agAbort) __agAbort.abort(); return; }
        var cur = document.getElementById(pane.inputId);
        void __agSend(cur ? cur.value : "");
      });
    }
    var clr = document.getElementById(pane.clearId);
    if (clr) {
      clr.addEventListener("click", function(){
        if (aiBusy && __agAbort) __agAbort.abort();
        aiHistory = [];
        __agPanes.forEach(function(p){ p.userScrolled = false; });
        __agRefresh();
      });
    }
  });

  var __agFab = document.getElementById("agAiFab");
  if (__agFab) {
    var FAB_POS_KEY = "accessug_ai_fab_pos_v1";
    var fabDrag = { active: false, moved: false, startX: 0, startY: 0, origL: 0, origT: 0, pid: null };
    var suppressFabClick = false;
    function applyFabPos(left, top){
      var rect = __agFab.getBoundingClientRect();
      var w = rect.width || 124, h = rect.height || 44;
      var maxL = Math.max(8, window.innerWidth - w - 8);
      var maxT = Math.max(8, window.innerHeight - h - 8);
      var cl = Math.max(8, Math.min(maxL, Math.round(left)));
      var ct = Math.max(8, Math.min(maxT, Math.round(top)));
      __agFab.style.left = cl + "px";
      __agFab.style.top = ct + "px";
      __agFab.style.right = "auto";
      __agFab.style.bottom = "auto";
      return { left: cl, top: ct };
    }
    window.__agClampFabPos = function(){
      try {
        var raw = localStorage.getItem(FAB_POS_KEY);
        if (!raw) return;
        var p = JSON.parse(raw);
        if (p && typeof p.left === "number" && typeof p.top === "number") applyFabPos(p.left, p.top);
      } catch (e) {}
    };
    window.__agClampFabPos();
    __agFab.addEventListener("pointerdown", function(e){
      if (e.button && e.button !== 0) return;
      var rect = __agFab.getBoundingClientRect();
      fabDrag = { active: true, moved: false, startX: e.clientX, startY: e.clientY, origL: rect.left, origT: rect.top, pid: e.pointerId };
      try { __agFab.setPointerCapture(e.pointerId); } catch (err) {}
    });
    __agFab.addEventListener("pointermove", function(e){
      if (!fabDrag.active || e.pointerId !== fabDrag.pid) return;
      var dx = e.clientX - fabDrag.startX, dy = e.clientY - fabDrag.startY;
      if (!fabDrag.moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
        fabDrag.moved = true;
        __agFab.classList.add("ag-ai-dragging");
      }
      if (fabDrag.moved) applyFabPos(fabDrag.origL + dx, fabDrag.origT + dy);
    });
    function endFabDrag(e){
      if (!fabDrag.active) return;
      fabDrag.active = false;
      __agFab.classList.remove("ag-ai-dragging");
      try { if (fabDrag.pid != null) __agFab.releasePointerCapture(fabDrag.pid); } catch (err) {}
      if (fabDrag.moved) {
        suppressFabClick = true;
        setTimeout(function(){ suppressFabClick = false; }, 120);
        var r = __agFab.getBoundingClientRect();
        var clamped = applyFabPos(r.left, r.top);
        try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(clamped)); } catch (err) {}
      }
    }
    __agFab.addEventListener("pointerup", endFabDrag);
    __agFab.addEventListener("pointercancel", endFabDrag);
    __agFab.addEventListener("click", function(e){
      if (suppressFabClick) { e.preventDefault(); e.stopPropagation(); return; }
      __agSetQuickOpen(true, true);
    });
  }
  var __agQClose = document.getElementById("agAiQuickCloseBtn");
  if (__agQClose) __agQClose.addEventListener("click", function(){ __agSetQuickOpen(false, false); });
  var __agQDrop = document.getElementById("agAiQuickBackdrop");
  if (__agQDrop) __agQDrop.addEventListener("click", function(){ __agSetQuickOpen(false, false); });
  var __agQExp = document.getElementById("agAiQuickExpandBtn");
  if (__agQExp) {
    __agQExp.addEventListener("click", function(){
      __agSetQuickOpen(false, false);
      if (typeof window.showPage === "function") window.showPage("access-ai", { forceFull: true });
      setTimeout(function(){
        window.scrollTo(0, 0);
        __agSyncViewport();
        __agPanes[0].userScrolled = false;
        __agScrollBottom(__agPanes[0], false);
        var fi = document.getElementById("agAiInput");
        if (fi) { try { fi.focus({ preventScroll: true }); } catch (e) { fi.focus(); } }
      }, 60);
    });
  }
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape" && __agQuickOpen) __agSetQuickOpen(false, false);
  });

  var __agPage = document.getElementById("access-ai");
  if (__agPage && typeof MutationObserver === "function") {
    new MutationObserver(function(){
      var active = __agPage.classList.contains("active");
      if (active && __agQuickOpen) __agSetQuickOpen(false, false);
      __agSyncFab();
      __agSyncViewport();
      if (active) {
        window.scrollTo(0, 0);
        setTimeout(function(){
          window.scrollTo(0, 0);
          __agSyncViewport();
          __agAutoResizePane(__agPanes[0]);
          if (!__agPanes[0].userScrolled) __agScrollBottom(__agPanes[0], false);
        }, 120);
      }
    }).observe(__agPage, { attributes: true, attributeFilter: ["class"] });
  }

  window.addEventListener("resize", __agSyncViewport, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", __agSyncViewport, { passive: true });
    window.visualViewport.addEventListener("scroll", __agSyncViewport, { passive: true });
  }

  setTimeout(function(){
    var hnav = document.getElementById("agHorizNav");
    if (hnav && typeof MutationObserver === "function") {
      new MutationObserver(function(){ setTimeout(__agSyncViewport, 30); }).observe(hnav, { attributes: true, attributeFilter: ["class", "style"] });
    }
    __agRefresh();
    __agPanes.forEach(__agAutoResizePane);
  }, 500);
})();
