// ボタンの形（主ボタン・紺のボタン・LINE で共通）。"use client" のファイルから export した文字列は
// サーバーコンポーネントで使えないため、ここに置く。
// ボタン全体は動かさない（浮く・拡大・影なし）。hover で動くのは右端の矢印カプセル（ArrowCapsule）だけ。
// 矢印付きは文字とカプセルを並べ、右の余白をカプセルに合わせて詰める（カプセルの上下左右が 8px）
const BUTTON_SHAPE = "items-center gap-4 min-h-12 rounded-full font-bold text-base whitespace-nowrap";
const WITH_ARROW = "pl-7 pr-2 py-2";
const WITHOUT_ARROW = "justify-center px-7 py-3";
// 幅いっぱいのときは、文字が見た目の中央に来るよう、左の余白をカプセル＋間隔＋右余白（52+16+8px）にそろえる
const FULL_WIDTH_WITH_ARROW = "flex w-full pl-[76px] pr-2 py-2";
// 幅いっぱいのボタンの中で、文字を中央に置く span 用
export const BUTTON_LABEL_FULL_CLASS = "flex-1 text-center";

// 黄色の主ボタン（文字＋右端に矢印カプセル）
export const PRIMARY_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// 応募ボタン（詳細ページとモバイル固定バーで共通）。主ボタンの幅いっぱい版
export const APPLY_BUTTON_CLASS = `${BUTTON_SHAPE} ${FULL_WIDTH_WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// モバイルの本文中にある応募ボタンの id。これが画面に入っている間はモバイル固定バーを隠す
export const INLINE_APPLY_BUTTON_ID = "apply-button-inline";
export const SIDEBAR_APPLY_BUTTON_ID = "apply-button-sidebar";

// LINE 友だち追加ボタン（記事ページの LINE 案内と締切後の案内で共通）
export const LINE_BUTTON_CLASS =
  "flex items-center justify-center gap-2 w-full rounded-full bg-[#06C755] text-white font-bold text-sm py-3 transition-opacity duration-fast [@media(hover:hover)]:hover:opacity-90";

// 締切済みの無効表示。応募ボタンと同じピル形でグレー
export const APPLY_BUTTON_DISABLED_CLASS = `flex w-full ${BUTTON_SHAPE} ${WITHOUT_ARROW} bg-gray-200 text-gray-500 cursor-not-allowed`;
