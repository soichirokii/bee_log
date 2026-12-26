import type { Metadata } from "next";
// 後ろのファイルが前を上書きするので、この順番を変えない
import "./styles/base.css";
import "./styles/hero.css";
import "./styles/chat.css";
import "./styles/info.css";
import "./styles/story.css";
import "./styles/responsive.css";
import "./styles/faq.css";
import "./styles/contact.css";
import AboutContent from "./AboutContent";
import { faqPageJsonLd } from "./faq";
import { safeJsonLd } from "@/lib/json-ld";

export const metadata: Metadata = {
  title: { absolute: "BEE logとは｜10代のための探究メディア" },
  description:
    "BEE logは、10代のための探究・課外活動メディアです。BEE logが届けたい価値や、名前に込めた想いを紹介します。",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqPageJsonLd) }} />
      <AboutContent />
    </>
  );
}
