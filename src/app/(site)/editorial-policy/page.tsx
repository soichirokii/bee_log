import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import { PRIMARY_BUTTON_CLASS } from "@/constants/buttons";
import { CONTACT_CORRECTION_PATH, CONTACT_LISTING_PATH, EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH } from "@/lib/site-links";

export const metadata: Metadata = {
  title: EDITORIAL_POLICY_LABEL,
  description: "BEE logが紹介する活動の選び方と、情報の確かめ方をまとめたページです。活動の掲載依頼もこちらから受け付けています。",
  alternates: {
    canonical: EDITORIAL_POLICY_PATH,
  },
};

const LINK_CLASS = "font-bold underline underline-offset-2 text-link";

// About と同じ方眼の紙と黄色のマーカー（about/styles の .grid-panel・.faq-heading-marker と同じ見た目）
const GRID_PAPER_CLASS =
  "bg-[linear-gradient(to_right,var(--color-line)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-line)_1px,transparent_1px)] bg-[length:28px_28px] md:bg-[length:40px_40px]";
const MARKER_CLASS = "px-[0.08em] bg-[linear-gradient(180deg,transparent_52%,rgb(252_188_42/0.62)_52%)] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]";

// 選ぶときに見ている3つのこと
const CRITERIA = [
  { title: "中高生が参加できる", text: "中学生や高校生が応募できる活動を中心に選んでいます。" },
  { title: "自分で動いて挑戦できる", text: "起業、研究、探究、留学、ハッカソンなど、やってみることで世界が広がる活動です。" },
  { title: "公式の情報で確かめられる", text: "だれが主催していて、どう応募するのかがはっきりわかる活動です。" },
];

// 黄色のペンで付けたようなチェック（飾り）
function CheckMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" className="shrink-0 h-9 w-9 md:h-11 md:w-11">
      <rect x="3" y="8" width="28" height="28" rx="7" fill="#FFFFF0" stroke="#092040" strokeWidth="2.5" />
      <path d="M9 20c3 2 5 5 7 9C21 18 28 9 38 3" stroke="#FCBC2A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="mt-14 md:mt-20 flex flex-col gap-4">
      <h2 className="text-xl md:text-2xl font-black"><span className={MARKER_CLASS}>{heading}</span></h2>
      {children}
    </section>
  );
}

export default function EditorialPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className={`px-[5vw] md:px-16 py-12 md:py-20 ${GRID_PAPER_CLASS}`}>
        <article className="max-w-4xl mx-auto text-navy text-[15px] leading-[1.8] md:text-base md:leading-[1.8]">
          <header>
            <h1 className="text-2xl md:text-4xl font-black leading-snug"><span className={MARKER_CLASS}>{EDITORIAL_POLICY_LABEL}</span></h1>
            <p className="mt-4 max-w-2xl font-bold text-base leading-[1.8] md:text-lg md:leading-[1.8]">
              BEE logがどんな活動を選んで、どう確かめて載せているかをまとめました。
            </p>
          </header>

          <Section heading="活動の選び方">
            <p className="max-w-2xl">
              BEE logは、地方に住む現役の高校生が運営しています。高校生の目線で見て「これ、いいな」と思った活動を選んでいます。たくさん集めることより、同じ10代が本当に参加したくなるかどうかを大切にしています。
            </p>
            <ul className="mt-4 max-w-3xl flex flex-col gap-6 md:gap-7">
              {CRITERIA.map(({ title, text }) => (
                <li key={title} className="flex gap-4 md:gap-5">
                  <CheckMark />
                  <div>
                    <h3 className="pt-1.5 font-black text-lg md:text-xl leading-snug">{title}</h3>
                    <p className="mt-1">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>

          <Section heading="情報の確かめ方">
            <div className="max-w-2xl flex flex-col gap-4">
              <p>
                締切、対象学年、参加費などは、主催者の公式サイトや募集要項をもとに書いています。載せたあとに変わることもあるので、応募の前に必ず公式ページで最新の情報を確かめてください。
              </p>
              <p>締切を過ぎた活動は一覧から外します。ページを残すときは、募集が終わったことがわかるように表示します。</p>
              <p>
                まちがいを見つけたら、<Link href={CONTACT_CORRECTION_PATH} className={LINK_CLASS}>お問い合わせフォーム</Link>から教えてください。確認して直します。
              </p>
            </div>
          </Section>

          <section aria-labelledby="listing-heading" className="mt-16 md:mt-24 border-t-2 border-navy pt-8 md:pt-10 md:flex md:items-end md:justify-between md:gap-12">
            <div className="max-w-xl">
              <h2 id="listing-heading" className="text-xl md:text-2xl font-black">掲載を依頼したい方へ</h2>
              <p className="mt-3">
                活動のURLを添えて、フォームからご連絡ください。依頼をいただいた活動も、このページの基準で選んでいるため、載せられないことがあります。掲載の条件は、内容を確認したうえでご相談させていただきます。
              </p>
            </div>
            <Link href={CONTACT_LISTING_PATH} className={`${PRIMARY_BUTTON_CLASS} mt-6 shrink-0`}>
              掲載を依頼する
              <ArrowCapsule />
            </Link>
          </section>
        </article>
      </main>
      <Footer />
    </div>
  );
}
