import type { CSSProperties, MouseEventHandler, ReactNode } from "react";

// 写真の上に置く丸いボタン（すりガラス：背景ぼかし＋薄い紺＋アイボリーの細枠＋上端のハイライト）。
// トップのスライダー・ヒーロー・横並びの列の矢印と、自動再生の一時停止ボタンで共通。
// 位置・大きさ・出し方（opacity など）は className で渡す。hover は地が少し濃くなるだけ、押すと少し縮む（--press-scale）
export const GLASS_BUTTON_CLASS =
  "flex items-center justify-center rounded-full bg-[#092040]/20 text-[#FFFFF0] border border-[#FFFFF0]/60 backdrop-blur-md backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,240,0.55),inset_0_-1px_0_rgba(255,255,240,0.15),0_4px_16px_rgba(9,32,64,0.18)] [transition:opacity_var(--dur-base)_var(--ease-enter),background-color_var(--dur-base)_var(--ease-enter),transform_var(--press-dur)_var(--ease-enter)] hover:bg-[#092040]/30 active:scale-press";

type Props = {
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

export default function GlassButton({ label, onClick, className = "", style, children }: Props) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`${GLASS_BUTTON_CLASS} ${className}`} style={style}>
      {children}
    </button>
  );
}
