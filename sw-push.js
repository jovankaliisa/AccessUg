/* Access UG — background notifications. Add to the TOP of your sw.js:  importScripts("./sw-push.js"); */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    // the open, focused app already shows its own banner
    if (list.some(function (c) { return c.focused; })) return;
    return self.registration.showNotification(d.title || "Access UG", {
      body: d.body || "You have a new message.", tag: d.id, icon: d.image || "access-icon-192.png",
      badge: "access-badge.png", vibrate: [80, 40, 80], data: { id: d.id, url: d.url }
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
