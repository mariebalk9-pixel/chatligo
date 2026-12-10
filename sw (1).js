// Chatligo : service worker (installation de l'appli + notifications push).
// Aucune mise en cache : le site est toujours à jour.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function () {});

self.addEventListener("push", function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "Chatligo", body: e.data ? e.data.text() : "" }; }
  var title = d.title || "Chatligo";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    icon: "/favicon-192.png",
    badge: "/favicon-192.png",
    tag: d.tag || "chatligo",
    renotify: true,
    data: { url: d.url || "/" }
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf(self.location.origin) === 0 && "focus" in c) {
        c.postMessage({ go: url.indexOf("go=msgs") > -1 ? "msgs" : "home" });
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
