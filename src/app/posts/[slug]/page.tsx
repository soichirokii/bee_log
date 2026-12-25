import RegionalDeadlineNotice from "@/app/components/RegionalDeadlineNotice";
import { hasRegionalDeadline } from "@/lib/regional-deadline";
import { getPostWithContentBySlug, getPostBySlug, getAllPublishedSlugs, getPublishedPosts, getLatestSuccessor } from "@/lib/notion";
import { Post, PostWithContent, NotionBlock, RichText } from "@/types/notion";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import ConditionIcon, { type ConditionIconName } from "@/app/components/ConditionIcon";
import FallbackImage from "@/components/FallbackImage";
import Link from "next/link";
import MobileApplyButton, { MobileApplyBarSpacer } from "@/app/components/MobileApplyButton";
import LineInlineCta from "@/app/components/LineInlineCta";
import ClosedNotice from "@/app/components/ClosedNotice";
import ApplyActions from "@/app/components/ApplyActions";
import DeadlineBlock from "@/app/components/DeadlineBlock";
import TagChip from "@/app/components/TagChip";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import TrackPageView from "@/app/components/TrackPageView";
import TrackApplyView from "@/app/components/TrackApplyView";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import ActivityCard from "@/app/components/ActivityCard";
import { CATEGORY_TAG_CLASS } from "@/constants/categories";
import { INLINE_APPLY_BUTTON_ID, SIDEBAR_APPLY_BUTTON_ID } from "@/constants/buttons";
import { BASE_URL } from "@/constants/site";
import { formatJstDate, formatJstDateWithWeekday } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { deadlineMonthOf, deadlineMonthPath, monthLabel, postsInMonth } from "@/lib/deadline-months";
import { relatedTopics, topicPath } from "@/lib/topics";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { parseSchedule, ScheduleStep } from "@/lib/schedule";
import { getEventLocation } from "@/lib/event-location";
import { closedOfficialUrl } from "@/lib/official-url";
import { cloudinaryImage, cloudinaryOgpImage, coverImageSrc, isCloudinaryUrl, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { isFree } from "@/lib/fee";
import { safeJsonLd } from "@/lib/json-ld";
import { ALL_OPEN_ACTIVITIES_LABEL, categoryListingHeading, categoryListingPath, isListingCategory, ORGANIZATION_ID, postMetaDescription, postTitle, toMetaDescription } from "@/lib/seo";

export const revalidate = 1800;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

// performer（出演者・登壇者）は出さない。Notion に出演者の項目がなく、主催者は出演者とは限らないため
// （主催者を出演者として補うと、事実と違う構造化データになる）

function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;

  const match = ISO_DATE_PATTERN.exec(value);
  if (!match || Number.isNaN(Date.parse(value))) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function getOfferPrice(fee: string) {
  if (isFree(fee)) return { price: "0", priceCurrency: "JPY" };

  const normalizedFee = fee.trim().replace(/[\s,￥¥]/g, "").replace(/円$/, "");
  if (!/^\d+(?:\.\d+)?$/.test(normalizedFee)) return {};

  const price = Number(normalizedFee);
  return Number.isFinite(price) && price >= 0 ? { price, priceCurrency: "JPY" } : {};
}

// 一覧が取れなかったときは空にせず、例外のままビルドを止める（一時的な 429 は notion-fetch.ts が再試行済み）。
// 空で続けるとビルドは成功し、記事を1件も事前生成しないまま本番に出てしまう（全記事が初回アクセスで Notion に集中する）。
// 止めれば直前の本番がそのまま残る。ビルド後に公開した記事は、これまでどおりアクセス時に生成される（dynamicParams は既定の true）
export async function generateStaticParams() {
  const slugs = await getAllPublishedSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Not Found" };
  // カバー画像がCloudinary（永続URL）なら記事別OGP、それ以外は固定画像にフォールバック
  const ogImage = isCloudinaryUrl(post.imageUrl)
    ? cloudinaryOgpImage(post.imageUrl)
    : `${BASE_URL}/ogp.png`;
  // 検索結果には締切日や次回情報を添えた title と、締切・対象・参加費を先に置いた説明文を出す。
  // SNS のカードは画像が主役なので、title は活動名のまま、説明文は概要を120字に収めたものにする
  const isClosed = getDeadlineStatus(post.deadline).kind === "closed";
  const title = postTitle(post, isClosed);
  const description = toMetaDescription(post.summary);
  const postUrl = `${BASE_URL}/posts/${post.slug}`;
  return {
    title,
    description: postMetaDescription(post, isClosed),
    alternates: {
      canonical: postUrl,
    },
    // 締切後に非公開になった記事は、リンクやQRから来た人のためにページだけ残し、検索結果には出さない
    ...(post.isArchived ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "article",
      url: postUrl,
      title: post.title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: post.title }],
    },
  };
}

