(function (global) {
  "use strict";

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const BUS_NAME = "accessug_messaging_bus";
  const PING_KEY = "accessug_messaging_ping";
  const attachmentCache = new Map();

  function isUuid(val) {
    return typeof val === "string" && UUID_RE.test(val.trim());
  }

  function cleanId(val) {
    return isUuid(val) ? val.trim() : "";
  }

  function extractText(row) {
    if (!row || typeof row !== "object") return "";
    const txt = row.body ?? row.message ?? row.content ?? row.text ?? "";
    return typeof txt === "string" ? txt : String(txt || "");
  }

  function extractAttachmentRaw(row) {
    if (!row || typeof row !== "object") return "";
    const raw = row.attachment_url ?? row.image_url ?? row.file_url ?? "";
    return typeof raw === "string" ? raw.trim() : "";
  }

  function formatRoleLabel(role) {
    const r = String(role || "").trim().toLowerCase();
    if (!r) return "User";
    if (["administrator", "platform_admin", "super_admin", "admin"].includes(r)) return "Platform Admin";
    if (["school", "school_admin", "headteacher", "principal"].includes(r)) return "School Administration";
    if (r === "teacher") return "Teacher";
    if (r === "student") return "Student";
    if (r === "parent" || r === "guardian") return "Parent / Guardian";
    if (r === "bursar" || r === "accountant") return "Bursar";
    return r.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function emitBusEvent(payload) {
    const evt = Object.assign({ ts: Date.now() }, payload || {});
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel(BUS_NAME);
        ch.postMessage(evt);
        ch.close();
      }
    } catch (_) {}
    try {
      localStorage.setItem(PING_KEY, JSON.stringify(evt));
    } catch (_) {}
  }

  async function resolveAttachment(supabase, rawPath) {
    const raw = String(rawPath || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw) || raw.startsWith("data:") || raw.startsWith("blob:")) {
      return raw;
    }
    if (attachmentCache.has(raw)) return attachmentCache.get(raw);
    if (!supabase || !supabase.storage) return raw;

    const clean = raw.replace(/^\/+/, "");
    const candidates = ["message-attachments", "attachments", "avatars"];
    for (const bucket of candidates) {
      try {
        const { data, error } = await supabase.storage.from(bucket).createSignedUrl(clean, 3600);
        if (!error && data && data.signedUrl) {
          attachmentCache.set(raw, data.signedUrl);
          return data.signedUrl;
        }
      } catch (_) {}
    }
    try {
      const { data } = supabase.storage.from("message-attachments").getPublicUrl(clean);
      if (data && data.publicUrl) {
        attachmentCache.set(raw, data.publicUrl);
        return data.publicUrl;
      }
    } catch (_) {}
    return raw;
  }

  async function uploadAttachment(supabase, file, folderPrefix) {
    if (!supabase || !file) return { path: "", url: "" };
    const safeName = String(file.name || "file").replace(/[^a-zA-Z0-9._-]/g, "_");
    const prefix = String(folderPrefix || "dm").replace(/[^a-zA-Z0-9_-]/g, "_");
    const objectPath = `${prefix}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;

    const buckets = ["message-attachments", "attachments", "avatars"];
    for (const bucket of buckets) {
      try {
        const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || undefined
        });
        if (!error) {
          const url = await resolveAttachment(supabase, objectPath);
          return { path: objectPath, url: url || objectPath };
        }
      } catch (_) {}
    }
    throw new Error("Could not upload attachment to storage.");
  }

  function getReadSet(storageKey) {
    const set = new Set();
    if (!storageKey) return set;
    try {
      const arr = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(arr)) arr.forEach((id) => set.add(String(id)));
    } catch (_) {}
    return set;
  }

  function saveReadSet(storageKey, set) {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(set).slice(-400)));
    } catch (_) {}
  }

  async function safeSelect(buildFn) {
    try {
      const res = await buildFn();
      if (res && !res.error && Array.isArray(res.data)) return res.data;
    } catch (_) {}
    return [];
  }

  async function resolveCrossPortalDirectory(opts) {
    const {
      supabase,
      myUid,
      schoolId,
      excludeSelf = true,
      includeAdmins = true
    } = opts || {};
    if (!supabase) return [];

    const byUid = new Map();
    const emailToProfile = new Map();

    const addOrMerge = (uid, patch) => {
      const id = cleanId(uid);
      if (!id) return;
      if (excludeSelf && myUid && id === myUid) return;
      const existing = byUid.get(id) || {
        id,
        name: "",
        full_name: "",
        username: "",
        email: "",
        role: "",
        roleLabel: "User",
        subtitle: "",
        avatar_url: "",
        school_id: schoolId || ""
      };
      const name = (patch.name || patch.full_name || existing.name || "").trim();
      const email = (patch.email || existing.email || "").trim();
      const role = (patch.role || existing.role || "").trim();
      const subtitle = (patch.subtitle || existing.subtitle || "").trim();
      const avatar_url = (patch.avatar_url || existing.avatar_url || "").trim();
      const username = (patch.username || existing.username || "").trim();
      const sid = patch.school_id || existing.school_id || "";
      const finalName = name || email || "ACCESS UG User";
      byUid.set(id, {
        id,
        name: finalName,
        full_name: finalName,
        username,
        email,
        role,
        roleLabel: patch.roleLabel || (role ? formatRoleLabel(role) : existing.roleLabel),
        subtitle,
        avatar_url,
        school_id: sid
      });
    };

    const queries = [];
    if (isUuid(schoolId)) {
      queries.push(
        safeSelect(() =>
          supabase
            .from("profiles")
            .select("id, full_name, username, email, role, avatar_url, school_id")
            .eq("school_id", schoolId)
            .limit(400)
        )
      );
      queries.push(
        safeSelect(() =>
          supabase.from("schools").select("*").eq("id", schoolId).limit(5)
        )
      );
      queries.push(
        safeSelect(() =>
          supabase
            .from("teachers")
            .select("id, user_id, first_name, last_name, full_name, email, username, phone, school_id")
            .eq("school_id", schoolId)
            .limit(300)
        )
      );
      queries.push(
        safeSelect(() =>
          supabase
            .from("students")
            .select("id, user_id, parent_user_id, first_name, last_name, full_name, email, student_email, parent_name, parent_email, parent_username, class_level, class_name, school_id")
            .eq("school_id", schoolId)
            .limit(600)
        )
      );
      queries.push(
        safeSelect(() =>
          supabase
            .from("staff")
            .select("*")
            .eq("school_id", schoolId)
            .limit(300)
        )
      );
    } else {
      queries.push(
        safeSelect(() =>
          supabase
            .from("profiles")
            .select("id, full_name, username, email, role, avatar_url, school_id")
            .limit(500)
        )
      );
      queries.push(safeSelect(() => supabase.from("schools").select("*").limit(200)));
      queries.push(Promise.resolve([]));
      queries.push(Promise.resolve([]));
      queries.push(Promise.resolve([]));
    }

    if (includeAdmins) {
      queries.push(
        safeSelect(() =>
          supabase
            .from("profiles")
            .select("id, full_name, username, email, role, avatar_url, school_id")
            .in("role", ["administrator", "platform_admin", "super_admin", "admin"])
            .limit(60)
        )
      );
    } else {
      queries.push(Promise.resolve([]));
    }

    const dmPartnersPromise = isUuid(myUid)
      ? safeSelect(() =>
          supabase
            .from("direct_messages")
            .select("sender_id, recipient_id, created_at")
            .or(`sender_id.eq.${myUid},recipient_id.eq.${myUid}`)
            .order("created_at", { ascending: false })
            .limit(120)
        )
      : Promise.resolve([]);

    const [
      schoolProfiles,
      schoolsRows,
      teachersRows,
      studentsRows,
      staffRows,
      adminProfiles,
      recentDmRows
    ] = await Promise.all([...queries, dmPartnersPromise]);

    const registerProfile = (p) => {
      if (!p || !isUuid(p.id)) return;
      if (p.email) emailToProfile.set(String(p.email).trim().toLowerCase(), p);
      addOrMerge(p.id, {
        name: p.full_name || p.username,
        username: p.username,
        email: p.email,
        role: p.role,
        avatar_url: p.avatar_url,
        school_id: p.school_id
      });
    };

    schoolProfiles.forEach(registerProfile);
    adminProfiles.forEach((p) => {
      if (!p || !isUuid(p.id)) return;
      if (p.email) emailToProfile.set(String(p.email).trim().toLowerCase(), p);
      addOrMerge(p.id, {
        name: p.full_name || "ACCESS UG Admin",
        username: p.username,
        email: p.email,
        role: p.role || "administrator",
        roleLabel: "Platform Admin",
        subtitle: "ACCESS UG Platform Administration",
        avatar_url: p.avatar_url,
        school_id: p.school_id
      });
    });

    const emailsToLookup = new Set();
    schoolsRows.forEach((s) => {
      const em = String(s.email || "").trim().toLowerCase();
      if (em && !emailToProfile.has(em)) emailsToLookup.add(em);
    });
    teachersRows.forEach((t) => {
      const em = String(t.email || "").trim().toLowerCase();
      if (!isUuid(t.user_id) && em && !emailToProfile.has(em)) emailsToLookup.add(em);
    });
    staffRows.forEach((st) => {
      const em = String(st.email || "").trim().toLowerCase();
      if (!isUuid(st.user_id) && em && !emailToProfile.has(em)) emailsToLookup.add(em);
    });
    studentsRows.forEach((st) => {
      [st.email, st.student_email, st.parent_email].forEach((raw) => {
        const em = String(raw || "").trim().toLowerCase();
        if (em && !emailToProfile.has(em)) emailsToLookup.add(em);
      });
    });

    const emailArr = Array.from(emailsToLookup);
    for (let i = 0; i < emailArr.length; i += 80) {
      const extraProfiles = await safeSelect(() =>
        supabase
          .from("profiles")
          .select("id, full_name, username, email, role, avatar_url, school_id")
          .in("email", emailArr.slice(i, i + 80))
          .limit(100)
      );
      extraProfiles.forEach(registerProfile);
    }

    const partnerIds = new Set();
    recentDmRows.forEach((m) => {
      const other = m.sender_id === myUid ? m.recipient_id : m.sender_id;
      if (isUuid(other) && !byUid.has(other) && (!excludeSelf || other !== myUid)) {
        partnerIds.add(other);
      }
    });
    if (partnerIds.size > 0) {
      const partnerProfiles = await safeSelect(() =>
        supabase
          .from("profiles")
          .select("id, full_name, username, email, role, avatar_url, school_id")
          .in("id", Array.from(partnerIds).slice(0, 80))
      );
      partnerProfiles.forEach(registerProfile);
    }

    schoolsRows.forEach((s) => {
      const emailKey = String(s.email || "").trim().toLowerCase();
      const matched = emailToProfile.get(emailKey);
      const ownerUid = cleanId(s.user_id) || cleanId(s.owner_id) || (matched && cleanId(matched.id)) || "";
      if (ownerUid) {
        addOrMerge(ownerUid, {
          name: (matched && matched.full_name) || s.name || s.school_name || "School Administration",
          email: s.email || (matched && matched.email) || "",
          role: "school",
          roleLabel: "School Administration",
          subtitle: s.name || s.school_name || "School Administration",
          avatar_url: matched && matched.avatar_url,
          school_id: s.id
        });
      }
    });

    teachersRows.forEach((t) => {
      const emailKey = String(t.email || "").trim().toLowerCase();
      const matched = emailToProfile.get(emailKey);
      const uid = cleanId(t.user_id) || (matched && cleanId(matched.id)) || "";
      if (!uid) return;
      const fullName = t.full_name || `${t.first_name || ""} ${t.last_name || ""}`.trim();
      addOrMerge(uid, {
        name: fullName || (matched && matched.full_name) || t.email,
        username: t.username || (matched && matched.username) || "",
        email: t.email || (matched && matched.email) || "",
        role: "teacher",
        roleLabel: "Teacher",
        subtitle: "Teaching Staff",
        school_id: t.school_id || schoolId
      });
    });

    staffRows.forEach((st) => {
      const emailKey = String(st.email || "").trim().toLowerCase();
      const matched = emailToProfile.get(emailKey);
      const uid = cleanId(st.user_id) || (matched && cleanId(matched.id)) || "";
      if (!uid) return;
      const fullName = st.full_name || `${st.first_name || ""} ${st.last_name || ""}`.trim();
      const rVal = st.role || st.staff_role || "staff";
      addOrMerge(uid, {
        name: fullName || (matched && matched.full_name) || st.email,
        email: st.email || (matched && matched.email) || "",
        role: rVal,
        roleLabel: formatRoleLabel(rVal),
        subtitle: st.department || formatRoleLabel(rVal),
        school_id: st.school_id || schoolId
      });
    });

    studentsRows.forEach((st) => {
      const sEmail = st.email || st.student_email || "";
      const emailKey = String(sEmail).trim().toLowerCase();
      const matchedStu = emailToProfile.get(emailKey);
      const stuUid = cleanId(st.user_id) || (matchedStu && cleanId(matchedStu.id)) || "";
      const fullName = st.full_name || `${st.first_name || ""} ${st.last_name || ""}`.trim() || "Student";
      const clsTxt = st.class_level || st.class_name || "";
      if (stuUid) {
        addOrMerge(stuUid, {
          name: fullName,
          email: sEmail || (matchedStu && matchedStu.email) || "",
          role: "student",
          roleLabel: "Student",
          subtitle: clsTxt ? `Class: ${clsTxt}` : "Student",
          school_id: st.school_id || schoolId
        });
      }
      const pEmailKey = String(st.parent_email || "").trim().toLowerCase();
      const matchedPar = emailToProfile.get(pEmailKey);
      const parUid = cleanId(st.parent_user_id) || (matchedPar && cleanId(matchedPar.id)) || "";
      if (parUid) {
        addOrMerge(parUid, {
          name: st.parent_name || (matchedPar && matchedPar.full_name) || `Parent of ${fullName}`,
          email: st.parent_email || (matchedPar && matchedPar.email) || "",
          role: "parent",
          roleLabel: "Parent / Guardian",
          subtitle: `Parent of ${fullName}${clsTxt ? ` (${clsTxt})` : ""}`,
          school_id: st.school_id || schoolId
        });
      }
    });

    schoolProfiles.forEach((p) => {
      if (p.role === "school" && byUid.has(p.id)) {
        byUid.get(p.id).roleLabel = "School Administration";
      }
    });

    const priority = {
      administrator: 1,
      platform_admin: 1,
      super_admin: 1,
      admin: 1,
      school: 2,
      school_admin: 2,
      headteacher: 2,
      principal: 2,
      bursar: 3,
      staff: 3,
      teacher: 4,
      parent: 5,
      student: 6
    };

    return Array.from(byUid.values()).sort((a, b) => {
      const pa = priority[String(a.role || "").toLowerCase()] || 8;
      const pb = priority[String(b.role || "").toLowerCase()] || 8;
      if (pa !== pb) return pa - pb;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
  }

  async function hydrateMessagesAttachments(supabase, rows) {
    return Promise.all(
      (rows || []).map(async (m) => {
        const rawAtt = extractAttachmentRaw(m);
        const resolved = rawAtt ? await resolveAttachment(supabase, rawAtt) : "";
        return Object.assign({}, m, {
          _text: extractText(m),
          _attachmentRaw: rawAtt,
          _attachmentUrl: resolved
        });
      })
    );
  }

  async function fetchConversation(supabase, myUid, otherUid, limit = 180) {
    if (!supabase || !isUuid(myUid) || !isUuid(otherUid)) return [];
    const { data, error } = await supabase
      .from("direct_messages")
      .select("*")
      .or(`and(sender_id.eq.${myUid},recipient_id.eq.${otherUid}),and(sender_id.eq.${otherUid},recipient_id.eq.${myUid})`)
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) throw error;
    return hydrateMessagesAttachments(supabase, data || []);
  }

  async function fetchConversations(supabase, myUid, directoryMap) {
    if (!supabase || !isUuid(myUid)) return [];
    const { data, error } = await supabase
      .from("direct_messages")
      .select("*")
      .or(`sender_id.eq.${myUid},recipient_id.eq.${myUid}`)
      .order("created_at", { ascending: false })
      .limit(250);
    if (error) return [];

    const threads = new Map();
    const missingProfileIds = new Set();

    (data || []).forEach((m) => {
      const other = m.sender_id === myUid ? m.recipient_id : m.sender_id;
      if (!isUuid(other)) return;
      const existing = threads.get(other);
      const text = extractText(m);
      const hasAtt = Boolean(extractAttachmentRaw(m));
      const isUnread = m.recipient_id === myUid && !m.read_at && !m.is_read;

      if (!existing) {
        threads.set(other, {
          partnerId: other,
          lastText: text || (hasAtt ? "Attachment" : ""),
          lastAt: m.created_at,
          unreadCount: isUnread ? 1 : 0,
          senderId: m.sender_id
        });
        if (!directoryMap || !directoryMap.has(other)) missingProfileIds.add(other);
      } else if (isUnread) {
        existing.unreadCount += 1;
      }
    });

    if (missingProfileIds.size > 0) {
      const profs = await safeSelect(() =>
        supabase
          .from("profiles")
          .select("id, full_name, username, email, role, avatar_url, school_id")
          .in("id", Array.from(missingProfileIds).slice(0, 80))
      );
      profs.forEach((p) => {
        if (directoryMap && p && isUuid(p.id)) {
          const nm = p.full_name || p.username || p.email || "ACCESS UG User";
          directoryMap.set(p.id, {
            id: p.id,
            name: nm,
            full_name: nm,
            username: p.username || "",
            email: p.email || "",
            role: p.role || "",
            roleLabel: formatRoleLabel(p.role),
            subtitle: formatRoleLabel(p.role),
            avatar_url: p.avatar_url || "",
            school_id: p.school_id || ""
          });
        }
      });
    }

    return Array.from(threads.values()).map((t) => {
      const profile = directoryMap && directoryMap.get(t.partnerId);
      return Object.assign({}, t, {
        name: (profile && (profile.full_name || profile.name)) || "ACCESS UG User",
        role: (profile && profile.role) || "",
        roleLabel: (profile && profile.roleLabel) || "User",
        email: (profile && profile.email) || "",
        avatar_url: (profile && profile.avatar_url) || ""
      });
    });
  }

  async function markThreadRead(supabase, myUid, otherUid) {
    if (!supabase || !isUuid(myUid) || !isUuid(otherUid)) return;
    try {
      await supabase
        .from("direct_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("sender_id", otherUid)
        .eq("recipient_id", myUid)
        .is("read_at", null);
    } catch (_) {}
  }

  async function insertNotificationAlert(supabase, recipientId, schoolId, title, message, type) {
    const candidates = [
      {
        recipient_user_id: recipientId,
        school_id: isUuid(schoolId) ? schoolId : null,
        title,
        message,
        type: type || "direct_message",
        is_read: false
      },
      {
        recipient_user_id: recipientId,
        title,
        message,
        type: type || "direct_message",
        is_read: false
      },
      {
        recipient_user_id: recipientId,
        title,
        message,
        type: "info",
        is_read: false
      }
    ];
    for (const np of candidates) {
      try {
        const { error } = await supabase.from("notifications").insert(np);
        if (!error) return true;
      } catch (_) {}
    }
    return false;
  }

  async function sendDirectMessage(opts) {
    const {
      supabase,
      senderId,
      senderName,
      recipientId,
      schoolId,
      text,
      attachmentUrl,
      skipNotification = false
    } = opts || {};

    if (!supabase) throw new Error("Database client unavailable.");
    if (!isUuid(senderId)) throw new Error("Your session ID is missing.");
    if (!isUuid(recipientId)) throw new Error("Selected recipient does not have an active user account.");

    const cleanText = String(text || "").trim();
    const cleanAtt = String(attachmentUrl || "").trim() || null;
    if (!cleanText && !cleanAtt) throw new Error("Message cannot be empty.");

    const payloads = [];
    const base = { sender_id: senderId, recipient_id: recipientId };
    if (isUuid(schoolId)) {
      payloads.push(Object.assign({}, base, { school_id: schoolId, body: cleanText || null, attachment_url: cleanAtt }));
      payloads.push(Object.assign({}, base, { school_id: schoolId, message: cleanText || "(Attachment)", attachment_url: cleanAtt }));
    }
    payloads.push(Object.assign({}, base, { body: cleanText || null, attachment_url: cleanAtt }));
    payloads.push(Object.assign({}, base, { message: cleanText || "(Attachment)", attachment_url: cleanAtt }));
    payloads.push(Object.assign({}, base, { content: cleanText || "(Attachment)", image_url: cleanAtt }));
    payloads.push(Object.assign({}, base, { content: cleanText || "(Attachment)" }));

    let inserted = null;
    let lastError = null;
    for (const payload of payloads) {
      const { data, error } = await supabase.from("direct_messages").insert(payload).select("*").maybeSingle();
      if (!error) {
        inserted = data || payload;
        lastError = null;
        break;
      }
      lastError = error;
    }
    if (lastError && !inserted) throw lastError;

    if (!skipNotification) {
      const snippet = cleanText ? cleanText.slice(0, 140) : "Sent an image or file attachment.";
      const notifTitle = `Message from ${senderName || "ACCESS UG User"}`;
      await insertNotificationAlert(supabase, recipientId, schoolId, notifTitle, snippet, "direct_message");
    }

    emitBusEvent({
      kind: "direct_message",
      senderId,
      recipientId,
      schoolId: schoolId || null
    });

    return inserted;
  }

  async function dispatchBroadcastNotifications(opts) {
    const {
      supabase,
      schoolId,
      senderId,
      senderName,
      recipientIds = [],
      title,
      body,
      priority = "normal",
      audience = "all",
      targets = []
    } = opts || {};

    if (!supabase) throw new Error("Database client unavailable.");
    const cleanTitle = String(title || "School Announcement").trim();
    const cleanBody = String(body || "").trim();
    const validIds = Array.from(new Set((recipientIds || []).filter(isUuid)));
    const deliveredSet = new Set();
    let dmDelivered = 0;

    const variants = [
      (uid) => ({ recipient_user_id: uid, school_id: isUuid(schoolId) ? schoolId : null, type: priority === "urgent" ? "urgent" : "announcement", title: cleanTitle, message: cleanBody, is_read: false }),
      (uid) => ({ recipient_user_id: uid, type: "announcement", title: cleanTitle, message: cleanBody, is_read: false }),
      (uid) => ({ recipient_user_id: uid, type: "info", title: cleanTitle, message: cleanBody, is_read: false })
    ];

    if (validIds.length > 0) {
      let workingVariant = null;
      for (const buildRow of variants) {
        const test = await supabase.from("notifications").insert(validIds.slice(0, 80).map(buildRow));
        if (!test.error) {
          workingVariant = buildRow;
          validIds.slice(0, 80).forEach((id) => deliveredSet.add(id));
          for (let i = 80; i < validIds.length; i += 80) {
            const chunk = validIds.slice(i, i + 80);
            const cr = await supabase.from("notifications").insert(chunk.map(buildRow));
            if (!cr.error) chunk.forEach((id) => deliveredSet.add(id));
          }
          break;
        }
        const msg = String(test.error?.message || "").toLowerCase();
        if ((msg.includes("foreign key") || msg.includes("row-level") || msg.includes("violates")) && !msg.includes("column") && !msg.includes("check constraint")) {
          workingVariant = buildRow;
          break;
        }
      }

      const remaining = validIds.filter((id) => !deliveredSet.has(id));
      if (remaining.length > 0) {
        const builder = workingVariant || variants[1];
        await Promise.allSettled(
          remaining.map(async (uid) => {
            const r = await supabase.from("notifications").insert(builder(uid));
            if (!r.error) deliveredSet.add(uid);
          })
        );
      }

      const undelivered = validIds.filter((id) => !deliveredSet.has(id));
      if (undelivered.length > 0 && isUuid(senderId)) {
        const dmText = `📢 [${priority === "urgent" ? "URGENT " : ""}${cleanTitle}]\n${cleanBody}`;
        await Promise.allSettled(
          undelivered.map(async (uid) => {
            try {
              await sendDirectMessage({
                supabase,
                senderId,
                senderName: senderName || "Administration",
                recipientId: uid,
                schoolId,
                text: dmText,
                skipNotification: true
              });
              dmDelivered++;
            } catch (_) {}
          })
        );
      }
    }

    const bcPayload = {
      id: `local_bc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      school_id: schoolId || null,
      sender_id: senderId || null,
      sender_name: senderName || "Administration",
      title: cleanTitle,
      message: cleanBody,
      body: cleanBody,
      priority,
      audience,
      targets,
      created_at: new Date().toISOString()
    };

    const key = isUuid(schoolId)
      ? `accessug_shared_broadcasts_school_${schoolId}`
      : "accessug_shared_broadcasts_all";
    try {
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      list.unshift(bcPayload);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 60)));
    } catch (_) {}

    emitBusEvent({
      kind: "broadcast",
      senderId: senderId || null,
      schoolId: schoolId || null,
      audience
    });

    return {
      insertedCount: deliveredSet.size,
      dmCount: dmDelivered,
      totalDelivered: deliveredSet.size + dmDelivered,
      recipientCount: validIds.length
    };
  }

  function matchesLocalBroadcastAudience(bc, role, studentName, studentClass) {
    const aud = String(bc.audience || "all").toLowerCase();
    const r = String(role || "").toLowerCase();
    if (aud === "all" || aud === "everyone") return true;
    if (["school", "school_admin", "administrator", "platform_admin", "super_admin", "admin"].includes(r)) return true;
    if (aud === "teachers" || aud === "teacher" || aud === "staff") return r === "teacher" || r === "staff";
    if (aud === "students" || aud === "student" || aud === "learners" || aud === "all_my_students") return r === "student" || r === "parent";
    if (aud === "parents" || aud === "parent" || aud === "parents_all") return r === "parent" || r === "student";
    if (aud === "specific_classes" || aud === "class" || aud === "parents_class") {
      const cls = String(studentClass || "").trim().toLowerCase();
      return Boolean(cls && Array.isArray(bc.targets) && bc.targets.some((t) => String(t).trim().toLowerCase() === cls));
    }
    if (aud === "specific_students" || aud === "individual" || aud === "selected_students") {
      const nm = String(studentName || "").trim().toLowerCase();
      return Boolean(nm && Array.isArray(bc.targets) && bc.targets.some((t) => String(t).trim().toLowerCase() === nm));
    }
    return true;
  }

  async function loadMergedNotifications(opts) {
    const {
      supabase,
      userId,
      recipientIds,
      schoolId,
      role,
      studentName,
      studentClass,
      limit = 80,
      readStorageKey
    } = opts || {};

    const localReadSet = getReadSet(readStorageKey);
    const items = [];
    const seenIds = new Set();
    const targetIds = Array.from(new Set([userId, ...(recipientIds || [])].filter(isUuid)));

    // 1. Notifications table (recipient_user_id)
    if (supabase && targetIds.length > 0) {
      const notifRows = await safeSelect(() =>
        supabase
          .from("notifications")
          .select("*")
          .in("recipient_user_id", targetIds)
          .order("created_at", { ascending: false })
          .limit(limit)
      );
      notifRows.forEach((n) => {
        const id = String(n.id);
        if (seenIds.has(id)) return;
        seenIds.add(id);
        const isRead = Boolean(n.is_read || n.read || localReadSet.has(id));
        items.push({
          id,
          db_id: n.id,
          title: n.title || "Notification",
          message: n.message || n.body || n.content || "",
          body: n.body || n.message || n.content || "",
          type: n.type || "info",
          is_read: isRead,
          created_at: n.created_at,
          sender_id: n.sender_id || null,
          source: "notifications"
        });
      });
    }

    // 2. Incoming Direct Messages (broadcasts + regular DMs without duplicate notif rows)
    if (supabase && isUuid(userId)) {
      const dmRows = await safeSelect(() =>
        supabase
          .from("direct_messages")
          .select("*")
          .eq("recipient_id", userId)
          .order("created_at", { ascending: false })
          .limit(60)
      );

      const senderIds = Array.from(new Set(dmRows.map((d) => d.sender_id).filter(isUuid)));
      const senderNames = new Map();
      if (senderIds.length > 0) {
        const profs = await safeSelect(() =>
          supabase.from("profiles").select("id, full_name, username, email, role").in("id", senderIds.slice(0, 80))
        );
        profs.forEach((p) => {
          senderNames.set(p.id, p.full_name || p.username || p.email || formatRoleLabel(p.role));
        });
      }

      dmRows.forEach((dm) => {
        const rawText = extractText(dm);
        const att = extractAttachmentRaw(dm);
        if (!rawText && !att) return;

        const isBroadcastCopy = /^📢|\[.*broadcast|\[announcement/i.test(rawText);
        const dmTs = new Date(dm.created_at || 0).getTime();
        const senderLabel = senderNames.get(dm.sender_id) || "ACCESS UG User";

        const snippet = rawText.replace(/^📢\s*/, "").slice(0, 35).toLowerCase();
        const alreadyInNotifs = items.some((existing) => {
          const exTs = new Date(existing.created_at || 0).getTime();
          if (Math.abs(exTs - dmTs) > 25000) return false;
          const exBody = String(existing.message || existing.body || "").toLowerCase();
          return (snippet && exBody.includes(snippet)) || existing.title === `Message from ${senderLabel}`;
        });
        if (alreadyInNotifs) return;

        const syntheticId = `${isBroadcastCopy ? "dm_bc_" : "dm_msg_"}${dm.id}`;
        if (seenIds.has(syntheticId)) return;
        seenIds.add(syntheticId);

        let title = `Message from ${senderLabel}`;
        let bodyText = rawText || "Sent an image or file attachment";
        if (isBroadcastCopy) {
          const lines = rawText.replace(/^📢\s*/, "").split("\n");
          title = lines[0] ? lines[0].slice(0, 90) : "School Broadcast";
          bodyText = lines.slice(1).join("\n").trim() || rawText;
        }

        const isRead = Boolean(dm.read_at || dm.is_read || localReadSet.has(syntheticId));
        items.push({
          id: syntheticId,
          db_id: null,
          dm_id: dm.id,
          sender_id: dm.sender_id,
          sender_name: senderLabel,
          title,
          message: bodyText,
          body: bodyText,
          type: isBroadcastCopy ? "announcement" : "direct_message",
          is_read: isRead,
          created_at: dm.created_at,
          source: "direct_messages"
        });
      });
    }

    // 3. Shared local cross-portal broadcasts
    const localKeys = ["accessug_shared_broadcasts_all"];
    if (isUuid(schoolId)) localKeys.push(`accessug_shared_broadcasts_school_${schoolId}`);
    localKeys.forEach((key) => {
      try {
        const list = JSON.parse(localStorage.getItem(key) || "[]");
        if (!Array.isArray(list)) return;
        list.forEach((bc) => {
          if (!bc || !bc.title) return;
          if (!matchesLocalBroadcastAudience(bc, role, studentName, studentClass)) return;
          const bcTs = new Date(bc.created_at || 0).getTime();
          const already = items.some(
            (ex) => ex.title === bc.title && Math.abs(new Date(ex.created_at || 0).getTime() - bcTs) < 60000
          );
          if (already) return;
          const sid = String(bc.id || `local_bc_${bcTs}`);
          if (seenIds.has(sid)) return;
          seenIds.add(sid);
          items.push({
            id: sid,
            db_id: null,
            sender_id: bc.sender_id || null,
            sender_name: bc.sender_name || "Administration",
            title: bc.title,
            message: bc.message || bc.body || "",
            body: bc.body || bc.message || "",
            type: bc.priority === "urgent" ? "urgent" : "announcement",
            is_read: localReadSet.has(sid),
            created_at: bc.created_at,
            source: "local_broadcast"
          });
        });
      } catch (_) {}
    });

    items.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    return items.slice(0, limit);
  }

  async function markNotificationRead(opts) {
    const { supabase, id, readStorageKey, dmId } = opts || {};
    const strId = String(id || "");
    if (!strId) return;
    const set = getReadSet(readStorageKey);
    set.add(strId);
    saveReadSet(readStorageKey, set);

    if (supabase) {
      if (!strId.startsWith("dm_") && !strId.startsWith("local_")) {
        try {
          await supabase.from("notifications").update({ is_read: true }).eq("id", strId);
        } catch (_) {}
      }
      const resolvedDmId =
        dmId ||
        (strId.startsWith("dm_msg_")
          ? strId.replace("dm_msg_", "")
          : strId.startsWith("dm_bc_")
          ? strId.replace("dm_bc_", "")
          : "");
      if (resolvedDmId) {
        try {
          await supabase.from("direct_messages").update({ read_at: new Date().toISOString() }).eq("id", resolvedDmId);
        } catch (_) {}
      }
    }
    emitBusEvent({ kind: "notif_read", id: strId });
  }

  async function markAllNotificationsRead(opts) {
    const { supabase, userId, recipientIds, items = [], readStorageKey } = opts || {};
    const set = getReadSet(readStorageKey);
    (items || []).forEach((it) => {
      if (it && it.id != null) set.add(String(it.id));
    });
    saveReadSet(readStorageKey, set);

    const targetIds = Array.from(new Set([userId, ...(recipientIds || [])].filter(isUuid)));
    if (supabase && targetIds.length > 0) {
      try {
        await supabase.from("notifications").update({ is_read: true }).in("recipient_user_id", targetIds).eq("is_read", false);
      } catch (_) {}
    }
    if (supabase && isUuid(userId)) {
      try {
        await supabase.from("direct_messages").update({ read_at: new Date().toISOString() }).eq("recipient_id", userId).is("read_at", null);
      } catch (_) {}
    }
    emitBusEvent({ kind: "notif_read_all", userId: userId || null });
  }

  function subscribeLiveMessaging(opts) {
    const {
      supabase,
      userId,
      onDirectMessage,
      onNotification,
      onAnyChange
    } = opts || {};

    const cleanups = [];

    if (supabase && isUuid(userId)) {
      const suffix = `${userId.slice(0, 8)}_${Math.random().toString(36).slice(2, 6)}`;
      const dmChannel = supabase
        .channel(`accessug_dm_live_${suffix}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, (payload) => {
          const row = payload && payload.new;
          if (!row) return;
          if (row.sender_id === userId || row.recipient_id === userId) {
            if (typeof onDirectMessage === "function") onDirectMessage(row);
            if (typeof onAnyChange === "function") onAnyChange("direct_message", row);
          }
        })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "direct_messages" }, (payload) => {
          const row = payload && payload.new;
          if (!row) return;
          if (row.sender_id === userId || row.recipient_id === userId) {
            if (typeof onDirectMessage === "function") onDirectMessage(row);
          }
        })
        .subscribe();

      const notifChannel = supabase
        .channel(`accessug_notif_live_${suffix}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `recipient_user_id=eq.${userId}` }, (payload) => {
          if (typeof onNotification === "function") onNotification(payload);
          if (typeof onAnyChange === "function") onAnyChange("notification", payload && payload.new);
        })
        .subscribe();

      cleanups.push(() => {
        try { supabase.removeChannel(dmChannel); } catch (_) {}
        try { supabase.removeChannel(notifChannel); } catch (_) {}
      });
    }

    try {
      if (typeof BroadcastChannel !== "undefined") {
        const bc = new BroadcastChannel(BUS_NAME);
        bc.onmessage = (ev) => {
          const d = ev && ev.data;
          if (!d) return;
          if (d.kind === "direct_message" && typeof onDirectMessage === "function") onDirectMessage(d);
          if ((d.kind === "broadcast" || d.kind === "notif_read" || d.kind === "notif_read_all") && typeof onNotification === "function") onNotification(d);
          if (typeof onAnyChange === "function") onAnyChange(d.kind || "bus", d);
        };
        cleanups.push(() => {
          try { bc.close(); } catch (_) {}
        });
      }
    } catch (_) {}

    const onStorage = (ev) => {
      if (!ev || ev.key !== PING_KEY || !ev.newValue) return;
      try {
        const d = JSON.parse(ev.newValue);
        if (d.kind === "direct_message" && typeof onDirectMessage === "function") onDirectMessage(d);
        if ((d.kind === "broadcast" || d.kind === "notif_read" || d.kind === "notif_read_all") && typeof onNotification === "function") onNotification(d);
        if (typeof onAnyChange === "function") onAnyChange(d.kind || "storage", d);
      } catch (_) {}
    };
    window.addEventListener("storage", onStorage);
    cleanups.push(() => window.removeEventListener("storage", onStorage));

    return () => cleanups.forEach((fn) => fn());
  }

  global.ACCESSUG_MSG = {
    UUID_RE,
    isUuid,
    formatRoleLabel,
    extractText,
    extractAttachmentRaw,
    resolveAttachment,
    uploadAttachment,
    resolveCrossPortalDirectory,
    fetchConversation,
    fetchConversations,
    markThreadRead,
    sendDirectMessage,
    dispatchBroadcastNotifications,
    loadMergedNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    subscribeLiveMessaging,
    emitBusEvent
  };
})(window);
