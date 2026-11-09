// Service Worker の登録。CSP でインラインスクリプトを減らすため layout.tsx から外に出している。
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js");
  });
}
