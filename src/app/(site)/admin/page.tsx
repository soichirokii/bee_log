import type { Metadata } from "next";
import AdminTabs from "./AdminTabs";
import AnalyticsTab from "./AnalyticsTab";
import ContactsTab from "./ContactsTab";
import RevalidateForm from "./RevalidateForm";
import {
  ADMIN_TAB_PARAM,
  parseAdminTab,
  parseAdminView,
  parseContactFilter,
  parseContactResult,
  parseRevalidated,
  type AdminSearchParams,
} from "./admin-params";
import { getUnhandledContactCount } from "@/lib/admin-contacts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "管理分析ダッシュボード",
  robots: { index: false, follow: false },
};

const TAB_TITLES = {
  analytics: "分析ダッシュボード",
  contact: "お問い合わせ",
} as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const params = await searchParams;
  const tab = parseAdminTab(params[ADMIN_TAB_PARAM]);
  // バッジはどちらのタブでも出す。もう片方のタブのデータは取らない
  const unhandledCount = await getUnhandledContactCount();

  const updatedLabel = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  return (
    <main className="min-h-screen bg-[#FFFFF0] px-4 py-8 text-[#092040] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-4">
          <div>
            <p className="mb-1 text-xs font-bold text-navy-sub">BEE log 管理画面</p>
            <h1 className="text-2xl font-bold sm:text-3xl">{TAB_TITLES[tab]}</h1>
          </div>
          <div className="flex flex-col gap-1 lg:items-end">
            <RevalidateForm done={parseRevalidated(params)} />
            <p className="text-xs text-navy-sub">この画面の数字は {updatedLabel} 時点</p>
          </div>
        </header>
        <AdminTabs current={tab} unhandledCount={unhandledCount} />
        {tab === "contact" ? (
          <ContactsTab filter={parseContactFilter(params)} {...parseContactResult(params)} />
        ) : (
          <AnalyticsTab view={parseAdminView(params)} unhandledCount={unhandledCount} />
        )}
      </div>
    </main>
  );
}
