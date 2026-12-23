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

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="mt-10 flex flex-col gap-3">
      <h2 className="text-lg md:text-xl font-black">{heading}</h2>
      {children}
    </section>
  );
}

export default function EditorialPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className="px-[5vw] md:px-16 py-10 md:py-16">
        <article className="max-w-3xl text-navy text-sm md:text-base leading-relaxed">
          <h1 className="text-2xl md:text-4xl font-black mb-6">{EDITORIAL_POLICY_LABEL}</h1>
          <p>BEE logがどんな活動を選び、どう確かめて載せているかをまとめました。</p>

          <Section heading="活動の選び方">
            <p>
              BEE logは、地方に住む現役の高校生が運営しています。高校生の目線で見て「これ、いいな」と思った活動を選んでいます。たくさん集めることより、同じ10代が本当に参加したくなるかどうかを大切にしています。
            </p>
            <p>主に、次のような活動を載せています。</p>
            <ul className="list-disc pl-6 flex flex-col gap-2">
              <li>中学生や高校生が参加できる</li>
              <li>起業、研究、探究、留学、ハッカソンなど、自分で動いて挑戦できる</li>
              <li>主催者と応募方法を、公式の情報で確かめられる</li>
            </ul>
          </Section>

          <Section heading="載せていないもの">
            <p>
              写真、絵画、文芸、作文・小論文、動画など、作品を送ることが中心の公募は、原則として載せていません。ポスターや建築などのデザインコンテストは載せることがあります。
            </p>
          </Section>

          <Section heading="情報の確かめ方">
            <p>
              締切、対象学年、参加費などは、主催者の公式サイトや募集要項をもとに書いています。載せたあとに変わることもあるので、応募の前に必ず公式ページで最新の情報を確かめてください。
            </p>
            <p>締切を過ぎた活動は一覧から外します。ページを残すときは、募集が終わったことがわかるように表示します。</p>
            <p>
              まちがいを見つけたら、<Link href={CONTACT_CORRECTION_PATH} className={LINK_CLASS}>お問い合わせフォーム</Link>から教えてください。確認して直します。
            </p>
          </Section>

          <Section heading="掲載を依頼したい方へ">
            <p>
              活動の掲載依頼を受け付けています。活動のURLを添えて、フォームからご連絡ください。依頼をいただいた活動も、このページの基準で選んでいるため、載せられないことがあります。掲載の条件は、内容を確認したうえでご相談させていただきます。
            </p>
            <div className="mt-3">
              <Link href={CONTACT_LISTING_PATH} className={PRIMARY_BUTTON_CLASS}>
                掲載を依頼する
                <ArrowCapsule />
              </Link>
            </div>
          </Section>
        </article>
      </main>
      <Footer />
    </div>
  );
}
