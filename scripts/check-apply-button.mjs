// 応募ボタン・モバイル固定バーの締切まわりの回帰テスト。ビルドもサーバーも要らない。
//
//   npm run check:apply-button
//
// happy-dom の上で、実際のコンポーネント（src の .tsx）を React で描画して確かめる。ケースは check-apply-button.cases.tsx。
// 1つでも外れたら終了コード 1 で終わる。
import { register } from "node:module";
import { Window } from "happy-dom";

const window = new Window({
  url: "https://www.beelog-jp.com/posts/check-activity",
  settings: {
    // 応募リンクを押しても、実際にページを開いたり外のサイトへ通信したりしない
    navigation: {
      disableMainFrameNavigation: true,
      disableChildFrameNavigation: true,
      disableChildPageNavigation: true,
      disableFallbackToSetURL: true,
    },
    disableJavaScriptFileLoading: true,
    disableCSSFileLoading: true,
  },
});

// React DOM とコンポーネントが使うブラウザのものを、node の global に置く
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define("window", window);
for (const name of ["document", "navigator", "HTMLElement", "Element", "Node", "Event", "MouseEvent", "getComputedStyle"]) {
  define(name, window[name]);
}
// モバイル固定バーが使う。happy-dom にはないので、何もしないものを置く
class NoopIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
define("IntersectionObserver", NoopIntersectionObserver);
window.IntersectionObserver = NoopIntersectionObserver;
// React の act() をテストで使う合図
define("IS_REACT_ACT_ENVIRONMENT", true);

register("./tsx-loader.mjs", import.meta.url);
const { runApplyButtonChecks } = await import("./check-apply-button.cases.tsx");

const results = await runApplyButtonChecks();
for (const { name, ok } of results) console.log(`${ok ? "✓" : "✗"} ${name}`);
const failures = results.filter((r) => !r.ok).length;
console.log(failures === 0 ? `\nすべて通りました（${results.length}項目）` : `\n${failures}件が外れました`);

await window.happyDOM.close();
process.exit(failures === 0 ? 0 : 1);
