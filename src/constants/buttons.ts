// ボタンの形（主ボタン・紺のボタン・LINE で共通）。"use client" のファイルから export した文字列は
// サーバーコンポーネントで使えないため、ここに置く。
// ボタン全体は動かさない（浮く・拡大・影なし）。hover で動くのは右端の矢印カプセル（ArrowCapsule）だけ。
// 矢印付きは文字とカプセルを並べ、右の余白をカプセルに合わせて詰める（カプセルの上下左右が 8px）
const BUTTON_SHAPE = "items-center min-h-12 rounded-full font-bold text-base";
const WITH_ARROW = "gap-4 pl-7 pr-2 py-2 whitespace-nowrap";
const WITHOUT_ARROW = "justify-center gap-2 px-7 py-3 whitespace-nowrap";
// 幅いっぱいのときは、文字が見た目の中央に来るよう、左の余白をカプセル＋間隔＋右余白（52+16+8px）にそろえる
const FULL_WIDTH_WITH_ARROW = "flex w-full gap-4 pl-[76px] pr-2 py-2 whitespace-nowrap";
// 幅いっぱいのボタンの中で、文字を中央に置く span 用
export const BUTTON_LABEL_FULL_CLASS = "flex-1 text-center";

// 黄色の主ボタン（文字＋右端に矢印カプセル）
export const PRIMARY_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// 紺のボタン。主ボタンと同じ形で、地が紺・文字がクリーム。矢印カプセルは tone="honey"（蜜色の地に紺の矢印）を使う
export const NAVY_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITH_ARROW} bg-[#092040] text-[#FFFFF0]`;
// 紺のボタンで、移動しない操作（再試行する・絞り込みをリセット・N件を表示）用。矢印カプセルは付けない
export const NAVY_ACTION_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITHOUT_ARROW} bg-[#092040] text-[#FFFFF0]`;
// 枠線のボタン。紺の線だけで、hover で紺に塗られる（hover の反応はこれ1つなので矢印カプセルは付けない）
export const OUTLINE_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITHOUT_ARROW} border-2 border-[#092040] text-[#092040] transition-colors hover:bg-[#092040] hover:text-[#FFFFF0]`;

// 応募ボタン（詳細ページとモバイル固定バーで共通）。主ボタンの幅いっぱい版
export const APPLY_BUTTON_CLASS = `${BUTTON_SHAPE} ${FULL_WIDTH_WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// モバイルの本文中にある応募ボタンの id。これが画面に入っている間はモバイル固定バーを隠す
export const INLINE_APPLY_BUTTON_ID = "apply-button-inline";
export const SIDEBAR_APPLY_BUTTON_ID = "apply-button-sidebar";

// LINE への誘導（LINE ポップアップ・探すページの結果ゼロ・記事ページの LINE 案内・締切後の案内で共通）。
// 主ボタンと同じ形を LINE の緑で。LINE のロゴを左に置くので矢印カプセルは付けない（hover で動くものはない）。
// 狭い場所（ポップアップ・スマホ）でもはみ出さないよう、左右の余白を詰め、長い文言は折り返す
export const LINE_BUTTON_CLASS = `flex w-full ${BUTTON_SHAPE} justify-center gap-2 px-4 py-3 text-center break-keep bg-[#06C755] text-white`;

// 締切済みの無効表示。応募ボタンと同じピル形で紺8%の地と紺70%の文字
export const APPLY_BUTTON_DISABLED_CLASS = `flex w-full ${BUTTON_SHAPE} ${WITHOUT_ARROW} bg-line text-navy-sub cursor-not-allowed`;
