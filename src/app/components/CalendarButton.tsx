"use client";

import Icon from "@/app/components/Icon";
import { CALENDAR_BUTTON_CLASS } from "@/constants/buttons";
import { deadlineCalendarUrl } from "@/lib/google-calendar";
import { trackBeacon, type ApplyPlacement } from "@/lib/track";

type Props = {
  deadline: string;
  activityId: string;
  activityTitle: string;
  slug: string;
  placement: ApplyPlacement;
};

// 締切日を入れた予定の作成画面を、Googleカレンダーで開く
export default function CalendarButton({ deadline, activityId, activityTitle, slug, placement }: Props) {
  const record = () => trackBeacon("calendar_click", { activity_id: activityId, slug, metadata: { placement } });
  return (
    <a href={deadlineCalendarUrl({ title: activityTitle, slug, deadline })} target="_blank" rel="noopener noreferrer"
      className={CALENDAR_BUTTON_CLASS}
      onClick={record}
      // 中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く）
      onAuxClick={(e) => { if (e.button === 1) record(); }}>
      <Icon name="calendarPlus" />
      Googleカレンダーに追加
    </a>
  );
}
