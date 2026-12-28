"use client";

import Icon from "@/app/components/Icon";
import { CALENDAR_BUTTON_CLASS } from "@/constants/buttons";
import type { CalendarPlacement } from "@/lib/admin-constants";
import { deadlineCalendarUrl } from "@/lib/google-calendar";
import { onLinkOpen } from "@/lib/link-click";
import { trackBeacon } from "@/lib/track";

type Props = {
  deadline: string;
  activityId: string;
  activityTitle: string;
  slug: string;
  placement: CalendarPlacement;
};

// 締切日を入れた予定の作成画面を、Googleカレンダーで開く
export default function CalendarButton({ deadline, activityId, activityTitle, slug, placement }: Props) {
  const record = () => trackBeacon("calendar_click", { activity_id: activityId, slug, metadata: { placement } });
  return (
    <a href={deadlineCalendarUrl({ title: activityTitle, slug, deadline })} target="_blank" rel="noopener noreferrer"
      className={CALENDAR_BUTTON_CLASS} {...onLinkOpen(record)}>
      <Icon name="calendarPlus" />
      Googleカレンダーに追加
    </a>
  );
}
