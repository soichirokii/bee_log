import type { ScheduleStep } from "@/lib/schedule";

// 記事ページの「日程」。モバイルは縦、PC は横のタイムライン。ステップが1つだけなら線は引かない
export default function ScheduleSection({ steps }: { steps: ScheduleStep[] }) {
  if (steps.length === 0) return null;
  return (
    <section className="mb-8">
      <h2 className="border-t border-line pt-4 text-[#092040] font-black text-lg mb-4">
        日程
      </h2>
      {steps.length === 1 ? (
        <div>
          {steps[0].label && <div className="text-xs text-navy mb-1">{steps[0].label}</div>}
          <p className="text-sm font-bold text-[#092040] break-words">{steps[0].value}</p>
        </div>
      ) : (
        <ol className="flex flex-col md:flex-row gap-5 md:gap-6">
          {steps.map(({ label, value }, index) => (
            <li key={`${index}-${label ?? value}`} className="relative pl-6 md:pl-0 md:pt-6 md:flex-1 min-w-0">
              <span aria-hidden="true" className="absolute left-0 top-1.5 md:top-0 w-[11px] h-[11px] rounded-full bg-[#092040]" />
              {/* 次のステップの点までつなぐ線（最後のステップにはない）。点（11px）の端から次の点の端まで隙間なくつなぐ。
                  モバイル: 点の下端（top 6px + 11px）から、gap 20px + 次の点の top 6px 先まで。PC: 点の右端から gap 24px 先まで */}
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="absolute left-[5px] top-[17px] -bottom-[26px] w-px bg-[#092040] md:left-[11px] md:-right-6 md:top-[5px] md:bottom-auto md:w-auto md:h-px" />
              )}
              {label && <div className="text-xs text-navy mb-1">{label}</div>}
              <p className="text-sm font-bold text-[#092040] break-words">{value}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
