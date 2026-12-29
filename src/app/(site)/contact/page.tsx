import type { Metadata } from "next";
import Navbar from "@/app/components/Navbar";
import SiteFooter from "@/app/components/SiteFooter";
import { GRID_PAPER_CLASS, MARKER_CLASS } from "@/constants/paper";
import ContactForm from "./ContactForm";

// フッターのカテゴリを、募集中の活動に合わせて更新する（lib/notion.ts の REVALIDATE と同じ）
export const revalidate = 1800;

export const metadata: Metadata = {
  title: "お問い合わせ",
  description: "BEE logへの掲載依頼、情報の誤りの報告、取材や提携の相談を受け付けるフォームです。",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className={`px-[5vw] py-12 md:px-16 md:py-20 ${GRID_PAPER_CLASS}`}>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-navy text-2xl md:text-4xl font-black mb-4"><span className={MARKER_CLASS}>お問い合わせ</span></h1>
          <p className="text-[#092040] text-sm md:text-base leading-relaxed mb-14 md:mb-12">
            お気軽にご連絡ください
          </p>
          <ContactForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
