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
import { compareByDeadline, getDeadlineStatus } from "@/lib/deadline";
import { getSupabase } from "@/lib/supabase";
import { normalizeFormat } from "@/constants/categories";
import { NotionApiError, notionRead, notionWrite } from "@/lib/notion-fetch";

const DATABASE_ID = process.env.NOTION_DATABASE_ID!;

// Notion のデータを取り直す間隔（30分）。ページ側の revalidate もこの値にそろえる。
// fetch や unstable_cache の revalidate がページの revalidate より短いと、ページ全体がその短い間隔で作り直される
// （以前は60秒で、記事ページの revalidate = 1800 が効かず60秒ごとに作り直されていた）。
// 作り直した中身が前と違うと Vercel の ISR Writes（無料枠 月20万）を使うので、短くしすぎない。
// Notion の画像URL（約1時間で期限切れ）は画面に直接出さず、/api/notion-image か Cloudinary を通すので、30分でも切れない。
// Notion を直してすぐ反映したいときは、/admin の「サイトを今すぐ更新」で作り直す。
export const REVALIDATE = 1800;

// 記事を公開した日。公開にチェックした夜に api/unpublish-expired が入れる
const PUBLISHED_DATE_PROPERTY = "公開日";

// 記事の最後に付けていた決まり文句。どの記事も同じ一文で終わると、ページごとの違いが薄くなる（検索・AI検索にも不利）ので、
// 表示・説明文・llms.txt からは外す。Notion の本文はそのまま残っていてもよい
const CLOSING_BOILERPLATE = /\s*気になった(?:人|方)は、?応募ボタンから公式サイトを(?:チェック|確認)してみてください[！!。]?\s*$/;

export function stripClosingBoilerplate(text: string): string {
  return text.replace(CLOSING_BOILERPLATE, "").trimEnd();
}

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
    summary: stripClosingBoilerplate(joinPlainText(props["概要"]?.rich_text)),
    comment: joinPlainText(props["ひとこと"]?.rich_text),
    applyUrl: props["応募URL"]?.url ?? "",
    isFeatured: props["注目"]?.checkbox ?? false,
    isPublished: props["公開"]?.checkbox ?? false,
    isAnnual: props["毎年開催"]?.checkbox ?? false,
    nextPostId: props["次回の記事"]?.relation?.[0]?.id ?? null,
    recruitSeason: joinPlainText(props["例年の募集時期"]?.rich_text),
    imageUrl,
    createdAt: page.created_time,
    publishedAt: props[PUBLISHED_DATE_PROPERTY]?.date?.start ?? page.created_time,
    hasPublishedDate: Boolean(props[PUBLISHED_DATE_PROPERTY]?.date?.start),
    updatedAt: page.last_edited_time ?? page.created_time,
  };
}

const SUPPORTED_BLOCK_TYPES: NotionBlockType[] = [
  "paragraph","heading_1","heading_2","heading_3",
  "bulleted_list_item","numbered_list_item",
  "code","quote","divider","image",
  "callout","toggle","table","table_row","bookmark","embed",
];

// 子ブロックを描画に使うタイプ（table の子は table_row。見出しは「折りたたみ見出し」のときだけ子を持つ）
const BLOCK_TYPES_WITH_CHILDREN = new Set<NotionBlockType>([
  "callout", "toggle", "table",
  "paragraph", "bulleted_list_item", "numbered_list_item", "quote",
  "heading_1", "heading_2", "heading_3",
]);
// 入れ子の上限（無限再帰の保険）。toggle → toggle → table → table_row 程度は余裕を持って取れる。
export const MAX_BLOCK_DEPTH = 5;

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

// 一覧と記事の公開スナップショットを共有。締切判定はキャッシュ外で行い、従来の昇順を維持。
export const getPublishedPosts = cache(async (): Promise<Post[]> =>
  (await getAllPublishedPosts()).filter((post) => getDeadlineStatus(post.deadline).kind !== "closed")
    .sort(compareByDeadline)
);

// DB クエリを最後のページまでたどる（1回100件まで）。キャッシュの指定は呼び出し側から渡す
async function queryAllPosts(
  query: Record<string, unknown>,
  cacheInit: { next: { revalidate: number } } | { cache: "no-store" },
): Promise<Post[]> {
  const posts: Post[] = [];
  let cursor: string | null = null;
  do {
    const data: NotionQueryResult = await notionRead<NotionQueryResult>(`/v1/databases/${DATABASE_ID}/query`, {
      method: "POST",
      body: { ...query, ...(cursor ? { start_cursor: cursor } : {}) },
      ...cacheInit,
    });
    posts.push(...data.results.map(pageToPost));
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);
  return posts;
}

