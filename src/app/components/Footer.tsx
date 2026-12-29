import Image from "next/image";
import Link from "next/link";
import { DEADLINES_LABEL, DEADLINES_PATH } from "@/lib/deadline-months";
import { categoryListingPath } from "@/lib/seo";
import { CONTACT_LISTING_PATH, EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH, INSTAGRAM_URL, NAV_LINKS, X_URL } from "@/lib/site-links";
import { topicPath, TOPICS } from "@/lib/topics";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";
import { InstagramIcon, XIcon } from "./SocialIcons";
import { LOGO_IMAGE } from "@/constants/site";

// hover で少し薄くなる（globals.css の .text-link）。flex-col の中で幅いっぱいに伸びないよう self-start
const LINK_CLASS = "self-start text-[#092040] font-bold text-sm";

/** categories：リンクを出すカテゴリ（募集中の活動があるもの。lib/open-categories.ts） */
export default function Footer({ categories }: { categories: string[] }) {
  return (
    <footer className="bg-[#FFFFF0] border-t-2 border-[#092040]">
      {/* 上部 */}
      <div className="px-8 md:px-16 py-10">
        <div className="flex flex-col md:flex-row gap-10">
          {/* ロゴ */}
          <div className="shrink-0">
            <Link href="/">
              <Image {...LOGO_IMAGE} alt="BEE log" className="h-12 w-auto" />
            </Link>
          </div>

          {/* リンク群 */}
          <nav aria-label="フッター" className="flex flex-1 flex-wrap gap-10">
            {/* ナビリンク */}
            <ul className="flex flex-col gap-4">
              {NAV_LINKS.map(({ href, label }) => (
                <li key={href} className="flex flex-col">
                  <Link href={href} className={`${LINK_CLASS} text-link`}>{label}</Link>
                </li>
              ))}
              <li className="flex flex-col"><Link href={DEADLINES_PATH} className={`${LINK_CLASS} text-link`}>{DEADLINES_LABEL}</Link></li>
            </ul>

            {/* SNS */}
            <ul className="flex flex-col gap-4">
              <li className="flex flex-col">
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"
                  className={`flex items-center gap-2 ${LINK_CLASS} text-link`}>
                  <InstagramIcon />
                  Instagram
                </a>
              </li>
              <li className="flex flex-col">
                <a href={X_URL} target="_blank" rel="noopener noreferrer"
                  className={`flex items-center gap-2 ${LINK_CLASS} text-link`}>
                  <XIcon />
                  X(Twitter)
                </a>
              </li>
              <li className="flex flex-col">
                <LineLink placement="footer" className={`flex items-center gap-2 ${LINK_CLASS} text-link`}>
                  <LineIcon size={18} />
                  LINE
                </LineLink>
              </li>
            </ul>

            {/* お問い合わせ・掲載基準 */}
            <ul className="flex flex-col gap-4">
              <li className="flex flex-col"><Link href="/contact" className={`${LINK_CLASS} text-link`}>お問い合わせ</Link></li>
              <li className="flex flex-col"><Link href={EDITORIAL_POLICY_PATH} className={`${LINK_CLASS} text-link`}>{EDITORIAL_POLICY_LABEL}</Link></li>
              <li className="flex flex-col"><Link href={CONTACT_LISTING_PATH} className={`${LINK_CLASS} text-link`}>掲載を依頼する</Link></li>
            </ul>

            {/* カテゴリ */}
            {categories.length > 0 && (
              <div className="flex flex-col gap-3 min-w-[180px]">
                <span className="text-[#092040] font-bold text-sm">カテゴリ</span>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
                  {categories.map((name) => (
                    <li key={name} className="flex flex-col">
                      <Link href={categoryListingPath(name)}
                        className="self-start text-[#092040] text-xs text-link">
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 条件別のまとめ */}
            <div className="flex flex-col gap-3">
              <span className="text-[#092040] font-bold text-sm">まとめ</span>
              <ul className="flex flex-col gap-2">
                {TOPICS.map((topic) => (
                  <li key={topic.slug} className="flex flex-col">
                    <Link href={topicPath(topic)} className="self-start text-[#092040] text-xs text-link">{topic.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>
      </div>

      {/* 下部 */}
      <div className="border-t border-line px-8 md:px-16 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="text-navy text-xs">©2026 BEE log</p>
          <Link href="/privacy" className="text-navy text-xs text-link">プライバシーポリシー</Link>
          <Link href="/terms" className="text-navy text-xs text-link">利用規約</Link>
        </div>
      </div>
    </footer>
  );
}