import type { Metadata } from "next";
import LegalDocumentView from "@/app/components/LegalDocumentView";
import { TERMS_OF_USE } from "@/constants/legal";

// フッターのカテゴリを、募集中の活動に合わせて更新する（lib/notion.ts の REVALIDATE と同じ）
export const revalidate = 1800;

export const metadata: Metadata = {
  title: "利用規約",
  description: "BEE logの利用条件を定める規約です。掲載情報の扱い、禁止事項、著作権などを記載しています。",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return <LegalDocumentView document={TERMS_OF_USE} />;
}
