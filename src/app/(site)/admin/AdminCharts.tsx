"use client";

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
import type { ActivityStat, ApplyRate, DailyPoint, FilterStat, HeatCell, SearchLog, TagStat } from "@/lib/admin-stats";
import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS, type ActivityStatus } from "@/lib/admin-constants";
import { fullMonthLabel } from "@/lib/deadline-months";
import ActivityTitle from "./ActivityTitle";
import { AXIS_TICK, ChartTooltip, DetailCard, EmptyState, RANGES, Segmented, ShowAllButton } from "./ChartParts";
import Notes from "./Notes";
import SearchInsights, { Disclosure } from "./SearchInsights";
import {
  APPLY_RATE_LABEL,
  GRAY_DARK,
  GRID,
  METRICS,
  NAVY,
  formatMonthDay,
  formatNumber,
  formatPercent,
  postHref,
} from "./metrics";

const FILTER_LABELS: Record<string, string> = {
  formats: "形式",
  periods: "活動期間",
  freeOnly: "参加費無料",
  month: "締切の月",
  tag: "タグ（検索画面）",
  tag_link: "タグ（記事・カードのタグから）",
  keyword: "キーワード",
};
// 記録の値のままでは読めないもの（参加費無料の "true"、締切の月の "2027-01"）を言葉にする
const filterValueLabel = (name: string, value: string) =>
  name === "freeOnly" ? "無料だけ" : name === "month" ? fullMonthLabel(value) : value;
const TABLE_PREVIEW_ROWS = 10;
const BAR_PREVIEW_ROWS = 10;
const BAR_ROW_HEIGHT = 32;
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
      description="日本時間"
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
            <div key={hour} className="pb-1 text-center text-[11px] tabular-nums text-navy-sub">
              {hour % 3 === 0 ? hour : ""}
            </div>
          ))}
          {WEEK_ROWS.map((row) => (
            <div key={row.dow} className="contents">
              <div className="flex items-center text-xs font-bold text-navy-sub">{row.label}</div>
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
      <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table id={tableId} className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-gray-200 text-xs text-navy-sub">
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
                  <td className="py-2.5 align-top tabular-nums text-navy-sub">{index + 1}</td>
                  <td className="py-2.5 pr-2 align-top">
                    <ActivityTitle title={activity.title} href={postHref(activity.slug)} status={activity.status} bold />
                  </td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.viewCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.cardClickCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.applyClickCount)}</td>
                  <td className="py-2.5 pl-3 text-right align-top font-bold tabular-nums">
                    {rate === undefined ? (
                      <span className="font-normal text-navy-sub">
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
        <ShowAllButton tableId={tableId} showAll={showAll} onToggle={() => setShowAll((value) => !value)} total={rows.length} previewLabel={`上位${TABLE_PREVIEW_ROWS}件`} />
      )}
      <p className="mt-3 text-xs text-navy-sub">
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

export function ActivitiesPanel({
  activityRanking,
  applyRates,
  tagRanking,
}: {
  activityRanking: ActivityStat[];
  applyRates: ApplyRate[];
  tagRanking: TagStat[];
}) {
  // 今は見られない記事も表には出るので、件数は状態ごとに分けて数える
  const countByStatus = (status: ActivityStatus) =>
    activityRanking.filter((activity) => activity.viewCount > 0 && activity.status === status).length;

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

  return (
    <>
      <DetailCard
        title="活動ランキング"
        description={`全期間の合計。閲覧があったのは、募集中 ${formatNumber(countByStatus("open"))}件・締切済み ${formatNumber(countByStatus("closed"))}件・非公開 ${formatNumber(countByStatus("private"))}件。`}
      >
        <ActivityTable activities={activityRanking} applyRates={applyRates} />
      </DetailCard>
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="カテゴリ別の閲覧" description="全期間">
          <HorizontalBars data={categoryData} color={NAVY} valueLabel={METRICS.page_view.label} />
        </DetailCard>
        <DetailCard title="タグ別の閲覧" description={`全期間・上位${BAR_PREVIEW_ROWS}件`}>
          <HorizontalBars data={tagData} color={NAVY} valueLabel={METRICS.page_view.label} />
        </DetailCard>
      </div>
    </>
  );
}

export function SearchPanel({ filterStats, log }: { filterStats: FilterStat[]; log: SearchLog | null }) {
  const filterGroups = useMemo(
    () =>
      Object.entries(
        filterStats.reduce<Record<string, FilterStat[]>>((groups, stat) => {
          // 学年とカテゴリは SearchInsights が人数で出す
          if (stat.filterName === "grades" || stat.filterName === "categories") return groups;
          (groups[stat.filterName] ??= []).push(stat);
          return groups;
        }, {}),
      ),
    [filterStats],
  );

  return (
    <>
      <SearchInsights log={log} />
      {filterGroups.length > 0 && (
        <Disclosure summary="そのほかの条件（無料・タグ・形式など）">
          <div className="grid gap-4 lg:grid-cols-2">
            {filterGroups.map(([filterName, stats]) => (
              <DetailCard
                key={filterName}
                title={FILTER_LABELS[filterName] ?? filterName}
                description={`直近1年に選ばれた回数${stats.length > BAR_PREVIEW_ROWS ? `・上位${BAR_PREVIEW_ROWS}件` : ""}`}
              >
                <HorizontalBars
                  data={stats.slice(0, BAR_PREVIEW_ROWS).map((stat) => ({
                    name: filterValueLabel(filterName, stat.filterValue),
                    value: stat.applyCount,
                  }))}
                  color={NAVY}
                  valueLabel="選ばれた回数"
                />
              </DetailCard>
            ))}
          </div>
        </Disclosure>
      )}
      <Notes>
        <li>「学年」は学年の条件、「カテゴリ」はカテゴリの条件を選んだ人だけの内訳です。選ばずに見ている人の学年は分かりません。先生や保護者が選んだ分も入ります。</li>
        <li>2つ以上選んだ人はそれぞれに数えるので、合計が100%を超えることがあります。</li>
        <li>スマホのトップの「中学生」ボタンは、ほかの学年のボタンがなく比べられないので、「学年」には入れていません。</li>
        <li>人数は端末の数です。同じ人がスマホとPCで見ると2人になります。</li>
        <li>打ちかけの言葉（「プロ」のあとすぐ「プログラミング」など）は、なるべく除いています。</li>
        <li>「探し方のログ」は新しい100件までです。30分以上空いたら別の1件に分けます。だれなのかは分かりません。絞り込みで0件になった印は、この画面を反映したあとの分から付きます。</li>
        <li>「そのほかの条件」は、人数ではなく回数です。同じ人が何度も選ぶと、そのぶん増えます。</li>
        <li>1年より前の分は消えます。</li>
      </Notes>
    </>
  );
}

export function TrendPanel({ dailySeries, hourlyHeatmap }: { dailySeries: DailyPoint[]; hourlyHeatmap: HeatCell[] }) {
  return (
    <>
      <DailyChart series={dailySeries} />
      <DetailCard title="見られている曜日と時間" description="全期間の閲覧。色が濃いほど多い時間です（日本時間）。">
        {hourlyHeatmap.length === 0 ? <EmptyState /> : <Heatmap cells={hourlyHeatmap} />}
      </DetailCard>
    </>
  );
}
