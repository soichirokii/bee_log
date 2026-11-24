import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  Post,
  PostWithContent,
  NotionBlock,
  NotionBlockType,
  RichText,
} from "@/types/notion";
import { shiftJstDate, todayJst } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { getSupabase } from "@/lib/supabase";
import { normalizeFormat } from "@/constants/categories";

const NOTION_TOKEN = process.env.NOTION_TOKEN!;
const DATABASE_ID = process.env.NOTION_DATABASE_ID!;

const notionHeaders = {
  Authorization: `Bearer ${NOTION_TOKEN}`,
  "Notion-Version": "2022-06-28",
  "Content-Type": "application/json",
};

// Notion S3画像URLは約1時間で期限切れになるため、60秒でリバリデートする
// S3 URL有効期限（1時間）より十分短いため画像の期限切れは発生しない
const REVALIDATE = 60;

// 記事を公開した日。公開にチェックした夜に api/unpublish-expired が入れる
const PUBLISHED_DATE_PROPERTY = "公開日";

// Notion API raw response types
type RawRichTextItem = {
  plain_text?: string;
  href?: string | null;
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
    code?: boolean;
  };
};

type RawFile = {
  file?: { url: string };
  external?: { url: string };
};

type RawPropertyValue = {
  title?: RawRichTextItem[];
  rich_text?: RawRichTextItem[];
  select?: { name: string };
  multi_select?: { name: string }[];
  date?: { start: string; end?: string | null };
  checkbox?: boolean;
  url?: string | null;
  files?: RawFile[];
  relation?: { id: string }[];
};

type RawPage = {
  id: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, RawPropertyValue>;
};

type RawBlockData = {
  rich_text?: RawRichTextItem[];
  caption?: RawRichTextItem[];
  language?: string;
  type?: string;
  external?: { url: string };
  file?: { url: string };
  icon?: { type?: string; emoji?: string };
  url?: string;
  cells?: RawRichTextItem[][];
  has_column_header?: boolean;
  has_row_header?: boolean;
};

type RawBlock = {
  id: string;
  type: string;
  has_children?: boolean;
} & { [key: string]: RawBlockData | string | boolean | undefined };

type NotionQueryResult = {
  results: RawPage[];
  has_more: boolean;
  next_cursor: string | null;
};

type NotionBlockResult = {
  results: RawBlock[];
  has_more: boolean;
  next_cursor: string | null;
};

function extractRichText(richTextArray: RawRichTextItem[]): RichText[] {
  if (!Array.isArray(richTextArray)) return [];
  return richTextArray.map((rt) => ({
    plain_text: rt.plain_text ?? "",
    href: rt.href ?? null,
    annotations: {
      bold: rt.annotations?.bold ?? false,
      italic: rt.annotations?.italic ?? false,
      strikethrough: rt.annotations?.strikethrough ?? false,
      underline: rt.annotations?.underline ?? false,
      code: rt.annotations?.code ?? false,
    },
  }));
}

// rich_text / title は装飾（太字・リンク等）が変わるたびに断片が分かれるため、全断片をつなげて取得する
function joinPlainText(items: RawRichTextItem[] | undefined): string {
  return (items ?? []).map((item) => item.plain_text ?? "").join("");
}

function pageToPost(page: RawPage): Post {
  const props = page.properties;

  const filesData = props["ファイル&メディア"]?.files ?? null;

  const imageUrl: string | null =
    filesData?.[0]?.file?.url ??
    filesData?.[0]?.external?.url ??
    null;

  return {
    id: page.id,
    slug: joinPlainText(props["slug"]?.rich_text) || page.id,
    title: joinPlainText(props["タイトル"]?.title) || "Untitled",
    organizer: joinPlainText(props["主催者"]?.rich_text),
    category: props["カテゴリ"]?.select?.name ?? "",
    deadline: props["応募締切"]?.date?.start ?? null,
    eventStartDate: props["開催日"]?.date?.start,
    eventEndDate: props["開催日"]?.date?.end ?? undefined,
    period: joinPlainText(props["活動期間"]?.rich_text),
    targetGrade: (props["対象学年"]?.multi_select ?? []).map((t) => t.name),
    format: normalizeFormat(props["形式"]?.select?.name ?? ""),
    region: joinPlainText(props["地域"]?.rich_text),
    fee: joinPlainText(props["参加費"]?.rich_text),
    tags: (props["タグ"]?.multi_select ?? []).map((t) => t.name),
    summary: joinPlainText(props["概要"]?.rich_text),
    applyUrl: props["応募URL"]?.url ?? "",
    isFeatured: props["注目"]?.checkbox ?? false,
    isPublished: props["公開"]?.checkbox ?? false,
    isAnnual: props["毎年開催"]?.checkbox ?? false,
    nextPostId: props["次回の記事"]?.relation?.[0]?.id ?? null,
    recruitSeason: joinPlainText(props["例年の募集時期"]?.rich_text),
    imageUrl,
    createdAt: page.created_time,
    publishedAt: props[PUBLISHED_DATE_PROPERTY]?.date?.start ?? page.created_time,
    updatedAt: page.last_edited_time ?? page.created_time,
  };
}

