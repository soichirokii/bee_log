"use client";

import Link from "next/link";
import { Fragment, useId, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SOCIAL_SOURCES } from "@/lib/admin-constants";
import type {
  SocialCampaignStat,
  SocialContentStat,
  SocialPoint,
  SocialTraffic as SocialTrafficData,
} from "@/lib/admin-stats";
import { SectionHeading } from "./AdminSummary";
import { AXIS_TICK, ChartTooltip, DetailCard, EmptyState, RANGES, Segmented } from "./ChartParts";
import {
  DEVICE_DASH,
  DEVICE_LABEL,
  FILTER_COLOR,
  GRAY_DARK,
  GRID,
  METRICS,
  NAVY,
  NO_UTM_VALUE_LABEL,
  SOCIAL_COLORS,
  SOCIAL_LABELS,
  VISIT_LABEL,
  formatJstMonthDay,
  formatMonthDay,
  formatNumber,
  postHref,
} from "./metrics";

const UNITS = [
  { label: "日", value: "day" },
  { label: "週", value: "week" },
] as const;
type Unit = (typeof UNITS)[number]["value"];

const TABLE_PREVIEW_ROWS = 10;
const BAR_ROW_HEIGHT = 44;
const BAR_LABEL_WIDTH = 120;

const valueOrNone = (value: string) => value || NO_UTM_VALUE_LABEL;
const formatWeek = (value: string | number) => `${formatMonthDay(value)}〜`;

