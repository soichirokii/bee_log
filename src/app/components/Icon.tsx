import type { ReactNode } from "react";

// 画面で使う線のアイコン。図形は Iconoir（MIT、docs/licenses/iconoir.txt）から写している。
// 足すときも https://iconoir.com から選び、ここに1つ加える（SNS・LINE のロゴと、飾りの絵は別）
const SHAPES = {
  // search
  search: (
    <>
      <path d="M17 17L21 21" />
      <path d="M3 11C3 15.4183 6.58172 19 11 19C13.213 19 15.2161 18.1015 16.6644 16.6493C18.1077 15.2022 19 13.2053 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11Z" />
    </>
  ),
  close: <path d="M6.75827 17.2426L12.0009 12M17.2435 6.75736L12.0009 12M12.0009 12L6.75827 6.75736M12.0009 12L17.2435 17.2426" />, // xmark
  arrowRight: <path d="M3 12L21 12M21 12L12.5 3.5M21 12L12.5 20.5" />, // arrow-right
  arrowUpRight: <path d="M6.00005 19L19 5.99996M19 5.99996V18.48M19 5.99996H6.52005" />, // arrow-up-right
  chevronLeft: <path d="M15 6L9 12L15 18" />, // nav-arrow-left
  chevronRight: <path d="M9 6L15 12L9 18" />, // nav-arrow-right
  check: <path d="M5 13L9 17L19 7" />, // check
  // share-ios
  share: (
    <>
      <path d="M20 13V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V13" />
      <path d="M12 15V3M12 3L8.5 6.5M12 3L15.5 6.5" />
    </>
  ),
  // calendar-plus
  calendarPlus: (
    <>
      <path d="M13 21H5C3.89543 21 3 20.1046 3 19V10H21V13M15 4V2M15 4V6M15 4H10.5" />
      <path d="M3 10V6C3 4.89543 3.89543 4 5 4H7" />
      <path d="M7 2V6" />
      <path d="M21 10V6C21 4.89543 20.1046 4 19 4H18.5" />
      <path d="M15.9922 19H18.9922M22 19H18.9922M18.9922 19V16M18.9922 19V22" />
    </>
  ),
  // graduation-cap
  grade: (
    <>
      <path d="M2.57331 8.46334L11.2317 4.13416C11.4006 4.04971 11.5994 4.04971 11.7683 4.13416L20.4267 8.46334C20.8689 8.68446 20.8689 9.31554 20.4267 9.53666L11.7683 13.8658C11.5994 13.9503 11.4006 13.9503 11.2317 13.8658L2.57331 9.53666C2.13108 9.31554 2.13108 8.68446 2.57331 8.46334Z" />
      <path d="M22.5 13L22.5 9.5L20.5 8.5" />
      <path d="M4.5 10.5V15.9121C4.5 16.6843 4.94459 17.3876 5.6422 17.7188L10.6422 20.0928C11.185 20.3505 11.815 20.3505 12.3578 20.0928L17.3578 17.7188C18.0554 17.3876 18.5 16.6843 18.5 15.9121V10.5" />
    </>
  ),
  // modern-tv
  format: (
    <>
      <path d="M7 21L17 21" />
      <path d="M2 16.4V3.6C2 3.26863 2.26863 3 2.6 3H21.4C21.7314 3 22 3.26863 22 3.6V16.4C22 16.7314 21.7314 17 21.4 17H2.6C2.26863 17 2 16.7314 2 16.4Z" />
    </>
  ),
  // map-pin
  region: (
    <>
      <path d="M20 10C20 14.4183 12 22 12 22C12 22 4 14.4183 4 10C4 5.58172 7.58172 2 12 2C16.4183 2 20 5.58172 20 10Z" />
      <path d="M12 11C12.5523 11 13 10.5523 13 10C13 9.44772 12.5523 9 12 9C11.4477 9 11 9.44772 11 10C11 10.5523 11.4477 11 12 11Z" fill="currentColor" />
    </>
  ),
  // wallet
  fee: (
    <>
      <path d="M19 20H5C3.89543 20 3 19.1046 3 18V9C3 7.89543 3.89543 7 5 7H19C20.1046 7 21 7.89543 21 9V18C21 19.1046 20.1046 20 19 20Z" />
      <path d="M16.5 14C16.2239 14 16 13.7761 16 13.5C16 13.2239 16.2239 13 16.5 13C16.7761 13 17 13.2239 17 13.5C17 13.7761 16.7761 14 16.5 14Z" fill="currentColor" />
      <path d="M18 7V5.60322C18 4.28916 16.7544 3.33217 15.4847 3.67075L4.48467 6.60409C3.60917 6.83756 3 7.63046 3 8.53656V9" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof SHAPES;

const VIEW_BOX_SIZE = 24;
// 画面に出る線の太さ（px）。大きさの違うアイコンが並んでも、太さが同じに見えるようにする
const LINE_WIDTH = 1.75;

// 色は親の文字色（currentColor）を引き継ぐ。飾りなので、意味は親の文字か aria-label で伝える
export default function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${VIEW_BOX_SIZE} ${VIEW_BOX_SIZE}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={(LINE_WIDTH * VIEW_BOX_SIZE) / size}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      {SHAPES[name]}
    </svg>
  );
}
