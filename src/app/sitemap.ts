import { getAllPublishedPosts } from "@/lib/notion";
import { BASE_URL } from "@/constants/site";

export default async function sitemap() {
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

  return [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 1,
    },
    {
      url: `${BASE_URL}/search`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    },
    ...["/contact", "/privacy", "/terms"].map((path) => ({
      url: `${BASE_URL}${path}`,
      lastModified: new Date(),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    ...postUrls,
  ];
}
