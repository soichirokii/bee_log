import Link from "next/link";
import Icon from "./Icon";
import { BASE_URL } from "@/constants/site";
import { safeJsonLd } from "@/lib/json-ld";

type Crumb = { label: string; path: string };

// 記事とまとめのページのパンくず。構造化データ（BreadcrumbList）も一緒に出す。
// ホームは自動で付く。最後の項目は今いるページなのでリンクにしない
export default function Breadcrumbs({ items }: { items: Crumb[] }) {
  const crumbs = [{ label: "ホーム", path: "" }, ...items];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(({ label, path }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: label,
      item: `${BASE_URL}${path}`,
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <nav aria-label="パンくずリスト" className="hidden px-16 pb-1 pt-4 md:block">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs text-navy">
          {crumbs.map(({ label, path }, i) =>
            i === crumbs.length - 1 ? (
              <li key={path} aria-current="page" className="max-w-xs truncate font-bold text-navy">{label}</li>
            ) : (
              <li key={path} className="flex items-center gap-1.5">
                <Link href={path || "/"} className="text-link font-medium">{label}</Link>
                <Icon name="chevronRight" size={12} />
              </li>
            ),
          )}
        </ol>
      </nav>
    </>
  );
}
