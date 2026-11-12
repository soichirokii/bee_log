import Link from "next/link";
import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS, LOW_APPLY_POOL } from "@/lib/admin-constants";
import type { AttentionItem, WeekSummary } from "@/lib/admin-stats";
import {
  APPLY_RATE_LABEL,
  EMPTY_MESSAGE,
  METRICS,
  formatMonthDay,
  formatNumber,
  formatPercent,
  postHref,
} from "./metrics";

export function SectionHeading({
  id,
  step,
  title,
  description,
}: {
  id: string;
  step: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4">
      <h2 id={id} className="flex items-baseline gap-2 text-xl font-bold text-[#092040]">
        <span className="tabular-nums text-[#092040]/50">{step}</span>
        {title}
      </h2>
      <p className="mt-1 text-sm text-navy-sub">{description}</p>
    </div>
  );
}

// 増えたら Navy・減ったらグレー。色だけに頼らず、矢印と符号つきの差分も出す。
function Delta({ diff, format, unit }: { diff: number; format: (value: number) => string; unit: string }) {
  const flat = Math.abs(diff) < (unit === "pt" ? 0.05 : 0.5);
  const up = diff > 0;
  const arrow = flat ? "→" : up ? "↑" : "↓";
  const sign = flat ? "±" : up ? "+" : "−";
  const spoken = flat ? "前の7日と同じ" : `前の7日より${format(Math.abs(diff))}${unit}${up ? "増加" : "減少"}`;
  return (
    <p className={`mt-1 text-sm font-bold tabular-nums ${!flat && up ? "text-[#092040]" : "text-navy-sub"}`}>
      <span aria-hidden="true">
        {arrow} {sign}
        {format(flat ? 0 : Math.abs(diff))}
        {unit}
      </span>
      <span className="sr-only">{spoken}</span>
      <span className="ml-1 text-xs font-normal text-navy-sub" aria-hidden="true">
        前の7日比
      </span>
    </p>
  );
}

function StatCard({
  label,
  swatch,
  value,
  delta,
}: {
  label: string;
  swatch?: string;
  value: string;
  delta: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <p className="flex items-center gap-2 text-sm font-bold text-navy-sub">
        {swatch && <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: swatch }} aria-hidden="true" />}
        {label}
      </p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-[#092040]">{value}</p>
      {delta}
    </div>
  );
}

const pointFormat = (value: number) => value.toFixed(1);

// summary is null when no daily data could be read, so zeros are never shown as real numbers.
export function WeekOverview({ summary }: { summary: WeekSummary | null }) {
  return (
    <section aria-labelledby="week-heading">
      <SectionHeading
        id="week-heading"
        step="①"
        title="今週どうだった？"
        description={
          summary
            ? `直近7日（${formatMonthDay(summary.currentStart)}〜${formatMonthDay(summary.currentEnd)}、今日を含む）の合計と、その前の7日との差です。応募率は応募クリック÷閲覧。`
            : "直近7日の合計と、その前の7日との差です。"
        }
      />
      {summary ? <WeekCards summary={summary} /> : <EmptyPanel />}
    </section>
  );
}

function EmptyPanel() {
  return (
    <p className="rounded-lg border border-gray-200 bg-white py-8 text-center text-sm text-navy-sub">{EMPTY_MESSAGE}</p>
  );
}

function WeekCards({ summary }: { summary: WeekSummary }) {
  const { current, previous } = summary;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {DAILY_METRICS.map((metric) => (
        <StatCard
          key={metric}
          label={METRICS[metric].label}
          swatch={METRICS[metric].color}
          value={formatNumber(current[metric])}
          delta={<Delta diff={current[metric] - previous[metric]} format={formatNumber} unit="" />}
        />
      ))}
      <StatCard
        label={APPLY_RATE_LABEL}
        value={formatPercent(current.applyRate)}
        delta={<Delta diff={current.applyRate - previous.applyRate} format={pointFormat} unit="pt" />}
      />
    </div>
  );
}

function AttentionList({
  title,
  note,
  items,
  reason,
}: {
  title: string;
  note: string;
  items: AttentionItem[];
  reason: (item: AttentionItem) => string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <h3 className="font-bold text-[#092040]">{title}</h3>
      <p className="mt-0.5 text-xs text-navy-sub">{note}</p>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-navy-sub">{EMPTY_MESSAGE}</p>
      ) : (
        <ol className="mt-3 divide-y divide-gray-200">
          {items.map((item, index) => (
            <li key={item.activityId} className="flex gap-3 py-3">
              <span className="w-4 shrink-0 text-sm font-bold tabular-nums text-navy-sub">{index + 1}</span>
              <div className="min-w-0">
                {item.isPublished ? (
                  <Link
                    href={postHref(item.slug)}
                    className="font-bold text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
                  >
                    {item.title}
                  </Link>
                ) : (
                  <span className="font-bold text-[#092040]">
                    {item.title}
                    <span className="ml-2 text-xs font-normal text-navy-sub">非公開</span>
                  </span>
                )}
                <p className="mt-0.5 text-sm tabular-nums text-navy-sub">{reason(item)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function AttentionOverview({ lowApply, recentTop }: { lowApply: AttentionItem[]; recentTop: AttentionItem[] }) {
  return (
    <section aria-labelledby="attention-heading">
      <SectionHeading
        id="attention-heading"
        step="②"
        title="気にしたほうがいい活動"
        description="ページや応募導線を見直す候補と、いま注目されている活動です。"
      />
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <AttentionList
          title="見られているのに応募されていない"
          note={`全期間・閲覧${APPLY_RATE_MIN_VIEWS}回以上で閲覧上位${LOW_APPLY_POOL}件のうち、応募率が低い順`}
          items={lowApply}
          reason={(item) => `閲覧 ${formatNumber(item.viewCount)} / ${APPLY_RATE_LABEL} ${formatPercent(item.applyRate ?? 0)}`}
        />
        <AttentionList
          title="よく見られている"
          note="直近7日の閲覧が多い順"
          items={recentTop}
          reason={(item) => `直近7日の閲覧 ${formatNumber(item.viewCount)}`}
        />
      </div>
    </section>
  );
}
