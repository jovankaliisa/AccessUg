/* Access UG — background notifications. Add to the TOP of your sw.js:  importScripts("./sw-push.js"); */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    // stay quiet only if the screen in front is signed in as the person this alert is for
    var front = list.find(function (c) { return c.focused; });
    var who = !front ? Promise.resolve(null) : new Promise(function (ok) {
      var ch = new MessageChannel(); ch.port1.onmessage = function (m) { ok(m.data); };
      front.postMessage({ agWho: 1 }, [ch.port2]); setTimeout(function () { ok(null); }, 800);
    });
    return who.then(function (uid) {
      if (uid && uid === d.uid) return;
      return self.registration.showNotification(d.title || "Access UG", {
        body: d.body || "You have a new message.", tag: d.id, icon: d.image || "access-icon-192.png",
        badge: "access-badge.png", vibrate: [80, 40, 80], data: { id: d.id, url: d.url }
      });
    });
  }));
});
self.addEventListener("notificationclick", function (e) {
  var d = e.notification.data || {}; e.notification.close();
  var base = d.url || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    var open = list.find(function (c) { return c.url.split(/[?#]/)[0] === base; });
    if (open) { open.postMessage({ agOpen: d.id }); return open.focus(); }
    return self.clients.openWindow(base + (d.id ? "?open=" + encodeURIComponent(d.id) : ""));
  }));
});