const SUPPORTED_BLOCK_TYPES: NotionBlockType[] = [
  "paragraph","heading_1","heading_2","heading_3",
  "bulleted_list_item","numbered_list_item",
  "code","quote","divider","image",
  "callout","toggle","table","table_row","bookmark","embed",
];

// 子ブロックを描画に使うタイプ（table の子は table_row）
const BLOCK_TYPES_WITH_CHILDREN = new Set<NotionBlockType>(["callout", "toggle", "table"]);
// 入れ子の上限（無限再帰の保険）。toggle → toggle → table → table_row 程度は余裕を持って取れる。
const MAX_BLOCK_DEPTH = 5;

function rawBlockToNotionBlock(block: RawBlock): NotionBlock {
  const type: NotionBlockType = SUPPORTED_BLOCK_TYPES.includes(block.type as NotionBlockType)
    ? (block.type as NotionBlockType)
    : "unsupported";

  const rawData = block[block.type];
  const blockData: RawBlockData = typeof rawData === "object" && rawData !== null ? rawData : {};
  const richText = extractRichText(blockData.rich_text ?? []);

  let imageUrl: string | undefined;
  let caption: RichText[] | undefined;
  if (type === "image") {
    imageUrl = blockData.type === "external"
      ? blockData.external?.url
      : blockData.file?.url;
    caption = extractRichText(blockData.caption ?? []);
  }

  const language = type === "code" ? (blockData.language ?? "plain text") : undefined;

  const notionBlock: NotionBlock = { id: block.id, type, richText, language, imageUrl, caption };

  switch (type) {
    case "callout":
      // 絵文字以外（アップロード画像等）のアイコンはURLが期限切れになるため使わず、描画側の既定アイコンに任せる
      if (blockData.icon?.type === "emoji") notionBlock.icon = blockData.icon.emoji;
      break;
    case "table":
      notionBlock.hasColumnHeader = blockData.has_column_header ?? false;
      notionBlock.hasRowHeader = blockData.has_row_header ?? false;
      break;
    case "table_row":
      notionBlock.cells = (blockData.cells ?? []).map(extractRichText);
      break;
    case "bookmark":
    case "embed":
      notionBlock.url = blockData.url;
      notionBlock.caption = extractRichText(blockData.caption ?? []);
      break;
  }

  return notionBlock;
}

// 公開中かつ締切未経過（または締切なし）の活動を取得。revalidate は呼び出し側の要件で切り替える。
// Notion の日付の絞り込みは時刻付きの締切をどの時間帯の日付で比べるかが読み切れないため、1日広めに取り、
// 締切済みかどうかは deadline.ts で判定する（時刻付きの締切は、その時刻を過ぎたら一覧から外れる）
async function fetchOpenPublishedPosts(revalidate: number): Promise<Post[]> {
  const res = await fetch(
    `https://api.notion.com/v1/databases/${DATABASE_ID}/query`,
    {
      method: "POST",
      headers: notionHeaders,
      body: JSON.stringify({
        sorts: [{ property: "応募締切", direction: "ascending" }],
        filter: {
          and: [
            { property: "公開", checkbox: { equals: true } },
            {
              or: [
                { property: "応募締切", date: { on_or_after: shiftJstDate(todayJst(), -1) } },
                { property: "応募締切", date: { is_empty: true } },
              ],
            },
          ],
        },
      }),
      next: { revalidate },
    }
  );

  if (!res.ok) throw new Error(`Notion API error: ${res.status}`);
  const data = await res.json() as NotionQueryResult;
  return data.results.map(pageToPost).filter((post) => getDeadlineStatus(post.deadline).kind !== "closed");
}

// cache(): 同一リクエスト内（generateMetadata とページ本体など）の重複呼び出しを1回にまとめる
export const getPublishedPosts = cache((): Promise<Post[]> => fetchOpenPublishedPosts(REVALIDATE));

