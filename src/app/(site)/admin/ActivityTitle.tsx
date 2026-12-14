import Link from "next/link";
import type { ActivityStatus } from "@/lib/admin-constants";

const LINK_CLASS =
  "text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]";
const STATUS_LABELS: Record<ActivityStatus, string | null> = { open: null, closed: "締切済み", private: "非公開" };

// 表や一覧に出す活動名。ページが見られるものだけリンクにし、募集中でなければ状態を添える
export default function ActivityTitle({
  title,
  href,
  status,
  bold = false,
}: {
  title: string;
  href: string;
  status: ActivityStatus;
  bold?: boolean;
}) {
  const weight = bold ? "font-bold" : "";
  const statusLabel = STATUS_LABELS[status];
  return (
    <>
      {status === "private" ? (
        <span className={`break-words text-[#092040] ${weight}`}>{title}</span>
      ) : (
        <Link href={href} className={`${LINK_CLASS} ${weight}`}>
          {title}
        </Link>
      )}
      {statusLabel && <span className="ml-2 whitespace-nowrap text-xs text-navy-sub">{statusLabel}</span>}
    </>
  );
}