function SocialChart({ daily, weekly }: { daily: SocialPoint[]; weekly: SocialPoint[] }) {
  const [unit, setUnit] = useState<Unit>("day");
  const [rangeDays, setRangeDays] = useState<number>(30);
  const series = unit === "week" ? weekly : rangeDays === 0 ? daily : daily.slice(-rangeDays);
  const keys = SOCIAL_SOURCES.flatMap((source) => [`${source}_visits`, `${source}_devices`] as const);
  const max = Math.max(0, ...series.map((point) => Math.max(...keys.map((key) => point[key]))));
  const yAxisWidth = Math.max(32, formatNumber(max).length * 8 + 12);
  const labelFormatter = unit === "week" ? formatWeek : formatMonthDay;

  return (
    <DetailCard
      title="X と Instagram からの訪問"
      description={
        unit === "week"
          ? "週ごとの訪問と端末の数（月曜始まり・日本時間）。"
          : "日ごとの訪問と端末の数（日本時間）。"
      }
      aside={
        <div className="flex flex-wrap gap-2">
          <Segmented label="集計の単位" options={UNITS} value={unit} onChange={setUnit} />
          {unit === "day" && <Segmented label="表示する期間" options={RANGES} value={rangeDays} onChange={setRangeDays} />}
        </div>
      }
    >
      {max === 0 ? (
        <EmptyState />
      ) : (
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis
                dataKey="period"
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
              <Tooltip content={<ChartTooltip labelFormatter={labelFormatter} />} cursor={{ stroke: GRID }} />
              <Legend
                iconType="plainline"
                wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                formatter={(value) => <span style={{ color: GRAY_DARK }}>{value}</span>}
              />
              {SOCIAL_SOURCES.flatMap((source) => [
                <Line
                  key={`${source}_visits`}
                  type="linear"
                  dataKey={`${source}_visits`}
                  name={`${SOCIAL_LABELS[source]}・${VISIT_LABEL}`}
                  stroke={SOCIAL_COLORS[source]}
                  strokeWidth={2}
                  dot={series.length <= 31 ? { r: 2, strokeWidth: 0, fill: SOCIAL_COLORS[source] } : false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />,
                <Line
                  key={`${source}_devices`}
                  type="linear"
                  dataKey={`${source}_devices`}
                  name={`${SOCIAL_LABELS[source]}・${DEVICE_LABEL}`}
                  stroke={SOCIAL_COLORS[source]}
                  strokeWidth={2}
                  strokeDasharray={DEVICE_DASH}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />,
              ])}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </DetailCard>
  );
}

function CampaignBars({ campaigns }: { campaigns: SocialCampaignStat[] }) {
  if (campaigns.length === 0) return <EmptyState />;
  // X のあとに Instagram。それぞれ訪問の多い順（ビューの並びのまま）
  const data = SOCIAL_SOURCES.flatMap((source) =>
    campaigns
      .filter((stat) => stat.source === source)
      .map((stat) => ({
        name: `${SOCIAL_LABELS[source]}・${valueOrNone(stat.campaign)}`,
        visits: stat.visitCount,
        devices: stat.deviceCount,
      })),
  );
  const max = Math.max(...data.map((datum) => datum.visits));
  return (
    <div className="w-full" style={{ height: data.length * BAR_ROW_HEIGHT + 40 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: formatNumber(max).length * 8 + 12, left: 0, bottom: 0 }}
          barCategoryGap={8}
          barGap={2}
        >
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={BAR_LABEL_WIDTH}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <Tooltip cursor={{ fill: "rgba(9,32,64,0.04)" }} content={<ChartTooltip />} />
          <Legend
            iconType="square"
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value) => <span style={{ color: GRAY_DARK }}>{value}</span>}
          />
          <Bar dataKey="visits" name={VISIT_LABEL} fill={NAVY} radius={[0, 2, 2, 0]} isAnimationActive={false} />
          <Bar dataKey="devices" name={DEVICE_LABEL} fill={FILTER_COLOR} radius={[0, 2, 2, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const NUMBER_CELL = "py-2.5 pl-3 text-right align-top tabular-nums";
const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-bold";

function ContentActivities({ row }: { row: SocialContentStat }) {
  if (row.activities.length === 0) {
    return <p className="text-sm text-navy-sub">この投稿から来た人は、まだ記事を開いていません。</p>;
  }
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">
        {SOCIAL_LABELS[row.source]}・{valueOrNone(row.campaign)}・{valueOrNone(row.content)}から来た人が見た記事
      </caption>
      <thead className="text-xs text-navy-sub">
        <tr>
          <th scope="col" className="pb-1.5 text-left font-bold">
            見た記事
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {METRICS.page_view.label}
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {DEVICE_LABEL}
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {METRICS.apply_click.label}
          </th>
        </tr>
      </thead>
      <tbody>
        {row.activities.map((activity) => (
          <tr key={activity.activityId}>
            <td className="py-1.5 pr-2 align-top">
              {activity.isPublished ? (
                <Link
                  href={postHref(activity.slug)}
                  className="text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
                >
                  {activity.title}
                </Link>
              ) : (
                <span className="text-[#092040]">
                  {activity.title}
                  <span className="ml-2 text-xs text-navy-sub">非公開</span>
                </span>
              )}
            </td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.pageViewCount)}</td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.deviceCount)}</td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.applyClickCount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ContentTable({ contents }: { contents: SocialContentStat[] }) {
  const tableId = useId();
  const [showAll, setShowAll] = useState(false);
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set());
  const visible = showAll ? contents : contents.slice(0, TABLE_PREVIEW_ROWS);

  const toggle = (key: string) =>
    setOpenKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (contents.length === 0) return <EmptyState />;
  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table id={tableId} className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-gray-200 text-xs text-navy-sub">
            <tr>
              <th scope="col" className="pb-2 text-left font-bold">
                流入元・campaign・content
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                最後の訪問
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {VISIT_LABEL}
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {DEVICE_LABEL}
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {METRICS.page_view.label}
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {METRICS.apply_click.label}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visible.map((row, index) => {
              const key = JSON.stringify([row.source, row.campaign, row.content]);
              const open = openKeys.has(key);
              const detailId = `${tableId}-detail-${index}`;
              return (
                <Fragment key={key}>
                  <tr>
                    <td className="py-2.5 pr-2 align-top">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={detailId}
                        onClick={() => toggle(key)}
                        className="group flex items-start gap-2 rounded text-left font-bold text-[#092040]"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 inline-block w-3 shrink-0 text-xs text-navy-sub transition-transform duration-fast ease-enter motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
                        >
                          ▶
                        </span>
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                          <span className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-sm"
                              style={{ background: SOCIAL_COLORS[row.source] }}
                              aria-hidden="true"
                            />
                            {SOCIAL_LABELS[row.source]}
                          </span>
                          <span className="font-normal text-navy-sub">{valueOrNone(row.campaign)}</span>
                          <span className="underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter group-hover:decoration-[#092040]">
                            {valueOrNone(row.content)}
                          </span>
                          <span className="sr-only">。見た記事を{open ? "閉じる" : "開く"}</span>
                        </span>
                      </button>
                    </td>
                    <td className={`${NUMBER_CELL} text-navy-sub`}>{formatJstMonthDay(row.lastSeenAt)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.visitCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.deviceCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.pageViewCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.applyClickCount)}</td>
                  </tr>
                  <tr id={detailId} hidden={!open}>
                    <td colSpan={6} className="bg-[#092040]/[0.03] px-3 py-3 sm:pl-8">
                      <ContentActivities row={row} />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {contents.length > TABLE_PREVIEW_ROWS && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={tableId}
          onClick={() => setShowAll((value) => !value)}
          className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
        >
          {showAll ? `新しい${TABLE_PREVIEW_ROWS}件だけ表示` : `全${formatNumber(contents.length)}件を表示`}
        </button>
      )}
    </>
  );
}

export default function SocialTraffic({ traffic }: { traffic: SocialTrafficData }) {
  return (
    <section aria-labelledby="social-heading" className="space-y-4">
      <SectionHeading
        id="social-heading"
        step="③"
        title="X と Instagram からの流入"
        description="utm 付きのリンクから来た訪問だけを数えています。"
      />

      <SocialChart daily={traffic.daily} weekly={traffic.weekly} />

      <DetailCard
        title="campaign 別"
        description="X は投稿の型、Instagram はプロフィール（bio）・ストーリーズ（story）・QR ごとの訪問（直近1年）。"
      >
        <CampaignBars campaigns={traffic.campaigns} />
      </DetailCard>

      <DetailCard
        title="投稿（content）別"
        description="どの投稿から来て、何を見て、応募ボタンを押したか（直近1年・最後の訪問が新しい順）。行を押すと、見た記事が出ます。"
      >
        <ContentTable contents={traffic.contents} />
      </DetailCard>

      <ul className="list-disc space-y-1 pl-5 text-xs text-navy-sub">
        <li>
          {VISIT_LABEL}はタブを開いた回数、{DEVICE_LABEL}は来た端末の数です。アプリ内ブラウザと Safari
          は別の端末として数えるので、{DEVICE_LABEL}は実際の人数より少し多めに出ます。
        </li>
        <li>閲覧と応募クリックは、utm 付きのリンクから来たタブの中で起きたものだけです。</li>
        <li>/admin を開いた端末からは記録しません。自分でリンクを試しても数に入りません。</li>
        <li>数え始めは、この集計を本番に反映した日からです。1年より前の分は消えます。</li>
      </ul>
    </section>
  );
}