// DB クエリを最後のページまでたどる（1回100件まで）。キャッシュの指定は呼び出し側から渡す
async function queryAllPosts(
  query: Record<string, unknown>,
  cacheInit: { next: { revalidate: number } } | { cache: "no-store" },
): Promise<Post[]> {
  const posts: Post[] = [];
  let cursor: string | null = null;
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${DATABASE_ID}/query`, {
      method: "POST",
      headers: notionHeaders,
      body: JSON.stringify({ ...query, ...(cursor ? { start_cursor: cursor } : {}) }),
      ...cacheInit,
    });
    if (!res.ok) throw new Error(`Notion API error: ${res.status}`);
    const data = await res.json() as NotionQueryResult;
    posts.push(...data.results.map(pageToPost));
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);
  return posts;
}

// 公開中の全記事（締切経過分も含む）。記事ページ・sitemap用。
// 毎年開催の記事は締切後も残るので、100件を超えてもすべて取る
export const getAllPublishedPosts = cache((): Promise<Post[]> =>
  queryAllPosts(
    {
      sorts: [{ property: "応募締切", direction: "descending" }],
      filter: { property: "公開", checkbox: { equals: true } },
    },
    { next: { revalidate: REVALIDATE } },
  ),
);

// 公開中で、応募締切が明日（JST）以前の活動。締切済みかどうかの最終判定は呼び出し側で deadline.ts を使う。
// 時刻付きの締切（海外の時間帯を含む）を取りこぼさないよう、Notion の絞り込みは1日広めにする
// 自動非公開（api/unpublish-expired）用なのでキャッシュしない
export function getPublishedPostsWithDeadlineUpToToday(): Promise<Post[]> {
  return queryAllPosts(
    {
      filter: {
        and: [
          { property: "公開", checkbox: { equals: true } },
          { property: "応募締切", date: { on_or_before: shiftJstDate(todayJst(), 1) } },
        ],
      },
    },
    { cache: "no-store" },
  );
}

// 「次回の記事」をたどって、公開中のいちばん新しい年度の記事を返す。転送先がなければ null。
// 2025 → 2026 → 2027 のように続いても、旧URLから最新へ1回の転送で届くようにする
const MAX_NEXT_POST_HOPS = 10;

export async function getLatestSuccessor(post: Post): Promise<Post | null> {
  const visited = new Set([post.id]);
  let latest: Post | null = null;
  let nextId = post.nextPostId;
  while (nextId && !visited.has(nextId) && visited.size <= MAX_NEXT_POST_HOPS) {
    visited.add(nextId);
    const next = await getPostById(nextId);
    // 次回の記事がまだ下書き（非公開）なら、そこで止めて今の記事を出し続ける
    if (!next?.isPublished) break;
    latest = next;
    nextId = next.nextPostId;
  }
  return latest;
}

// 公開中で「公開日」が空の活動。公開日の自動記入（api/unpublish-expired）用なのでキャッシュしない
export function getPublishedPostsWithoutPublishedDate(): Promise<Post[]> {
  return queryAllPosts(
    {
      filter: {
        and: [
          { property: "公開", checkbox: { equals: true } },
          { property: PUBLISHED_DATE_PROPERTY, date: { is_empty: true } },
        ],
      },
    },
    { cache: "no-store" },
  );
}

// 活動の「公開日」を入れる（YYYY-MM-DD）
export async function setPublishedDate(pageId: string, date: string): Promise<void> {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: notionHeaders,
    body: JSON.stringify({ properties: { [PUBLISHED_DATE_PROPERTY]: { date: { start: date } } } }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Notion API error: ${res.status} (${pageId})`);
}

