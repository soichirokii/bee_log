import type { ButtonActivityStat, ButtonClicks as ButtonClicksData, PlacementStat } from "@/lib/admin-stats";
import ActivityTitle from "./ActivityTitle";
import Notes from "./Notes";
import { Delta } from "./AdminSummary";
import { DetailCard, EmptyState } from "./ChartParts";
import { LOAD_FAILED_MESSAGE, formatNumber, postHref } from "./metrics";

const ACTIVITY_ROWS = 10;
const NUMBER_CELL = "whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums";
const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-bold";

function PlacementTable<P extends string>({ placements, labels }: { placements: PlacementStat<P>[]; labels: Record<P, string> }) {
  const sum = (key: "current" | "previous" | "total") => placements.reduce((total, stat) => total + stat[key], 0);
  if (sum("total") === 0) return <EmptyState />;
  return (
    <>
      <p className="text-3xl font-bold tabular-nums text-[#092040]">
        {formatNumber(sum("current"))}
        <span className="ml-1 text-sm font-normal text-navy-sub">回（直近7日の合計）</span>
      </p>
      <Delta diff={sum("current") - sum("previous")} format={formatNumber} unit="" />
      <table className="mt-4 w-full text-sm">
        <thead className="border-b border-gray-200 text-xs text-navy-sub">
          <tr>
            <th scope="col" className="pb-2 text-left font-bold">
              置き場所
            </th>
            <th scope="col" className={NUMBER_HEAD}>
              直近7日
            </th>
            <th scope="col" className={NUMBER_HEAD}>
              直近1年
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {placements.map((stat) => (
            <tr key={stat.placement}>
              <th scope="row" className="py-2.5 pr-2 text-left align-top font-normal text-[#092040]">
                {labels[stat.placement]}
              </th>
              <td className={NUMBER_CELL}>{formatNumber(stat.current)}</td>
              <td className={NUMBER_CELL}>{formatNumber(stat.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function ActivityList({ activities }: { activities: ButtonActivityStat[] }) {
  if (activities.length === 0) return <EmptyState />;
  return (
    <table className="w-full text-sm">
      <thead className="border-b border-gray-200 text-xs text-navy-sub">
        <tr>
          <th scope="col" className="pb-2 text-left font-bold">
            活動名
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            クリック
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {activities.slice(0, ACTIVITY_ROWS).map((activity) => (
          <tr key={activity.activityId}>
            <td className="py-2.5 pr-2 align-top">
              <ActivityTitle title={activity.title} href={postHref(activity.slug)} status={activity.status} />
            </td>
            <td className={NUMBER_CELL}>{formatNumber(activity.clickCount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Props<P extends string> = {
  title: string;
  /** null のときは読めなかったので、「まだデータがありません」とは分けて出す */
  clicks: ButtonClicksData<P> | null;
  placementLabels: Record<P, string>;
  /** 何を数えているか（数え方の注意の1つ目） */
  note: string;
};

// ボタンが押された回数（LINE・カレンダー追加で共通）
export default function ButtonClicks<P extends string>({ title, clicks, placementLabels, note }: Props<P>) {
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title={title} description="置き場所ごとの回数">
          {clicks ? <PlacementTable placements={clicks.placements} labels={placementLabels} /> : <EmptyState message={LOAD_FAILED_MESSAGE} />}
        </DetailCard>
        <DetailCard title="記事ごと" description={`直近1年・多い順に${ACTIVITY_ROWS}件まで`}>
          {clicks ? <ActivityList activities={clicks.activities} /> : <EmptyState message={LOAD_FAILED_MESSAGE} />}
        </DetailCard>
      </div>
      <Notes>
        <li>{note}</li>
        <li>数え始めは、この計測を本番に反映した日からです。1年より前の分は消えます。</li>
      </Notes>
    </>
  );
}
