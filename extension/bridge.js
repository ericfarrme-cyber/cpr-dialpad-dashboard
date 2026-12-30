// Dashboard bridge — hands finished damage sweeps to the dashboard page
// Runs on cpr-dialpad-dashboard.vercel.app (content script). The page asks for the
// sweeps the extension is holding and saves them itself, under the signed-in
// person's own dashboard session; this script never sends anything anywhere and
// answers only the page it runs in.
(function () {
  function reply(type, payload) { window.postMessage(Object.assign({ source: "ft-extension", type: type }, payload || {}), window.location.origin); }
  window.addEventListener("message", function (e) {
    if (e.source !== window || e.origin !== window.location.origin) return;
    var m = e.data || {};
    if (m.source !== "ft-dashboard") return;
    if (m.type === "get-damage-sweeps") {
      chrome.storage.local.get(["ftDamageSweeps", "ftDamageSweepProgress"], function (got) {
        reply("damage-sweeps", { sweeps: (got.ftDamageSweeps || []).filter(function (x) { return x.status === "ready"; }), progress: got.ftDamageSweepProgress || null, version: chrome.runtime.getManifest().version });
      });
    }
    if (m.type === "mark-imported" && m.id) {
      chrome.storage.local.get("ftDamageSweeps", function (got) {
        var list = (got.ftDamageSweeps || []).map(function (x) { return x.id === m.id ? Object.assign({}, x, { status: "imported", imported_at: Date.now() }) : x; });
        chrome.storage.local.set({ ftDamageSweeps: list }, function () { reply("marked", { id: m.id }); });
      });
    }
  });
  reply("hello", { version: chrome.runtime.getManifest().version });
})();
