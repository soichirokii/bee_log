import type { MetadataRoute } from "next";
import { getAllPublishedPosts } from "@/lib/notion";
import { BASE_URL } from "@/constants/site";
import { CATEGORY_NAMES } from "@/constants/categories";
import { getDeadlineStatus } from "@/lib/deadline";
import { categoryListingPath } from "@/lib/seo";
import { DEADLINES_PATH, deadlineMonthPath, isListedInMonths, openDeadlineMonths, postsInMonth } from "@/lib/deadline-months";
import { EDITORIAL_POLICY_PATH } from "@/lib/site-links";
import { postsInTopic, topicPath, TOPICS } from "@/lib/topics";
import type { Post } from "@/types/notion";

// 一覧の更新日は、載っている活動のうち最後に更新されたもの。活動がなければ省く（毎回「今日」と申告しない）
function latestUpdate(posts: Post[]): Date | undefined {
  const times = posts.map((post) => new Date(post.updatedAt).getTime()).filter((t) => !Number.isNaN(t));
  return times.length > 0 ? new Date(Math.max(...times)) : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPublishedPosts();

  // 次の年度の記事が公開済みの記事は、そちらへ転送されるので載せない
  const publishedIds = new Set(posts.map((post) => post.id));
  const postUrls = posts
    .filter((post) => !(post.nextPostId && publishedIds.has(post.nextPostId)))
    .map((post) => ({
      url: `${BASE_URL}/posts/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  // トップ・/search に並ぶのは締切前の活動だけ
  const openPosts = posts.filter((post) => getDeadlineStatus(post.deadline).kind !== "closed");
  const categoryUrls = CATEGORY_NAMES
    .map((category) => ({ category, posts: openPosts.filter((post) => post.category === category) }))
    .filter(({ posts: listed }) => listed.length > 0)
    .map(({ category, posts: listed }) => ({
      url: `${BASE_URL}${categoryListingPath(category)}`,
      lastModified: latestUpdate(listed),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));

  // 締切月のまとめ。募集中の活動がある月だけ載せる（それ以外の月は noindex）
  const deadlineMonths = openDeadlineMonths(openPosts);
  const deadlineUrls = deadlineMonths.length === 0 ? [] : [
    {
      url: `${BASE_URL}${DEADLINES_PATH}`,
      lastModified: latestUpdate(openPosts.filter(isListedInMonths)),
      changeFrequency: "daily" as const,
      priority: 0.8,
    },
    ...deadlineMonths.map(({ month }) => ({
      url: `${BASE_URL}${deadlineMonthPath(month)}`,
      lastModified: latestUpdate(postsInMonth(openPosts, month)),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];

  // 条件別のまとめ。募集中の活動がない間は noindex なので載せない
  const topicUrls = TOPICS
    .map((topic) => ({ topic, posts: postsInTopic(openPosts, topic) }))
    .filter(({ posts: listed }) => listed.length > 0)
    .map(({ topic, posts: listed }) => ({
      url: `${BASE_URL}${topicPath(topic)}`,
      lastModified: latestUpdate(listed),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));

  return [
    {
      url: BASE_URL,
      lastModified: latestUpdate(openPosts),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/search`,
      lastModified: latestUpdate(openPosts),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...categoryUrls,
    ...deadlineUrls,
    ...topicUrls,
    {
      url: `${BASE_URL}/about`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}${EDITORIAL_POLICY_PATH}`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...["/contact", "/privacy", "/terms"].map((path) => ({
      url: `${BASE_URL}${path}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    ...postUrls,
  ];
}