// 活動の「公開」チェックを外す（Notion 上で非公開に戻す）
export async function unpublishPost(pageId: string): Promise<void> {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: notionHeaders,
    body: JSON.stringify({ properties: { "公開": { checkbox: false } } }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Notion API error: ${res.status} (${pageId})`);
}

// 人気のタグ（公開中の全活動のタグ出現数トップN）。リアルタイム性は不要なため6時間キャッシュ。
// unstable_cache はページ側の dynamic = "force-dynamic" の影響を受けず、独立して6時間保持される。
const DEFAULT_POPULAR_TAGS = ["アイデア", "起業", "ピッチ", "地域課題", "課題解決"];

const computePopularTags = unstable_cache(
  async (limit: number): Promise<string[]> => {
    const posts = await getAllPublishedPosts();
    const tagCount: Record<string, number> = {};
    posts.forEach((post) => {
      (post.tags ?? []).forEach((tag) => {
        if (!tag) return;
        tagCount[tag] = (tagCount[tag] ?? 0) + 1;
      });
    });
    return Object.entries(tagCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([tag]) => tag);
  },
  ["popular-tags"],
  { revalidate: 21600 }
);

// tag_stats は /api/track 経由で誰でも数を増やせるので、公開中の記事に実在するタグだけを表示する。
// 実在しないタグで上位が埋まっても表示が空にならないよう、多めに取ってから絞る。
const TRACKED_TAG_CANDIDATES = 50;

const getTrackedPopularTags = unstable_cache(
  async (limit: number): Promise<string[]> => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const [{ data, error }, posts] = await Promise.all([
      supabase
        .from("tag_stats")
        .select("tag")
        .order("view_count", { ascending: false })
        .limit(TRACKED_TAG_CANDIDATES),
      getAllPublishedPosts(),
    ]);
    if (error) throw error;
    const knownTags = new Set(posts.flatMap((post) => post.tags ?? []));
    return (data ?? [])
      .map(({ tag }) => tag)
      .filter((tag): tag is string => typeof tag === "string" && knownTags.has(tag))
      .slice(0, limit);
  },
  ["tracked-popular-tags-v2"],
  { revalidate: 21600 }
);

export async function getPopularTags(limit: number = 5): Promise<string[]> {
  try {
    const trackedTags = await getTrackedPopularTags(limit);
    if (trackedTags.length > 0) return trackedTags;
    const tags = await computePopularTags(limit);
    return tags.length > 0 ? tags : DEFAULT_POPULAR_TAGS;
  } catch {
    try {
      const tags = await computePopularTags(limit);
      return tags.length > 0 ? tags : DEFAULT_POPULAR_TAGS;
    } catch {
      return DEFAULT_POPULAR_TAGS;
    }
  }
}

export const getPostById = cache(async (id: string): Promise<Post | null> => {
  const res = await fetch(`https://api.notion.com/v1/pages/${id}`, {
    headers: notionHeaders,
    next: { revalidate: REVALIDATE },
  });
  if (!res.ok) return null;
  return pageToPost(await res.json() as RawPage);
});

async function fetchBlockChildren(blockId: string, depth: number): Promise<NotionBlock[]> {
  const rawBlocks: RawBlock[] = [];
  let cursor: string | undefined;

  do {
    const url = `https://api.notion.com/v1/blocks/${blockId}/children?page_size=100${
      cursor ? `&start_cursor=${cursor}` : ""
    }`;
    const res = await fetch(url, {
      headers: notionHeaders,
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) throw new Error(`Notion API error: ${res.status}`);
    const data = await res.json() as NotionBlockResult;
    rawBlocks.push(...data.results);
    cursor = data.has_more ? (data.next_cursor ?? undefined) : undefined;
  } while (cursor);

  // 子ブロックの取得はレート制限（平均3req/s）を考えて直列で行う
  const blocks: NotionBlock[] = [];
  for (const raw of rawBlocks) {
    const block = rawBlockToNotionBlock(raw);
    if (raw.has_children && BLOCK_TYPES_WITH_CHILDREN.has(block.type) && depth < MAX_BLOCK_DEPTH) {
      block.children = await fetchBlockChildren(raw.id, depth + 1);
    }
    blocks.push(block);
  }
  return blocks;
}

export const getPostBlocks = cache((pageId: string): Promise<NotionBlock[]> => fetchBlockChildren(pageId, 0));

export async function getPostWithContent(id: string): Promise<PostWithContent | null> {
  const post = await getPostById(id);
  if (!post) return null;
  const blocks = await getPostBlocks(post.id);
  return { ...post, blocks };
}

export async function getAllPublishedSlugs(): Promise<string[]> {
  const posts = await getAllPublishedPosts();
  return posts.map((p) => p.slug);
}

// slugで1件取得。締切経過後も記事ページが404にならないよう、締切では絞らない。
export const getPostBySlug = cache(async (slug: string): Promise<Post | null> => {
  const res = await fetch(
    `https://api.notion.com/v1/databases/${DATABASE_ID}/query`,
    {
      method: "POST",
      headers: notionHeaders,
      body: JSON.stringify({
        page_size: 1,
        filter: {
          and: [
            { property: "公開", checkbox: { equals: true } },
            { property: "slug", rich_text: { equals: slug } },
          ],
        },
      }),
      next: { revalidate: REVALIDATE },
    }
  );

  if (!res.ok) throw new Error(`Notion API error: ${res.status}`);
  const data = await res.json() as NotionQueryResult;
  if (data.results[0]) return pageToPost(data.results[0]);

  // slug未設定の記事はページIDをslugとして配信しているため、ID形式ならフォールバック
  if (/^[0-9a-f]{32}$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(slug)) {
    const post = await getPostById(slug);
    return post?.isPublished ? post : null;
  }
  return null;
});

export async function getPostWithContentBySlug(slug: string): Promise<PostWithContent | null> {
  const post = await getPostBySlug(slug);
  if (!post) return null;
  const blocks = await getPostBlocks(post.id);
  return { ...post, blocks };
}
