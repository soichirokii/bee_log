import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS, LOW_APPLY_POOL } from "@/lib/admin-constants";
import type { AttentionItem, WeekSummary } from "@/lib/admin-stats";
import ActivityTitle from "./ActivityTitle";
import {
  APPLY_RATE_LABEL,
  EMPTY_MESSAGE,
  METRICS,
  formatMonthDay,
  formatNumber,
  formatPercent,
  postHref,
} from "./metrics";

// タブの中で、出どころの違う数字のまとまりを分ける見出し
export function SectionHeading({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div className="pt-2">
      <h3 id={id} className="text-lg font-bold text-[#092040]">
        {title}
      </h3>
      <p className="mt-0.5 text-sm text-navy-sub">{description}</p>
    </div>
  );
}

// 増えたら Navy・減ったらグレー。色だけに頼らず、矢印と符号つきの差分も出す。
export function Delta({ diff, format, unit }: { diff: number; format: (value: number) => string; unit: string }) {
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

function Stat({ label, value, delta }: { label: string; value: string; delta: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm text-navy-sub">{label}</p>
      <p className="text-2xl font-bold tabular-nums text-[#092040]">{value}</p>
      {delta}
    </div>
  );
}

const pointFormat = (value: number) => value.toFixed(1);

// summary is null when no daily data could be read, so zeros are never shown as real numbers.
export function WeekOverview({ summary }: { summary: WeekSummary | null }) {
  return (
    <section aria-labelledby="week-heading">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 id="week-heading" className="text-xl font-bold text-[#092040]">
          直近7日
        </h2>
        {summary && (
          <p className="text-sm tabular-nums text-navy-sub">
            {formatMonthDay(summary.currentStart)}〜{formatMonthDay(summary.currentEnd)}（今日を含む）
          </p>
        )}
      </div>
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
    <div className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-4 sm:p-5">
      {DAILY_METRICS.map((metric) => (
        <Stat
          key={metric}
          label={METRICS[metric].label}
          value={formatNumber(current[metric])}
          delta={<Delta diff={current[metric] - previous[metric]} format={formatNumber} unit="" />}
        />
      ))}
      <Stat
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
                <ActivityTitle title={item.title} href={postHref(item.slug)} status={item.status} bold />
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
    <div className="grid gap-4 lg:grid-cols-2">
      <AttentionList
        title="よく見られている"
        note="直近7日の閲覧が多い順（締切済みの活動も含む）"
        items={recentTop}
        reason={(item) => `閲覧 ${formatNumber(item.viewCount)}`}
      />
      <AttentionList
        title="見られているのに応募されていない"
        note={`募集中で閲覧の多い${LOW_APPLY_POOL}件のうち、${APPLY_RATE_LABEL}が低い順（閲覧${APPLY_RATE_MIN_VIEWS}回以上）`}
        items={lowApply}
        reason={(item) => `閲覧 ${formatNumber(item.viewCount)}・${APPLY_RATE_LABEL} ${formatPercent(item.applyRate ?? 0)}`}
      />
    </div>
  );
}
