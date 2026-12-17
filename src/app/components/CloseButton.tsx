import type { MouseEventHandler } from "react";

type Props = {
  onClick: MouseEventHandler<HTMLButtonElement>;
  label: string;
  // navy: 紺の細い線の丸に紺の×（hover で丸が紺に塗られ×がクリーム）／
  // cream: 紺の地の上で使う反転版（hover で丸がクリームに塗られ×が紺）
  tone?: "navy" | "cream";
  // 見た目の丸の大きさ。指で押せる範囲はどちらも 44px
  size?: "sm" | "md";
  // false: 丸を描かず×だけにする（hover は少し薄くなる）。LINE ポップアップの紺の帯の上で使う
  circle?: boolean;
  className?: string;
};

const TONE_CLASS = {
  navy: "border-[#092040] text-[#092040] group-hover:bg-[#092040] group-hover:text-[#FFFFF0]",
  cream: "border-[#FFFFF0] text-[#FFFFF0] group-hover:bg-[#FFFFF0] group-hover:text-[#092040]",
} as const;

const SIZE_CLASS = {
  sm: "w-6 h-6",
  md: "w-8 h-8",
} as const;

// 丸なしのときの色（hover で 70% に薄くなる。文字リンクと同じ）
const BARE_TONE_CLASS = {
  navy: "text-[#092040] group-hover:opacity-70",
  cream: "text-[#FFFFF0] group-hover:opacity-70",
} as const;

// 閉じる×の共通部品。hooks を使わないのでどこからでも使える
export default function CloseButton({ onClick, label, tone = "navy", size = "md", circle = true, className = "" }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`group shrink-0 w-11 h-11 flex items-center justify-center rounded-full ${className}`}
    >
      <span
        aria-hidden="true"
        className={`flex items-center justify-center rounded-full [transition:color_var(--dur-fast)_var(--ease-enter),background-color_var(--dur-fast)_var(--ease-enter),opacity_var(--dur-fast)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] group-active:scale-press ${SIZE_CLASS[size]} ${circle ? `border-[1.5px] ${TONE_CLASS[tone]}` : BARE_TONE_CLASS[tone]}`}
      >
        <svg viewBox="0 0 24 24" className={!circle ? "w-3.5 h-3.5" : size === "sm" ? "w-2.5 h-2.5" : "w-3 h-3"} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" focusable="false">
          <line x1="5" y1="5" x2="19" y2="19" />
          <line x1="19" y1="5" x2="5" y2="19" />
        </svg>
      </span>
    </button>
  );
}
