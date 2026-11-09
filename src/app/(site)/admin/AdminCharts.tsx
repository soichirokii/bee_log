"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ActivityStat, ApplyRate, DailyPoint, FilterStat, HeatCell, TagStat } from "@/lib/admin-stats";
import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS } from "@/lib/admin-constants";
import { SectionHeading } from "./AdminSummary";
import {
  APPLY_RATE_LABEL,
  EMPTY_MESSAGE,
  FILTER_COLOR,
  GRAY_DARK,
  GRID,
  METRICS,
  NAVY,
  formatMonthDay,
  formatNumber,
  formatPercent,
  postHref,
} from "./metrics";

type Props = {
  dailySeries: DailyPoint[];
  activityRanking: ActivityStat[];
  applyRates: ApplyRate[];
  filterStats: FilterStat[];
  tagRanking: TagStat[];
  hourlyHeatmap: HeatCell[];
  publishedCount: number;
};

const FILTER_LABELS: Record<string, string> = {
  categories: "カテゴリ",
  grades: "学年",
  formats: "形式",
  periods: "活動期間",
  keyword: "キーワード",
};
const RANGES = [
  { label: "7日", value: 7 },
  { label: "30日", value: 30 },
  { label: "90日", value: 90 },
  { label: "全期間", value: 0 },
] as const;
const TABLE_PREVIEW_ROWS = 10;
const BAR_PREVIEW_ROWS = 10;
const BAR_ROW_HEIGHT = 32;
const AXIS_TICK = { fill: GRAY_DARK, fontSize: 12 };
const BAR_LABEL_WIDTH = 128;
// Full-width glyphs that fit the category axis (minus the tick gap), keeping one for "…".
const BAR_LABEL_CHARS = Math.floor((BAR_LABEL_WIDTH - 12) / AXIS_TICK.fontSize) - 1;

// Week rows in the Japanese Monday-first order; values are Postgres dow (0=Sun..6=Sat).
const WEEK_ROWS = [
  { dow: 1, label: "月" },
  { dow: 2, label: "火" },
  { dow: 3, label: "水" },
  { dow: 4, label: "木" },
  { dow: 5, label: "金" },
  { dow: 6, label: "土" },
  { dow: 0, label: "日" },
] as const;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

// Long Japanese titles would otherwise run past the axis and get clipped by the SVG.
const truncate = (value: string, max = BAR_LABEL_CHARS) => (value.length > max ? `${value.slice(0, max)}…` : value);

type TooltipEntry = { dataKey?: string | number; name?: string; value?: number | string; color?: string };

