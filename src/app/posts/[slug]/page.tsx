import RegionalDeadlineNotice from "@/app/components/RegionalDeadlineNotice";
import { hasRegionalDeadline } from "@/lib/regional-deadline";
import { getPostWithContentBySlug, getPostBySlug, getAllPublishedSlugs, getPublishedPosts, getLatestSuccessor } from "@/lib/notion";
import type { Post } from "@/types/notion";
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
import Breadcrumbs from "@/app/components/Breadcrumbs";
import ActivityCard from "@/app/components/ActivityCard";
import { CATEGORY_TAG_CLASS } from "@/constants/categories";
import { INLINE_APPLY_BUTTON_ID, SIDEBAR_APPLY_BUTTON_ID } from "@/constants/buttons";
import { BASE_URL } from "@/constants/site";
import { formatJstDate, formatJstDateRange } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { deadlineMonthOf, deadlineMonthPath, monthLabel, postsInMonth } from "@/lib/deadline-months";
import { relatedTopics, topicPath } from "@/lib/topics";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { parseSchedule, ScheduleStep } from "@/lib/schedule";
import { postJsonLd } from "@/lib/post-json-ld";
import { getDeadlineSoonPosts, getRelatedPosts } from "@/lib/related-posts";
import NotionBlocks from "./NotionBlocks";
import { closedOfficialUrl } from "@/lib/official-url";
import { cloudinaryOgpImage, coverImageSrc, isCloudinaryUrl, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { safeJsonLd } from "@/lib/json-ld";
import { ALL_OPEN_ACTIVITIES_LABEL, categoryListingHeading, categoryListingPath, isListingCategory, postMetaDescription, postTitle, toMetaDescription } from "@/lib/seo";

export const revalidate = 1800;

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

type Condition = { label: string; value: string; icon: ConditionIconName };

// 参加条件（対象学年・形式・地域・参加費）。空欄は「-」で出す
function ConditionList({ conditions, className }: { conditions: Condition[]; className: string }) {
  return (
    <dl className={className}>
      {conditions.map(({ label, value, icon }) => (
        <div key={label} className="min-w-0 rounded-card border border-line bg-surface p-3 md:p-4">
          <dt className="flex flex-wrap items-center gap-1.5 text-xs text-navy mb-2">
            <ConditionIcon name={icon} />
            {label}
          </dt>
          <dd className="text-sm font-bold text-[#092040] break-words">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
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

  const jsonLd = postJsonLd(post, isClosed);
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
          ? [{ label: "開催日", value: formatJstDateRange(post.eventStartDate, post.eventEndDate) }]
          : [];
  // モバイル固定バーは「応募できる」ときだけ出す
  const showMobileApplyBar = Boolean(applyUrl) && !isClosed;
  // カテゴリ絞り込みは検索ページで行う
  const categoryHref = categoryListingPath(post.category);
  // 「関連する活動」の View more と、募集が終わった記事の案内のリンクは、同じカテゴリに募集中の活動があればそのカテゴリの一覧へ。
  // なければ（一覧が0件で noindex になるので）探すページ全体へ
  const hasOpenInCategory = isListingCategory(post.category) && allPosts.some((p) => p.category === post.category);
  const openListing = hasOpenInCategory
    ? { href: categoryHref, label: `${categoryListingHeading(post.category)}を見る` }
    : { href: "/search", label: "募集中の活動を探す" };

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <TrackPageView activityId={post.id} slug={post.slug} category={post.category} tags={post.tags} />
      <TrackApplyView activityId={post.id} slug={post.slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd.article) }} />
      {jsonLd.event && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd.event) }} />
      )}

      <Navbar />
      <Breadcrumbs
        items={[
          ...(post.category ? [{ label: post.category, path: categoryHref }] : []),
          { label: post.title, path: `/posts/${post.slug}` },
        ]}
      />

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
        {post.organizer && <p className="text-navy text-sm mt-2">{post.organizer}</p>}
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
                    {scheduleSteps[0].label && <div className="text-xs text-navy mb-1">{scheduleSteps[0].label}</div>}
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
                        {label && <div className="text-xs text-navy mb-1">{label}</div>}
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
                <p className="text-navy leading-relaxed whitespace-pre-wrap">{post.summary}</p>
              </section>
            )}

            {/* BEE logのひとこと：編集部（現役の高校生）がこの活動をすすめる理由。Notion「ひとこと」が空なら出さない */}
            {post.comment && (
              <section aria-labelledby="beelog-comment-heading" className="mb-8 rounded-2xl border border-line bg-white p-5 md:p-6">
                <h2 id="beelog-comment-heading" className="text-sm font-bold text-navy mb-2">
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
                <NotionBlocks blocks={post.blocks} />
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

            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-navy pt-4">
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
