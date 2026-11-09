// 応募ボタン（詳細ページとモバイル固定バーで共通）。VIEW MORE と同じステッカー風（Honeyのピル＋白フチ＋Navy輪郭＋ずらした影）。
// "use client" のファイルから export した文字列はサーバーコンポーネントで使えないため、ここに置く。
export const APPLY_BUTTON_CLASS =
  "block w-full text-center rounded-full bg-[#FCBC2A] text-[#092040] font-black py-3 border-[3px] border-white shadow-[0_0_0_2px_#092040,3px_4px_0_rgba(9,32,64,0.9)] transition-transform duration-200 ease-out hover:-translate-y-0.5 active:scale-95 motion-reduce:transition-none";

// モバイルの本文中にある応募ボタンの id。これが画面に入っている間はモバイル固定バーを隠す
export const INLINE_APPLY_BUTTON_ID = "apply-button-inline";
export const SIDEBAR_APPLY_BUTTON_ID = "apply-button-sidebar";

// LINE 友だち追加ボタン（記事ページの LINE 案内と締切後の案内で共通）
export const LINE_BUTTON_CLASS =
  "flex items-center justify-center gap-2 w-full rounded-full bg-[#06C755] text-white font-bold text-sm py-3 transition-opacity duration-fast [@media(hover:hover)]:hover:opacity-90";

// 締切済みの無効表示。応募ボタンと同じピル形でグレー
export const APPLY_BUTTON_DISABLED_CLASS =
  "block w-full text-center rounded-full bg-gray-200 text-gray-500 font-black py-3 border-[3px] border-white cursor-not-allowed";
