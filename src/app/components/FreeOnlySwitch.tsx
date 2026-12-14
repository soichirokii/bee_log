"use client";

// 「無料のみ」の切り替え（探すページ・締切月のまとめの絞り込みで共通）
export default function FreeOnlySwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm font-bold text-navy">無料のみ</span>
      <button type="button" onClick={() => onChange(!checked)} role="switch" aria-checked={checked} aria-label="無料のみ"
        className={`relative h-6 w-12 rounded-full transition-colors ${checked ? "bg-navy" : "bg-navy/30"}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-[left] ${checked ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}