function RichTextRenderer({ items }: { items: RichText[] }) {
  return (
    <>
      {items.map((rt, i) => {
        let node: React.ReactNode = rt.plain_text;
        if (rt.annotations.code) node = <code key={i} className="bg-line px-1 rounded text-sm font-mono">{node}</code>;
        if (rt.annotations.bold) node = <strong key={i} className="font-bold">{node}</strong>;
        if (rt.annotations.italic) node = <em key={i}>{node}</em>;
        if (rt.annotations.strikethrough) node = <s key={i}>{node}</s>;
        if (rt.annotations.underline) node = <u key={i}>{node}</u>;
        if (rt.href) node = <a key={i} href={rt.href} target="_blank" rel="noopener noreferrer" className="text-[#092040] underline text-link">{node}</a>;
        return <span key={i}>{node}</span>;
      })}
    </>
  );
}

// bookmark / embed のURLは http(s) のみリンクにする
function safeHttpUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

// 本文セクションの見出し「詳細」が h2 のため、Notion の見出しは1段下げて h3〜h5 で出す
function BlockRenderer({ block }: { block: NotionBlock }) {
  switch (block.type) {
    case "heading_1":
      return <h3 className="border-t border-line pt-4 text-2xl font-black text-[#092040] mt-8 mb-4"><RichTextRenderer items={block.richText} /></h3>;
    case "heading_2":
      return <h4 className="border-t border-line pt-4 text-xl font-black text-[#092040] mt-6 mb-3"><RichTextRenderer items={block.richText} /></h4>;
    case "heading_3":
      return <h5 className="border-t border-line pt-4 text-lg font-bold text-[#092040] mt-4 mb-2"><RichTextRenderer items={block.richText} /></h5>;
    case "paragraph":
      return (
        <p className="text-navy-sub leading-relaxed mb-4">
          {block.richText.length > 0 ? <RichTextRenderer items={block.richText} /> : <br />}
        </p>
      );
    case "bulleted_list_item":
      return <li className="text-navy-sub leading-relaxed ml-4"><RichTextRenderer items={block.richText} /></li>;
    case "numbered_list_item":
      return <li className="text-navy-sub leading-relaxed ml-4"><RichTextRenderer items={block.richText} /></li>;
    case "code":
      return (
        <pre className="bg-navy text-[#FFFFF0] p-4 overflow-x-auto mb-4 text-sm">
          <code><RichTextRenderer items={block.richText} /></code>
        </pre>
      );
    case "quote":
      return (
        <blockquote className="border-l-4 border-[#FCBC2A] pl-4 my-4 text-navy-sub italic">
          <RichTextRenderer items={block.richText} />
        </blockquote>
      );
    case "divider":
      return <hr className="border-[#092040] my-8" />;
    case "image":
      return block.imageUrl ? (
        <figure className="my-6">
          <div className="relative w-full aspect-video overflow-hidden">
            <FallbackImage src={`/api/notion-image?blockId=${block.id}`} alt={block.caption?.[0]?.plain_text ?? ""} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
          </div>
          {block.caption && block.caption.length > 0 && (
            <figcaption className="text-center text-sm text-navy-sub mt-2">
              <RichTextRenderer items={block.caption} />
            </figcaption>
          )}
        </figure>
      ) : null;
    case "callout":
      return (
        <div className="flex gap-3 bg-[#FCBC2A]/15 p-4 mb-4">
          <span aria-hidden="true" className="shrink-0 leading-relaxed">{block.icon ?? "💡"}</span>
          <div className="min-w-0 flex-1 text-navy-sub leading-relaxed [&>*:last-child]:mb-0">
            {block.richText.length > 0 && (
              <p className="mb-4"><RichTextRenderer items={block.richText} /></p>
            )}
            {block.children && <BlocksRenderer blocks={block.children} />}
          </div>
        </div>
      );
    case "toggle":
      return (
        <details className="group mb-4 border-b border-[#092040] pb-2">
          <summary className="flex items-start gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-[#092040] leading-relaxed py-1">
            <span aria-hidden="true" className="shrink-0 text-xs leading-[1.625rem] transition-transform duration-base group-open:rotate-90 motion-reduce:transition-none">▶</span>
            <span className="min-w-0 flex-1"><RichTextRenderer items={block.richText} /></span>
          </summary>
          {block.children && (
            <div className="pl-4 pt-3 [&>*:last-child]:mb-0">
              <BlocksRenderer blocks={block.children} />
            </div>
          )}
        </details>
      );
    case "table": {
      const rows = (block.children ?? []).filter((child) => child.type === "table_row");
      if (rows.length === 0) return null;
      return (
        <div className="overflow-x-auto mb-4">
          <table className="w-full border-collapse text-sm">
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={row.id}>
                  {(row.cells ?? []).map((cell, cellIndex) => {
                    const isColumnHeader = block.hasColumnHeader === true && rowIndex === 0;
                    const isRowHeader = block.hasRowHeader === true && cellIndex === 0;
                    const cellClass = "border border-[#092040] px-3 py-2 align-top text-left min-w-[8em]";
                    // 太字は見出し行だけ。行見出し（1列目）は th のまま、背景だけ付けて文字は普通の太さ
                    return isColumnHeader || isRowHeader ? (
                      <th key={cellIndex} scope={isColumnHeader ? "col" : "row"} className={`${cellClass} bg-[#092040]/5 text-[#092040] ${isColumnHeader ? "font-bold" : "font-normal"}`}>
                        <RichTextRenderer items={cell} />
                      </th>
                    ) : (
                      <td key={cellIndex} className={`${cellClass} text-navy-sub`}>
                        <RichTextRenderer items={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "bookmark":
    case "embed": {
      const href = safeHttpUrl(block.url);
      if (!href) return null;
      return (
        <div className="mb-4">
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 border border-[#092040] px-4 py-3 text-sm text-[#092040] hover:bg-[#FCBC2A]/10 transition-colors">
            <span className="min-w-0 flex-1 underline break-all">{href}</span>
            <span aria-hidden="true" className="shrink-0">↗</span>
          </a>
          {block.caption && block.caption.length > 0 && (
            <p className="text-sm text-navy-sub mt-2"><RichTextRenderer items={block.caption} /></p>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

function BlocksRenderer({ blocks }: { blocks: NotionBlock[] }) {
  const result: React.ReactNode[] = [];
  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];
    if (block.type === "bulleted_list_item") {
      const items: NotionBlock[] = [];
      while (i < blocks.length && blocks[i].type === "bulleted_list_item") { items.push(blocks[i]); i++; }
      result.push(<ul key={`ul-${block.id}`} className="list-disc mb-4 space-y-1">{items.map((b) => <BlockRenderer key={b.id} block={b} />)}</ul>);
      continue;
    }
    if (block.type === "numbered_list_item") {
      const items: NotionBlock[] = [];
      while (i < blocks.length && blocks[i].type === "numbered_list_item") { items.push(blocks[i]); i++; }
      result.push(<ol key={`ol-${block.id}`} className="list-decimal mb-4 space-y-1">{items.map((b) => <BlockRenderer key={b.id} block={b} />)}</ol>);
      continue;
    }
    result.push(<BlockRenderer key={block.id} block={block} />);
    i++;
  }
  return <>{result}</>;
}

type Condition = { label: string; value: string; icon: ConditionIconName };

// 参加条件（対象学年・形式・地域・参加費）。空欄は「-」で出す
function ConditionList({ conditions, className }: { conditions: Condition[]; className: string }) {
  return (
    <dl className={className}>
      {conditions.map(({ label, value, icon }) => (
        <div key={label} className="min-w-0 rounded-card border border-line bg-surface p-3 md:p-4">
          <dt className="flex flex-wrap items-center gap-1.5 text-xs text-navy-sub mb-2">
            <ConditionIcon name={icon} />
            {label}
          </dt>
          <dd className="text-sm font-bold text-[#092040] break-words">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ── 関連活動スコアリング ── */
// カテゴリ/タグ一致でスコア付けし、一致が count に満たない場合は新着記事で補完する。
// これにより孤立記事でも必ず他記事への内部リンクが張られ、クロール導線が途切れない（SEO）。
function getRelatedPosts(allPosts: Post[], current: PostWithContent, count = 3): Post[] {
  const others = allPosts.filter((p) => p.id !== current.id);

  const scored = others
    .map((p) => {
      let score = 0;
      if (p.category && p.category === current.category) score += 10;
      current.tags.forEach((tag) => { if (p.tags.includes(tag)) score += 1; });
      return { post: p, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ post }) => post);

  if (scored.length >= count) return scored.slice(0, count);

  // 不足分を新着（updatedAt降順）で補完。既に選ばれた記事は除外する。
  const picked = new Set(scored.map((p) => p.id));
  const fallback = others
    .filter((p) => !picked.has(p.id))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return [...scored, ...fallback].slice(0, count);
}

// 締切が近い活動（カテゴリを問わず、締切前のものを締切順に）。関連する活動と重ならないようにし、
// 記事から記事への入口を増やす。締切日のない活動は「近い」とは言えないので入れない
function getDeadlineSoonPosts(allPosts: Post[], excludeIds: Set<string>, count = 3): Post[] {
  return allPosts
    .filter((p) => !excludeIds.has(p.id) && p.deadline && getDeadlineStatus(p.deadline).kind !== "closed")
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
    .slice(0, count);
}

// 記事下の活動カード欄（関連する活動・締切が近い活動で共通）
function PostCardSection({ title, href, linkLabel, posts }: { title: string; href: string; linkLabel: string; posts: Post[] }) {
  if (posts.length === 0) return null;
  return (
    <section className="px-[5vw] md:px-16 py-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-black text-xl text-[#092040]">{title}</h2>
        <div className="shrink-0">
          <ViewMoreButton href={href} label={linkLabel} />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {posts.map((p) => (
          <ActivityCard key={p.id} post={p} />
        ))}
      </div>
    </section>
  );
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostWithContentBySlug(slug);
  if (!post) notFound();
  if (slug !== post.slug) permanentRedirect(`/posts/${post.slug}`);
  // 次の年度の記事が公開されたら、旧年度のURLから 308 で転送して評価を引き継ぐ
  const successor = await getLatestSuccessor(post);
  if (successor) permanentRedirect(`/posts/${successor.slug}`);

  const allPosts = await getPublishedPosts();
  // 同じ月に締切がある、ほかの募集中の活動（締切月のまとめへの入口）
  const deadlineMonth = deadlineMonthOf(post);
  const hasSameMonthPosts = deadlineMonth !== null && postsInMonth(allPosts, deadlineMonth).some((p) => p.id !== post.id);
  // 関連する活動の下に並べる、まとめページへの入口（テーマのまとめ → 締切月のまとめ）
  const listLinks = [
    ...relatedTopics(allPosts, post).map((topic) => ({ href: topicPath(topic), label: topic.label })),
    ...(hasSameMonthPosts && deadlineMonth ? [{ href: deadlineMonthPath(deadlineMonth), label: `${monthLabel(deadlineMonth)}の活動` }] : []),
  ];
  const relatedPosts = getRelatedPosts(allPosts, post);
  const deadlineSoonPosts = getDeadlineSoonPosts(allPosts, new Set([post.id, ...relatedPosts.map((p) => p.id)]));

  // 締切当日（daysLeft = 0）までは応募可能、翌日以降（負の値）で締切済み。JST基準。
  const deadlineStatus = getDeadlineStatus(post.deadline);
  const isClosed = deadlineStatus.kind === "closed";

  const postUrl = `${BASE_URL}/posts/${post.slug}`;
  const applyUrl = post.applyUrl.trim();
  // 参加条件は見出しなしの4項目
  const conditions: Condition[] = [
    { label: "対象学年", value: post.targetGrade.join("・"), icon: "grade" },
    { label: "形式", value: post.format, icon: "format" },
    { label: "地域", value: post.region, icon: "region" },
    { label: "参加費", value: post.fee, icon: "fee" },
  ];
  // 日程。「活動期間」を「ラベル：内容」ごとのステップに分ける（締切は締切ブロックにあるので重ねない）。
  // 活動期間が空で開催日だけあるときは開催日を1ステップにする。「ラベル：」がない1行だけの文章は「活動期間」と見出しを付ける
  const parsedSteps = parseSchedule(post.period);
  const scheduleSteps: ScheduleStep[] =
    parsedSteps.length === 1 && parsedSteps[0].label === null
      ? [{ label: "活動期間", value: parsedSteps[0].value }]
      : parsedSteps.length > 0
        ? parsedSteps
        : post.eventStartDate
          ? [{ label: "開催日", value: formatJstDateWithWeekday(post.eventStartDate) }]
          : [];
  // モバイル固定バーは「応募できる」ときだけ出す
  const showMobileApplyBar = Boolean(applyUrl) && !isClosed;
  // 構造化データに載せる画像（16:9）
  const imageUrl = isCloudinaryUrl(post.imageUrl)
    ? cloudinaryImage(post.imageUrl, "wide", IMAGE_WIDTH.large)
    : `${BASE_URL}/ogp.png`;
  // カテゴリ絞り込みは検索ページで行う
  const categoryHref = categoryListingPath(post.category);
  // 「関連する活動」の View more と、募集が終わった記事の案内のリンクは、同じカテゴリに募集中の活動があればそのカテゴリの一覧へ。
  // なければ（一覧が0件で noindex になるので）探すページ全体へ
  const hasOpenInCategory = isListingCategory(post.category) && allPosts.some((p) => p.category === post.category);
  const openListing = hasOpenInCategory
    ? { href: categoryHref, label: `${categoryListingHeading(post.category)}を見る` }
    : { href: "/search", label: "募集中の活動を探す" };

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.summary,
    image: imageUrl,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    // 記事を書いたのは BEE log。主催者は Event の organizer で表す
    author: { "@type": "Organization", "@id": ORGANIZATION_ID, name: "BEE log", url: BASE_URL },
    publisher: { "@type": "Organization", "@id": ORGANIZATION_ID, name: "BEE log", url: BASE_URL, logo: { "@type": "ImageObject", url: `${BASE_URL}/ogp.png` } },
    url: postUrl,
    mainEntityOfPage: postUrl,
  };

  const eventLocation = getEventLocation(post, applyUrl, postUrl);
  const organizerName = post.organizer.trim();
  // 主催者URL専用プロパティは無いため、応募URL → 記事URL の順でフォールバックする。
  const organizerUrl = applyUrl || postUrl;
  const organizer = organizerName
    ? { "@type": "Organization", name: organizerName, url: organizerUrl }
    : undefined;
  // 応募開始日プロパティは無いため validFrom は公開日で代用する。
  const offerValidFrom = isValidIsoDate(post.publishedAt) ? post.publishedAt : undefined;
  // 締切を過ぎていれば OutOfStock、それ以外（締切前・締切なし）は InStock。
  const offerAvailability = isClosed
    ? "https://schema.org/OutOfStock"
    : "https://schema.org/InStock";
  // Offer は price が必須（無料=0 または数値）。参加費が数値化できない場合は
  // offers 自体を出さず、「price 欠落」の警告を避ける。
  const offerPrice = getOfferPrice(post.fee);
  const hasOfferPrice = "price" in offerPrice;
  const eventJsonLd = isValidIsoDate(post.eventStartDate) && eventLocation
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: post.title,
        startDate: post.eventStartDate,
        ...(isValidIsoDate(post.eventEndDate) ? { endDate: post.eventEndDate } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        location: eventLocation.location,
        eventAttendanceMode: eventLocation.eventAttendanceMode,
        ...(organizer ? { organizer } : {}),
        ...(applyUrl && hasOfferPrice
          ? {
              offers: {
                "@type": "Offer",
                url: applyUrl,
                availability: offerAvailability,
                ...(offerValidFrom ? { validFrom: offerValidFrom } : {}),
                ...(isValidIsoDate(post.deadline) ? { validThrough: post.deadline } : {}),
                ...offerPrice,
              },
            }
          : {}),
        image: imageUrl,
        description: post.summary,
        url: postUrl,
      }
    : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: BASE_URL },
      ...(post.category
        ? [{ "@type": "ListItem", position: 2, name: post.category, item: `${BASE_URL}${categoryHref}` }]
        : []),
      { "@type": "ListItem", position: post.category ? 3 : 2, name: post.title },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <TrackPageView activityId={post.id} slug={post.slug} category={post.category} tags={post.tags} />
      <TrackApplyView activityId={post.id} slug={post.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }} />
      {eventJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(eventJsonLd) }} />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      <Navbar />
      {/* パンくずリスト */}
      <nav aria-label="パンくずリスト" className="hidden md:block px-[5vw] md:px-16 pt-4 pb-1">
        <ol className="flex items-center gap-1.5 text-xs text-[#092040]/60 flex-wrap">
          <li>
            <Link href="/" className="text-link font-medium">ホーム</Link>
          </li>
          {post.category && (
            <>
              <li aria-hidden="true" className="select-none">›</li>
              <li>
                <Link
                  href={categoryHref}
                  className="text-link font-medium"
                >
                  {post.category}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true" className="select-none">›</li>
          <li aria-current="page" className="text-[#092040] font-bold truncate max-w-[180px] md:max-w-xs">
            {post.title}
          </li>
        </ol>
      </nav>

      <header className="px-[5vw] md:px-16 pt-4 md:pt-8">
        {post.imageUrl && (
          <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-card bg-surface">
            <FallbackImage src={coverImageSrc(post.imageUrl, post.id, "wide", IMAGE_WIDTH.large)} alt={post.title} fill sizes="(max-width: 767px) 90vw, calc(100vw - 128px)" priority className="object-cover" />
          </div>
        )}
        {post.category && (
          <div className="mb-3"><Link href={categoryHref} className={`${CATEGORY_TAG_CLASS} hover:bg-yellow transition-colors`}>{post.category}</Link></div>
        )}
        <h1 className="text-navy text-2xl md:text-4xl font-black leading-tight">{post.title}</h1>
        {post.organizer && <p className="text-navy-sub text-sm mt-2">{post.organizer}</p>}
        <ConditionList conditions={conditions} className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4" />
      </header>

      {/* メインコンテンツ */}
      <div className="px-[5vw] md:px-16 py-8">
        <div className="flex flex-col md:flex-row md:items-start gap-8 md:gap-12">

          {/* 左：本文 */}
          <div className="flex-1 min-w-0">
            {/* モバイルのみ：締切ブロック（PC は右の sticky 枠に出す） */}
            <div className="md:hidden rounded-card border border-line bg-surface shadow-card p-4 mb-6 space-y-5">
              <DeadlineBlock activityId={post.id} deadline={post.deadline} status={deadlineStatus} />
              <ApplyActions id={INLINE_APPLY_BUTTON_ID} applyUrl={applyUrl} deadline={post.deadline} initialStatus={deadlineStatus} activityId={post.id} activityTitle={post.title} slug={post.slug} placement="body" />
            </div>

            {hasRegionalDeadline(post.id) && <RegionalDeadlineNotice />}

            {isClosed && (
              <ClosedNotice
                activity={{ id: post.id, slug: post.slug }}
                deadline={post.deadline}
                recruitSeason={post.recruitSeason}
                // 主催者のサイトへのリンクは毎年開催の記事だけ（応募URLがフォームや紹介サイトなら出さない）
                officialUrl={post.isAnnual ? closedOfficialUrl(applyUrl) : null}
                isOneOff={!post.isAnnual}
                openListing={openListing}
              />
            )}

            {/* 日程：モバイルは縦、PC は横のタイムライン。ステップが1つだけなら線は引かない */}
            {scheduleSteps.length > 0 && (
              <section className="mb-8">
                <h2 className="border-t border-line pt-4 text-[#092040] font-black text-lg mb-4">
                  日程
                </h2>
                {scheduleSteps.length === 1 ? (
                  <div>
                    {scheduleSteps[0].label && <div className="text-xs text-navy-sub mb-1">{scheduleSteps[0].label}</div>}
                    <p className="text-sm font-bold text-[#092040] break-words">{scheduleSteps[0].value}</p>
                  </div>
                ) : (
                  <ol className="flex flex-col md:flex-row gap-5 md:gap-6">
                    {scheduleSteps.map(({ label, value }, index) => (
                      <li key={`${index}-${label ?? value}`} className="relative pl-6 md:pl-0 md:pt-6 md:flex-1 min-w-0">
                        <span aria-hidden="true" className="absolute left-0 top-1.5 md:top-0 w-[11px] h-[11px] rounded-full bg-[#092040]" />
                        {/* 次のステップの点までつなぐ線（最後のステップにはない）。点（11px）の端から次の点の端まで隙間なくつなぐ。
                            モバイル: 点の下端（top 6px + 11px）から、gap 20px + 次の点の top 6px 先まで。PC: 点の右端から gap 24px 先まで */}
                        {index < scheduleSteps.length - 1 && (
                          <span aria-hidden="true" className="absolute left-[5px] top-[17px] -bottom-[26px] w-px bg-[#092040] md:left-[11px] md:-right-6 md:top-[5px] md:bottom-auto md:w-auto md:h-px" />
                        )}
                        {label && <div className="text-xs text-navy-sub mb-1">{label}</div>}
                        <p className="text-sm font-bold text-[#092040] break-words">{value}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

            {post.summary && (
              <section className="mb-8">
                <h2 className="border-t border-line pt-4 text-[#092040] font-black text-lg mb-3">
                  概要
                </h2>
                <p className="text-navy-sub leading-relaxed whitespace-pre-wrap">{post.summary}</p>
              </section>
            )}

            {/* BEE logのひとこと：編集部（現役の高校生）がこの活動をすすめる理由。Notion「ひとこと」が空なら出さない */}
            {post.comment && (
              <section aria-labelledby="beelog-comment-heading" className="mb-8 rounded-2xl border border-line bg-white p-5 md:p-6">
                <h2 id="beelog-comment-heading" className="text-sm font-bold text-navy-sub mb-2">
                  BEE logのひとこと
                </h2>
                <p className="text-[#092040] leading-relaxed whitespace-pre-wrap">{post.comment}</p>
              </section>
            )}

            {post.blocks.length > 0 && (
              <section className="pt-4 mb-8">
                <h2 className="border-t border-line pt-4 text-[#092040] font-black text-lg mb-6">
                  詳細
                </h2>
                <BlocksRenderer blocks={post.blocks} />
              </section>
            )}

            {post.tags.length > 0 && (
              <section className="mb-8">
                <h2 className="border-t border-line pt-4 text-[#092040] font-black text-lg mb-3">
                  タグ
                </h2>
                <div className="flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <TagChip key={tag} tag={tag} />
                  ))}
                </div>
              </section>
            )}

            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-navy-sub pt-4">
              <div className="flex gap-1.5">
                <dt>掲載日</dt>
                <dd><time dateTime={post.publishedAt}>{formatJstDate(post.publishedAt)}</time></dd>
              </div>
              <div className="flex gap-1.5">
                <dt>更新日</dt>
                <dd><time dateTime={post.updatedAt}>{formatJstDate(post.updatedAt)}</time></dd>
              </div>
            </dl>

            {/* 締切後は上の案内に LINE ボタンがあるので重ねない */}
            {!isClosed && <LineInlineCta activity={{ id: post.id, slug: post.slug }} />}
          </div>

          {/* 右：締切と応募の sticky 枠（PC のみ） */}
          <aside className="hidden md:block md:w-[clamp(320px,42%,480px)] shrink-0 md:sticky md:top-sticky">
            <div className="rounded-card border border-line bg-surface shadow-card p-6 flex flex-col gap-6">
              <DeadlineBlock activityId={post.id} deadline={post.deadline} status={deadlineStatus} />
              <ApplyActions id={SIDEBAR_APPLY_BUTTON_ID} applyUrl={applyUrl} deadline={post.deadline} initialStatus={deadlineStatus} activityId={post.id} activityTitle={post.title} slug={post.slug} placement="sidebar" />
            </div>
          </aside>

        </div>
      </div>

      {/* 関連する活動・締切が近い活動（探すページと同じカード） */}
      <PostCardSection
        title="関連する活動"
        href={hasOpenInCategory ? categoryHref : "/search"}
        linkLabel={hasOpenInCategory ? categoryListingHeading(post.category) : ALL_OPEN_ACTIVITIES_LABEL}
        posts={relatedPosts}
      />
      {listLinks.length > 0 && (
        <ul className="flex flex-col gap-2 px-[5vw] pb-10 pt-2 md:flex-row md:flex-wrap md:gap-x-10 md:px-16">
          {listLinks.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-11 items-center justify-between gap-2 rounded-full font-bold text-navy md:inline-flex md:gap-4 md:text-lg">
                {label}を見る
                <ArrowCapsule direction="right" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <PostCardSection title="締切が近い活動" href="/search" linkLabel={ALL_OPEN_ACTIVITIES_LABEL} posts={deadlineSoonPosts} />

      {showMobileApplyBar && (
        <MobileApplyButton applyUrl={applyUrl} deadline={post.deadline} deadlineStatus={deadlineStatus} activityId={post.id} activityTitle={post.title} slug={post.slug} />
      )}
      <Footer />
      {showMobileApplyBar && <MobileApplyBarSpacer applyUrl={applyUrl} deadline={post.deadline} deadlineStatus={deadlineStatus} />}
    </div>
  );
}
