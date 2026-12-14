/* SB Job Clock (phone copy): keeps the page itself on the phone, so it opens at once, even with weak or no signal.
   Jobs are not here: they live in the page's own storage. Bump CACHE when the page changes;
   a new version shows up the time after it is first fetched. */
var CACHE = "sb-job-clock-v3";
var FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-512.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("sb-job-clock-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function pageCopy(req) { return req.mode === "navigate" ? caches.match("./index.html") : Promise.resolve(undefined); }
/* saved copy first; the network refreshes it in the background. Only a good (200) answer is ever saved. */
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  var update = fetch(req).then(function (res) {
    if (!res || !res.ok) return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(req, copy); }).then(function () { return res; }, function () { return res; });
  });
  e.waitUntil(update.then(null, function () {}));
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return update.then(function (res) {
      if (res && res.ok) return res;
      return pageCopy(req).then(function (h) { return h || res; });
    }, function (err) {
      return pageCopy(req).then(function (h) { if (h) return h; throw err; });
    });
  }));
});
