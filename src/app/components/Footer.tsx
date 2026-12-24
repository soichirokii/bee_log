import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CHIP_PRESS_CLASS } from "@/constants/buttons";
import { CATEGORIES } from "@/constants/categories";
import { LOGO_IMAGE } from "@/constants/site";
import { DEADLINES_LABEL, DEADLINES_PATH } from "@/lib/deadline-months";
import { categoryListingPath } from "@/lib/seo";
import { CONTACT_LISTING_PATH, EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH, INSTAGRAM_URL, NAV_LINKS, X_URL } from "@/lib/site-links";
import { topicPath, TOPICS } from "@/lib/topics";
import FooterWave from "./FooterWave";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";
import { InstagramIcon, XIcon } from "./SocialIcons";

type FooterLink = { href: string; label: string };

const SITE_LINKS: FooterLink[] = [...NAV_LINKS, { href: DEADLINES_PATH, label: DEADLINES_LABEL }];
const CONTACT_LINKS: FooterLink[] = [
  { href: "/contact", label: "お問い合わせ" },
  { href: EDITORIAL_POLICY_PATH, label: EDITORIAL_POLICY_LABEL },
  { href: CONTACT_LISTING_PATH, label: "掲載を依頼する" },
];
const CATEGORY_LINKS: FooterLink[] = CATEGORIES.map(({ name }) => ({ href: categoryListingPath(name), label: name }));
const TOPIC_LINKS: FooterLink[] = TOPICS.map((topic) => ({ href: topicPath(topic), label: topic.label }));

// SNS の丸ボタン。紺の丸にクリームのロゴ、hover で色が入れ替わる
const SOCIAL_CLASS = `flex h-11 w-11 items-center justify-center rounded-full border-2 border-navy bg-navy text-[#FFFFF0] hover:bg-[#FFFFF0] hover:text-navy ${CHIP_PRESS_CLASS}`;

function LinkGroup({ heading, links, className = "", listClass = "flex flex-col" }: { heading: ReactNode; links: FooterLink[]; className?: string; listClass?: string }) {
  return (
    <div className={className}>
      <p className="mb-2 text-base font-black">{heading}</p>
      <ul className={listClass}>
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} className="inline-block py-1.5 text-sm font-medium text-link">{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="bg-[#FFFFF0] text-navy">
      <FooterWave />
      <div className="bg-yellow px-[5vw] md:px-16 pt-6 pb-8">
        <div className="flex flex-col gap-10 lg:flex-row lg:justify-between lg:gap-16">
          {/* ロゴ・SNS */}
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-6 lg:flex-col lg:items-start lg:justify-start">
            <Link href="/">
              <Image {...LOGO_IMAGE} alt="BEE log" className="h-16 w-auto lg:h-20" />
            </Link>
            <ul className="flex gap-3">
              <li>
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={SOCIAL_CLASS}>
                  <InstagramIcon size={20} />
                </a>
              </li>
              <li>
                <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="X（Twitter）" className={SOCIAL_CLASS}>
                  <XIcon size={18} />
                </a>
              </li>
              <li>
                <LineLink placement="footer" className={SOCIAL_CLASS}>
                  <LineIcon size={22} />
                  <span className="sr-only">LINE</span>
                </LineLink>
              </li>
            </ul>
          </div>

          {/* リンク群 */}
          <nav aria-label="フッター" className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[repeat(4,auto)] md:justify-between lg:gap-x-12">
            <LinkGroup heading="BEE log" links={SITE_LINKS} />
            <LinkGroup heading="運営について" links={CONTACT_LINKS} />
            <LinkGroup heading="カテゴリ" links={CATEGORY_LINKS} className="col-span-2 md:col-span-1" listClass="grid grid-cols-2 gap-x-6" />
            <LinkGroup heading="まとめ" links={TOPIC_LINKS} className="col-span-2 md:col-span-1" />
          </nav>
        </div>

        {/* 下部 */}
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
          <p>©2026 BEE log</p>
          <Link href="/privacy" className="py-1.5 text-link">プライバシーポリシー</Link>
          <Link href="/terms" className="py-1.5 text-link">利用規約</Link>
        </div>
      </div>
    </footer>
  );
}
