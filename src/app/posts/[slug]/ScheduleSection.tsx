import type { ScheduleStep } from "@/lib/schedule";

// 横に並べるのは lg 以上で、この数まで。これより多いと1つの幅が狭く、日付が1〜2文字ずつ折れて読めなくなる
const MAX_HORIZONTAL_STEPS = 4;

// 記事ページの「日程」。モバイル・タブレットは縦、PC は横のタイムライン（ステップが多いときは PC も縦）。ステップが1つだけなら線は引かない
export default function ScheduleSection({ steps }: { steps: ScheduleStep[] }) {
  if (steps.length === 0) return null;
  const isHorizontal = steps.length <= MAX_HORIZONTAL_STEPS;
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
        <ol className={`flex flex-col gap-5 ${isHorizontal ? "lg:flex-row lg:gap-6" : ""}`}>
          {steps.map(({ label, value }, index) => (
            <li key={`${index}-${label ?? value}`} className={`relative min-w-0 pl-6 ${isHorizontal ? "lg:flex-1 lg:pl-0 lg:pt-6" : ""}`}>
              <span aria-hidden="true" className={`absolute left-0 top-1.5 w-[11px] h-[11px] rounded-full bg-[#092040] ${isHorizontal ? "lg:top-0" : ""}`} />
              {/* 次のステップの点までつなぐ線（最後のステップにはない）。点（11px）の端から次の点の端まで隙間なくつなぐ。
                  縦: 点の下端（top 6px + 11px）から、gap 20px + 次の点の top 6px 先まで。横: 点の右端から gap 24px 先まで */}
              {index < steps.length - 1 && (
                <span aria-hidden="true" className={`absolute left-[5px] top-[17px] -bottom-[26px] w-px bg-[#092040] ${isHorizontal ? "lg:left-[11px] lg:-right-6 lg:top-[5px] lg:bottom-auto lg:w-auto lg:h-px" : ""}`} />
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