// 公開中の全記事（締切経過分も含む）。記事ページ・sitemap用。
// 毎年開催の記事は締切後も残るので、100件を超えてもすべて取る
// Post に項目を足したら、下のキーの番号を上げる（前のデプロイが保存した、項目のないデータを読まないため）
const readAllPublishedPosts = unstable_cache(
  (): Promise<Post[]> => queryAllPosts(
    {
      sorts: [{ property: "応募締切", direction: "descending" }],
      filter: { property: "公開", checkbox: { equals: true } },
    },
    // 保存キャッシュは外側（unstable_cache）だけ。二重TTLで古さが延びないようにする。
    { cache: "no-store" },
  ),
  ["notion-all-published-v2", DATABASE_ID],
  { revalidate: REVALIDATE },
);
export const getAllPublishedPosts = cache(readAllPublishedPosts);

// 締切後に api/unpublish-expired が非公開にした記事。記事ページを 404 にせず「募集終了」で残すために使う。
// 「公開日」が入っている＝一度は公開した記事だけを対象にする（公開したことのない下書きは出さない）。
// 一度公開した記事を本当に見せたくないときは、Notion で「公開日」も消す。
// 見つからない slug のときだけ問い合わせるので、ふだんの表示やビルドの通信は増えない
const readArchivedPosts = unstable_cache(
  (): Promise<Post[]> => queryAllPosts(
    {
      filter: {
        and: [
          { property: "公開", checkbox: { equals: false } },
          { property: PUBLISHED_DATE_PROPERTY, date: { is_not_empty: true } },
        ],
      },
    },
    { cache: "no-store" },
  ),
  ["notion-archived-v2", DATABASE_ID],
  { revalidate: REVALIDATE },
);

/** 記事ページを見せてよいか。公開中か、一度公開して（公開日あり）締切を過ぎたもの。
 *  記事ページと画像（api/notion-image）で同じ条件を使う */
export function isViewablePost(post: Pick<Post, "isPublished" | "hasPublishedDate" | "deadline">): boolean {
  return post.isPublished || (post.hasPublishedDate && getDeadlineStatus(post.deadline).kind === "closed");
}

// 締切後に非公開になった記事のうち、ページを「募集終了」で残しているもの。
// 締切前に手で公開を外した記事（直しているところなど）は含めない
export const getArchivedPosts = cache(async (): Promise<Post[]> =>
  (await readArchivedPosts())
    .filter(isViewablePost)
    .map((post) => ({ ...post, isArchived: true }))
);

async function findArchivedPostBySlug(slug: string): Promise<Post | null> {
  return (await getArchivedPosts()).find((post) => post.slug === slug) ?? null;
}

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
// 書き込みは二重に送らないよう再試行しない（失敗は呼び出し側が記録する）
export async function setPublishedDate(pageId: string, date: string): Promise<void> {
  await notionWrite<unknown>(`/v1/pages/${pageId}`, {
    method: "PATCH",
    body: { properties: { [PUBLISHED_DATE_PROPERTY]: { date: { start: date } } } },
    cache: "no-store",
  });
}

// 活動の「公開」チェックを外す（Notion 上で非公開に戻す）
export async function unpublishPost(pageId: string): Promise<void> {
  await notionWrite<unknown>(`/v1/pages/${pageId}`, {
    method: "PATCH",
    body: { properties: { "公開": { checkbox: false } } },
    cache: "no-store",
  });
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

// ページが無い（404）ときだけ null。429 などの一時的な失敗は null にせず例外にする
// （null にすると、次回の記事への転送が黙って消えたり、記事が 404 になったりするため）
export const getPostById = cache(async (id: string, signal?: AbortSignal): Promise<Post | null> => {
  try {
    return pageToPost(await notionRead<RawPage>(`/v1/pages/${id}`, { next: { revalidate: REVALIDATE }, signal }));
  } catch (error) {
    if (error instanceof NotionApiError && error.status === 404) return null;
    throw error;
  }
});

async function fetchBlockChildren(blockId: string, depth: number): Promise<NotionBlock[]> {
  const rawBlocks: RawBlock[] = [];
  let cursor: string | undefined;

  do {
    const path = `/v1/blocks/${blockId}/children?page_size=100${
      cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ""
    }`;
    const data: NotionBlockResult = await notionRead<NotionBlockResult>(path, { next: { revalidate: REVALIDATE } });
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

export async function getAllPublishedSlugs(): Promise<string[]> {
  const posts = await getAllPublishedPosts();
  return posts.map((p) => p.slug);
}

// slugで1件取得。締切経過後も記事ページが404にならないよう、締切では絞らない。
// 公開中に見つからなければ、締切後に非公開になった記事（isArchived）も探す。
// 記事ごとに slug で問い合わせると、ビルドで記事の数だけ通信が増える（429 の一因）。
// 公開中の全記事の一覧（sitemap・generateStaticParams と同じ問い合わせで、Next.js の Data Cache を共有する）から探す。
// slug 未設定の記事は一覧でもページIDが slug になっているので、そのまま見つかる
export const getPostBySlug = cache(async (slug: string): Promise<Post | null> => {
  const posts = await getAllPublishedPosts();
  const found = posts.find((post) => post.slug === slug);
  if (found) return found;

  // 締切後に非公開になった記事は「募集終了」のページとして残す（インスタのQRや外部リンクを行き止まりにしない）
  const archived = await findArchivedPostBySlug(slug);
  if (archived) return archived;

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
