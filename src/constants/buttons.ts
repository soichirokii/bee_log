// ボタンの形（主ボタン・紺のボタン・LINE で共通）。"use client" のファイルから export した文字列は
// サーバーコンポーネントで使えないため、ここに置く。
// ボタン全体は hover で動かさない（浮く・拡大・影なし）。hover で動くのは右端の矢印カプセル（ArrowCapsule）だけ。
// 押したときの反応は1つだけ：矢印付きは矢印カプセルが縮み（globals.css）、矢印のないものはボタン全体が縮む（PRESS）。
// 矢印付きは文字とカプセルを並べ、右の余白をカプセルに合わせて詰める（カプセルの上下左右が 8px）
const BUTTON_SHAPE = "items-center min-h-12 rounded-full font-bold text-base";
const WITH_ARROW = "gap-4 pl-7 pr-2 py-2 whitespace-nowrap";
const WITHOUT_ARROW = "justify-center gap-2 px-7 py-3 whitespace-nowrap";
// 矢印のないボタンの押下（幅いっぱいのものは浅く）。色は --dur-fast、縮みは --press-dur（押すと速く、離すとゆっくり）
const PRESS = "[transition:color_var(--dur-fast)_var(--ease-enter),background-color_var(--dur-fast)_var(--ease-enter),border-color_var(--dur-fast)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] active:scale-press";
const PRESS_WIDE = "[transition:color_var(--dur-fast)_var(--ease-enter),background-color_var(--dur-fast)_var(--ease-enter),border-color_var(--dur-fast)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] active:scale-press-wide";
// 幅いっぱいのときは、文字が見た目の中央に来るよう、左の余白をカプセル＋間隔＋右余白（52+16+8px）にそろえる
const FULL_WIDTH_WITH_ARROW = "flex w-full gap-4 pl-[76px] pr-2 py-2 whitespace-nowrap";
// 幅いっぱいのボタンの中で、文字を中央に置く span 用
export const BUTTON_LABEL_FULL_CLASS = "flex-1 text-center";

// 黄色の主ボタン（文字＋右端に矢印カプセル）
export const PRIMARY_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// 紺のボタン。主ボタンと同じ形で、地が紺・文字がクリーム。矢印カプセルは tone="honey"（蜜色の地に紺の矢印）を使う
export const NAVY_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITH_ARROW} bg-[#092040] text-[#FFFFF0]`;
// 紺のボタンで、移動しない操作（再試行する・絞り込みをリセット・N件を表示）用。矢印カプセルは付けない
export const NAVY_ACTION_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} ${WITHOUT_ARROW} ${PRESS} bg-[#092040] text-[#FFFFF0]`;
// 枠線のボタン。紺の線だけで、hover で紺に塗られる（hover の反応はこれ1つなので矢印カプセルは付けない）。
// 線の 2px ぶん上下左右の余白を減らし、塗りのボタン（48px）と並べても高さ・幅がそろうようにする
export const OUTLINE_BUTTON_CLASS = `inline-flex ${BUTTON_SHAPE} justify-center gap-2 px-[26px] py-2.5 whitespace-nowrap ${PRESS} border-2 border-[#092040] text-[#092040] hover:bg-[#092040] hover:text-[#FFFFF0]`;

// 応募ボタン（詳細ページとモバイル固定バーで共通）。主ボタンの幅いっぱい版
export const APPLY_BUTTON_CLASS = `${BUTTON_SHAPE} ${FULL_WIDTH_WITH_ARROW} bg-[#FCBC2A] text-[#092040]`;

// 「Googleカレンダーに追加」。応募ボタンの下に置く2番目のボタンなので、塗らずに細い線だけで控えめにする
export const CALENDAR_BUTTON_CLASS = `flex w-full ${BUTTON_SHAPE} justify-center gap-2 px-4 py-2.5 whitespace-nowrap ${PRESS_WIDE} border border-navy bg-surface text-navy hover:bg-navy hover:text-[#FFFFF0]`;

// モバイルの本文中にある応募ボタンの id。これが画面に入っている間はモバイル固定バーを隠す
export const INLINE_APPLY_BUTTON_ID = "apply-button-inline";
export const SIDEBAR_APPLY_BUTTON_ID = "apply-button-sidebar";

// LINE・X・Instagram のボタンの形（色は使う側で付ける）
export const FOLLOW_BUTTON_SHAPE_CLASS = `flex w-full ${BUTTON_SHAPE} justify-center gap-2 px-4 py-3 text-center break-keep ${PRESS_WIDE}`;

// LINE への誘導（LINE ポップアップ・探すページの結果ゼロ・記事ページの LINE 案内・締切後の案内で共通）。
// 主ボタンと同じ形を LINE の緑で。LINE のロゴを左に置くので矢印カプセルは付けない（hover で動くものはない）。
// 狭い場所（ポップアップ・スマホ）でもはみ出さないよう、左右の余白を詰め、長い文言は折り返す
export const LINE_BUTTON_CLASS = `${FOLLOW_BUTTON_SHAPE_CLASS} bg-[#06C755] text-white`;

// 締切済みの無効表示。応募ボタンと同じピル形で紺8%の地と紺70%の文字
export const APPLY_BUTTON_DISABLED_CLASS = `flex w-full ${BUTTON_SHAPE} ${WITHOUT_ARROW} bg-line text-navy cursor-not-allowed`;

// チップ（タグ・締切の月・絞り込みの選択肢）の押下。少し縮む（速さはボタンと同じ）
export const CHIP_PRESS_CLASS = "[transition:color_var(--dur-fast)_var(--ease-enter),background-color_var(--dur-fast)_var(--ease-enter),border-color_var(--dur-fast)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] active:scale-press";
// カード（活動カード・締切の月のカード）の hover。線と影はすぐ応える（--dur-base）。
// 写真の拡大は大きく動くのでゆっくり（--dur-slow、ActivityCard の IMAGE_ZOOM_CLASS）。
// 押下の縮みは --press-dur（押すと速く、離すとゆっくり）にするため、transition は性質ごとに書く
export const CARD_MOTION_CLASS =
  "[transition:border-color_var(--dur-base)_var(--ease-enter),box-shadow_var(--dur-base)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] hover:border-line-strong hover:shadow-card";
// 矢印カプセルのないカードの押下。幅が広いので縮みは浅い --press-scale-wide（矢印付きのカードは矢印だけが縮む）
export const CARD_PRESS_CLASS = "active:scale-press-wide";
