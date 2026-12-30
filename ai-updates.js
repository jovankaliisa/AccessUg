/* Access UG: tells Access AI about current features (and, for the school admin, live requests and spending).
   It adds to the context each AI question already sends. Database rules still decide what each person can read. */
(function () {
  var page = (location.pathname.split("/").pop() || "").replace(".html", "");
  var common = [
    "Inbox, Contacts and Messages are three tabs: Inbox holds notifications, Contacts lists people at the school, Messages holds direct chats (Start chat button).",
    "Offline: recently viewed data stays available and most changes wait on the device, then sync when internet returns. Changes the server rejects are listed for review.",
    "The school's uploaded logo shows at the top of the menu."
  ];
  var staff = [
    "Staff have their own dashboards: Bursar, Cleaner, Cook, Driver, Lab Technician, Nurse, Secretary and Security, each with Contacts, Inbox and Messages.",
    "Staff ask for equipment under 'Equipment Request' (the bursar's is 'Requests & Spending'). The school admin and bursar are notified and can approve, reject or pay.",
    "Bursar spending (Expense & Petty Cash Ledger, or Requests & Spending) is saved to the school's expense book, limited to fees learners have paid, needs internet and cannot be deleted. The school admin sees it under 'Requests & Spending'."
  ];
  var byPage = {
    "school-dashboard": staff.concat(["The school admin menu also has Rollover & Alumni, Campus Operations, Ugandan Payroll, DPPA Privacy Center, Report Card Studio, School Logo, Subscription, Ops pages (sickbay, kitchen, visitors, transport, sanitation, labs, security) and Co-Admin RBAC."]),
    "admin-dashboard": staff
  };
  var facts = common.concat(byPage[page] || []);

  async function finance() {
    try {
      var db = window.supabaseClient, w = await db.rpc("ag_my_workspace"), id = w.data && w.data.school_id;
      if (!id) return null;
      var r = await Promise.all([
        db.rpc("school_funds", { p_school: id }),
        db.from("staff_requests").select("item,quantity,est_cost,priority,status,requester_name,requester_role,spent,created_at").eq("school_id", id).order("created_at", { ascending: false }).limit(25),
        db.from("school_expenses").select("description,amount,spent_by_name,created_at").eq("school_id", id).order("created_at", { ascending: false }).limit(25)
      ]);
      return { fundsUGX: r[0].data || "unavailable", equipmentRequests: r[1].error ? "unavailable" : r[1].data, spending: r[2].error ? "unavailable" : r[2].data };
    } catch (e) { return null; }
  }

  var send = window.fetch;
  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("access-ai") >= 0 && init && typeof init.body === "string") {
      try {
        var body = JSON.parse(init.body), extra = { platformUpdates: facts };
        if (page === "school-dashboard") {
          var money = await Promise.race([finance(), new Promise(function (ok) { setTimeout(function () { ok(null); }, 3500); })]);
          if (money) extra.requestsAndSpending = money;
        }
        body.contextData = Object.assign(extra, body.contextData || {});   // first, so a long context cannot cut it off
        init = Object.assign({}, init, { body: JSON.stringify(body) });
      } catch (e) {}
    }
    return send.call(window, input, init);
  };
})();
