import { ADMIN_TABS, type AdminTab } from "@/lib/admin-constants";
import { formatNumber } from "./metrics";
import { adminTabHref } from "./admin-params";

const TAB_LABELS: Record<AdminTab, string> = {
  analytics: "アナリティクス",
  contact: "お問い合わせ",
};

// ページ切り替えのリンクなので role="tablist" にはせず、nav + aria-current で伝える。
// next/link ではなく普通の <a> にしている。本番ビルドでお問い合わせタブへのクライアント遷移が止まることがあったため、
// ページ全体を読み込み直して切り替える（JS なしでも同じ動き）
export default function AdminTabs({ current, unhandledCount }: { current: AdminTab; unhandledCount: number | null }) {
  return (
    <nav aria-label="管理画面の切り替え" className="mb-8 border-b border-gray-200">
      <ul className="-mb-px flex gap-1">
        {ADMIN_TABS.map((tab) => {
          const active = tab === current;
          const badge = tab === "contact" && unhandledCount !== null && unhandledCount > 0 ? unhandledCount : null;
          return (
            <li key={tab}>
              <a
                href={adminTabHref(tab)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-t-md border-b-2 px-3 py-2.5 text-sm font-bold transition-colors duration-fast ease-enter sm:px-4 ${
                  active
                    ? "border-[#092040] text-[#092040]"
                    : "border-transparent text-navy-sub hover:border-gray-300 hover:text-[#092040]"
                }`}
              >
                {TAB_LABELS[tab]}
                {badge !== null && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FCBC2A] px-1.5 text-xs font-bold tabular-nums leading-none text-[#092040]">
                    <span aria-hidden="true">{formatNumber(badge)}</span>
                    <span className="sr-only">（未対応{formatNumber(badge)}件）</span>
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
