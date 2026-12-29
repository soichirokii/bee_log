import type { Metadata } from "next";
import LegalDocumentView from "@/app/components/LegalDocumentView";
import { PRIVACY_POLICY } from "@/constants/legal";

// フッターのカテゴリを、募集中の活動に合わせて更新する（lib/notion.ts の REVALIDATE と同じ）
export const revalidate = 1800;

export const metadata: Metadata = {
  title: "プライバシーポリシー",
  description: "BEE logが取得する情報、利用目的、保存期間、利用している外部サービスについての方針です。",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return <LegalDocumentView document={PRIVACY_POLICY} />;
}
