import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import type { LegalDocument } from "@/constants/legal";

const CONTACT_URL = "https://www.beelog-jp.com/contact";

const LINK_CLASS = "font-bold underline underline-offset-2 break-all hover:opacity-70 transition-opacity";
// 文中のURL（全角の閉じかっこの手前まで）
const URL_PATTERN = /(https:\/\/[^\s）]+)/;

// 文中のURLをリンクにする（文字はそのまま）。窓口URLはサイト内の /contact、それ以外は新しいタブで開く。
// 長いURLは折り返せないとスマホで本文の幅をはみ出すので、break-all で折る
function LegalText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_PATTERN).map((part, index) => {
        if (index % 2 === 0) return part;
        return part === CONTACT_URL ? (
          <Link key={index} href="/contact" className={LINK_CLASS}>
            {part}
          </Link>
        ) : (
          <a key={index} href={part} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            {part}
          </a>
        );
      })}
    </>
  );
}

export default function LegalDocumentView({ document }: { document: LegalDocument }) {
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className="px-[5vw] md:px-16 py-10 md:py-16">
        <article className="max-w-3xl text-[#092040] text-sm md:text-base leading-relaxed">
          <h1 className="text-2xl md:text-4xl font-black mb-6">{document.title}</h1>
          {document.intro.map((text) => (
            <p key={text} className="mb-4">
              {text}
            </p>
          ))}

          {document.sections.map((section) => (
            <section key={section.heading} className="mt-10">
              <h2 className="text-lg md:text-xl font-black mb-3 flex items-center gap-2">
                <span className="w-1 h-6 bg-[#FCBC2A] inline-block shrink-0" aria-hidden="true" />
                {section.heading}
              </h2>
              {section.blocks.map((block, index) =>
                block.type === "p" ? (
                  <p key={index} className="mb-3">
                    <LegalText text={block.text} />
                  </p>
                ) : (
                  <ul key={index} className="list-disc pl-6 mb-3 flex flex-col gap-2">
                    {block.items.map((item) => (
                      <li key={item}>
                        <LegalText text={item} />
                      </li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}

          <p className="mt-12">{document.enacted}</p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