function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  labelFormatter?: (value: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="max-w-[260px] rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-sm">
      {label !== undefined && label !== "" && (
        <p className="mb-1 font-bold text-[#092040]">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      {payload.map((entry, index) => (
        <p key={String(entry.dataKey ?? index)} className="flex items-center gap-2 text-gray-600">
          <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: entry.color }} aria-hidden="true" />
          <span>{entry.name}</span>
          <span className="ml-auto pl-3 font-bold tabular-nums text-[#092040]">
            {typeof entry.value === "number" ? formatNumber(entry.value) : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

function DetailCard({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-[#092040]">{title}</h3>
          <p className="mt-0.5 text-sm text-gray-600">{description}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function EmptyState() {
  return <p className="py-10 text-center text-sm text-gray-500">{EMPTY_MESSAGE}</p>;
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-md border border-gray-200 bg-white p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`rounded px-3 py-1 text-sm font-bold transition-colors duration-fast ease-enter ${
              active ? "bg-[#092040] text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function DailyChart({ series }: { series: DailyPoint[] }) {
  const [rangeDays, setRangeDays] = useState<number>(30);
  const visible = rangeDays === 0 ? series : series.slice(-rangeDays);
  const hasData = visible.some((day) => DAILY_METRICS.some((key) => day[key] > 0));
  const max = Math.max(0, ...visible.map((day) => Math.max(...DAILY_METRICS.map((key) => day[key]))));
  // Fit the widest tick ("1,234") so the axis labels are never clipped at the left edge.
  const yAxisWidth = Math.max(32, formatNumber(max).length * 8 + 12);

  return (
    <DetailCard
      title="日別の推移"
      description="毎日どれくらい見られ、クリック・応募されているか（日本時間）。"
      aside={<Segmented label="表示する期間" options={RANGES} value={rangeDays} onChange={setRangeDays} />}
    >
      {!hasData ? (
        <EmptyState />
      ) : (
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={visible} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatMonthDay}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: GRID }}
                minTickGap={20}
                interval="preserveStartEnd"
              />
              <YAxis
                width={yAxisWidth}
                allowDecimals={false}
                tickFormatter={formatNumber}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChartTooltip labelFormatter={formatMonthDay} />} cursor={{ stroke: GRID }} />
              <Legend
                iconType="plainline"
                wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                formatter={(value) => <span style={{ color: GRAY_DARK }}>{value}</span>}
              />
              {DAILY_METRICS.map((key) => (
                <Line
                  key={key}
                  type="linear"
                  dataKey={key}
                  name={METRICS[key].label}
                  stroke={METRICS[key].color}
                  strokeWidth={2}
                  dot={visible.length <= 31 ? { r: 2, strokeWidth: 0, fill: METRICS[key].color } : false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </DetailCard>
  );
}

function Heatmap({ cells }: { cells: HeatCell[] }) {
  const byKey = new Map(cells.map((cell) => [`${cell.dow}-${cell.hour}`, cell.count]));
  const max = Math.max(1, ...cells.map((cell) => cell.count));
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px]" role="img" aria-label="曜日と時間帯ごとの閲覧数。色が濃いほど多い">
        <div className="grid" style={{ gridTemplateColumns: `24px repeat(24, minmax(0, 1fr))` }}>
          <div />
          {HOURS.map((hour) => (
            <div key={hour} className="pb-1 text-center text-[11px] tabular-nums text-gray-500">
              {hour % 3 === 0 ? hour : ""}
            </div>
          ))}
          {WEEK_ROWS.map((row) => (
            <div key={row.dow} className="contents">
              <div className="flex items-center text-xs font-bold text-gray-600">{row.label}</div>
              {HOURS.map((hour) => {
                const count = byKey.get(`${row.dow}-${hour}`) ?? 0;
                const background =
                  count === 0 ? "rgba(9,32,64,0.04)" : `rgba(9,32,64,${(0.12 + (count / max) * 0.88).toFixed(3)})`;
                return (
                  <div
                    key={hour}
                    title={`${row.label}曜 ${hour}時：閲覧 ${formatNumber(count)}`}
                    className="m-px h-6 rounded-sm"
                    style={{ background }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type SortKey = "view" | "rate";
const SORTS = [
  { label: "閲覧順", value: "view" },
  { label: "応募率順", value: "rate" },
] as const;

function ActivityTable({ activities, applyRates }: { activities: ActivityStat[]; applyRates: ApplyRate[] }) {
  const tableId = useId();
  const [sort, setSort] = useState<SortKey>("view");
  const [showAll, setShowAll] = useState(false);

  // applyRates already applies the view cutoff, so it is the single source for the rate column.
  const rateById = useMemo(
    () => new Map(applyRates.map((activity) => [activity.activityId, activity.applyRate])),
    [applyRates],
  );
  const rows = useMemo(() => {
    if (sort === "view") return activities;
    return [...activities].sort(
      (a, b) => (rateById.get(b.activityId) ?? -1) - (rateById.get(a.activityId) ?? -1) || b.viewCount - a.viewCount,
    );
  }, [activities, rateById, sort]);
  const visible = showAll ? rows : rows.slice(0, TABLE_PREVIEW_ROWS);

  if (activities.length === 0) return <EmptyState />;
  return (
    <>
      <div className="mb-3">
        <Segmented label="並び順" options={SORTS} value={sort} onChange={setSort} />
      </div>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table id={tableId} className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-gray-200 text-xs text-gray-500">
            <tr>
              <th scope="col" className="w-8 pb-2 text-left font-bold">
                <span className="sr-only">順位</span>
              </th>
              <th scope="col" className="pb-2 text-left font-bold">
                活動名
              </th>
              {DAILY_METRICS.map((key) => (
                <th key={key} scope="col" className="whitespace-nowrap pb-2 pl-3 text-right font-bold">
                  {METRICS[key].label}
                </th>
              ))}
              <th scope="col" className="whitespace-nowrap pb-2 pl-3 text-right font-bold">
                {APPLY_RATE_LABEL}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visible.map((activity, index) => {
              const rate = rateById.get(activity.activityId);
              return (
                <tr key={activity.activityId}>
                  <td className="py-2.5 align-top tabular-nums text-gray-500">{index + 1}</td>
                  <td className="py-2.5 pr-2 align-top">
                    {activity.isPublished ? (
                      <Link
                        href={postHref(activity.slug)}
                        className="font-bold text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
                      >
                        {activity.title}
                      </Link>
                    ) : (
                      <span className="font-bold text-[#092040]">
                        {activity.title}
                        <span className="ml-2 text-xs font-normal text-gray-500">非公開</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.viewCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.cardClickCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.applyClickCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top font-bold tabular-nums">
                    {rate === undefined ? (
                      <span className="font-normal text-gray-400">
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">閲覧{APPLY_RATE_MIN_VIEWS}回未満のため出していません</span>
                      </span>
                    ) : (
                      formatPercent(rate)
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > TABLE_PREVIEW_ROWS && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={tableId}
          onClick={() => setShowAll((value) => !value)}
          className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
        >
          {showAll ? `上位${TABLE_PREVIEW_ROWS}件だけ表示` : `全${formatNumber(rows.length)}件を表示`}
        </button>
      )}
      <p className="mt-3 text-xs text-gray-500">
        {APPLY_RATE_LABEL}は閲覧{APPLY_RATE_MIN_VIEWS}回以上の活動だけ出しています。
      </p>
    </>
  );
}

type BarDatum = { name: string; value: number };

function HorizontalBars({ data, color, valueLabel }: { data: BarDatum[]; color: string; valueLabel: string }) {
  if (data.length === 0) return <EmptyState />;
  const max = Math.max(...data.map((datum) => datum.value));
  return (
    <div className="w-full" style={{ height: data.length * BAR_ROW_HEIGHT + 8 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          // Room on the right for the value label of the longest bar.
          margin={{ top: 0, right: formatNumber(max).length * 8 + 12, left: 0, bottom: 0 }}
          barCategoryGap={6}
        >
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={BAR_LABEL_WIDTH}
            tick={AXIS_TICK}
            tickFormatter={(value: string) => truncate(value)}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <Tooltip cursor={{ fill: "rgba(9,32,64,0.04)" }} content={<ChartTooltip />} />
          <Bar dataKey="value" name={valueLabel} fill={color} radius={[0, 2, 2, 0]} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" formatter={formatNumber} fill={GRAY_DARK} fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function AdminCharts({
  dailySeries,
  activityRanking,
  applyRates,
  filterStats,
  tagRanking,
  hourlyHeatmap,
  publishedCount,
}: Props) {
  const viewedCount = activityRanking.filter((activity) => activity.viewCount > 0).length;

  const tagData = tagRanking.slice(0, BAR_PREVIEW_ROWS).map((tag) => ({ name: tag.tag, value: tag.viewCount }));
  const categoryData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const activity of activityRanking) {
      const category = activity.category || "（非公開の活動）";
      totals.set(category, (totals.get(category) ?? 0) + activity.viewCount);
    }
    return [...totals.entries()]
      .map(([name, value]) => ({ name, value }))
      .filter((datum) => datum.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, BAR_PREVIEW_ROWS);
  }, [activityRanking]);
  const filterGroups = useMemo(
    () =>
      Object.entries(
        filterStats.reduce<Record<string, FilterStat[]>>((groups, stat) => {
          (groups[stat.filterName] ??= []).push(stat);
          return groups;
        }, {}),
      ),
    [filterStats],
  );

  return (
    <section aria-labelledby="detail-heading" className="space-y-4">
      <SectionHeading
        id="detail-heading"
        step="③"
        title="細かい数字"
        description="ここから下は、気になったことを確かめたいときに見る場所です。"
      />

      <DailyChart series={dailySeries} />

      <DetailCard title="曜日×時間帯の閲覧" description="どの曜日・時間帯によく見られているか（全期間・日本時間）。">
        {hourlyHeatmap.length === 0 ? <EmptyState /> : <Heatmap cells={hourlyHeatmap} />}
      </DetailCard>

      <DetailCard
        title="活動ランキング"
        description={`活動ごとの閲覧・クリック・応募の合計（全期間）。公開中 ${formatNumber(publishedCount)}件、うち閲覧あり ${formatNumber(viewedCount)}件。`}
      >
        <ActivityTable activities={activityRanking} applyRates={applyRates} />
      </DetailCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="タグ別の閲覧" description="どのタグの活動がよく見られているか（全期間・上位10件）。">
          <HorizontalBars data={tagData} color={NAVY} valueLabel={METRICS.page_view.label} />
        </DetailCard>
        <DetailCard title="カテゴリ別の閲覧" description="どのカテゴリの活動がよく見られているか（全期間）。">
          <HorizontalBars data={categoryData} color={NAVY} valueLabel={METRICS.page_view.label} />
        </DetailCard>
      </div>

      <DetailCard
        title="絞り込み条件"
        description="検索でどの条件がよく使われているか（直近1年・人数ではなく適用回数）。"
      >
        {filterGroups.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {filterGroups.map(([filterName, stats]) => (
              <div key={filterName} className="min-w-0">
                <h4 className="mb-2 text-sm font-bold text-[#092040]">{FILTER_LABELS[filterName] ?? filterName}</h4>
                <HorizontalBars
                  data={stats.slice(0, BAR_PREVIEW_ROWS).map((stat) => ({ name: stat.filterValue, value: stat.applyCount }))}
                  color={FILTER_COLOR}
                  valueLabel="適用回数"
                />
              </div>
            ))}
          </div>
        )}
      </DetailCard>
    </section>
  );
}
