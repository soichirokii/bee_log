// 条件別のまとめ（/topics/junior-high など）の、条件・文言・URL をまとめる。
// 検索される言葉ごとに固定の URL を持たせるためのページ。カテゴリ1つだけの条件は /search?category= が
// 同じ役目を持っているので、ここには足さない（検索結果で取り合いになる）。
import type { Post } from "@/types/notion";
import { FORMAT_ONLINE } from "@/constants/categories";
import { TARGET_GRADES } from "@/lib/deadline-months";
import { isFree } from "@/lib/fee";

export type Topic = {
  slug: string;
  /** パンくず・リンクの名前 */
  label: string;
  /** h1。スマホで意味の切れ目で折り返せるよう分けておく */
  heading: string[];
  title: string;
  /** 検索結果の説明文。活動が入れ替わっても古くならないよう、件数や活動名は書かない */
  description: string;
  intro: string;
  /** 全件が当てはまるなど、このページでは意味がない絞り込みを出さない */
  hideGradeFilter?: boolean;
  matches: (post: Post) => boolean;
};

const hasTag = (...tags: string[]) => (post: Post) => post.tags.some((tag) => tags.includes(tag));

export const TOPICS: Topic[] = [
  {
    slug: "junior-high",
    label: "中学生が参加できる活動",
    heading: ["中学生が参加できる", "コンテスト・課外活動"],
    title: "中学生が参加できるコンテスト・課外活動まとめ",
    description: "中学生がいま応募できるコンテスト、講座、イベントを、締切が近い順にまとめています。形式や参加費もひと目でわかり、無料やオンラインのものに絞り込めます。",
    intro: "募集中の課外活動の中から、中学生も応募できるものだけを集めました。",
    hideGradeFilter: true,
    matches: (post) => post.targetGrade.includes("中学生"),
  },
  {
    slug: "tankyu",
    label: "探究を活かせる活動",
    heading: ["探究を活かせる", "コンテスト・発表会"],
    title: "探究のコンテスト・発表会まとめ｜中学生・高校生向け",
    description: "中学生・高校生が探究の成果を出せるコンテストや発表会、探究を深められるプログラムを、締切が近い順にまとめています。対象学年・形式・参加費もひと目でわかります。",
    intro: "学校の授業や自分で進めてきた探究を発表できるコンテストや、探究を深められるプログラムを集めました。",
    // 活動名に「探究」とあるのにタグが付いていない記事もあるので、名前も見る（例：中高生探究コンテスト）
    matches: (post) => hasTag("探究")(post) || post.title.includes("探究"),
  },
  {
    slug: "programming",
    label: "プログラミング・AIの活動",
    heading: ["プログラミング・AIの", "コンテスト・講座"],
    title: "プログラミング・AIのコンテストまとめ｜中学生・高校生向け",
    description: "中学生・高校生がいま応募できる、プログラミング、アプリ開発、AIのコンテストや講座を、締切が近い順にまとめています。対象学年・形式・参加費もひと目でわかります。",
    intro: "プログラミングの大会から、アプリやAIを使った作品・アイデアのコンテスト、講座までを集めました。",
    matches: hasTag("プログラミング", "アプリ開発", "AI"),
  },
];

export function topicPath(topic: Topic): string {
  return `/topics/${topic.slug}`;
}

export function findTopic(slug: string): Topic | undefined {
  return TOPICS.find((topic) => topic.slug === slug);
}

/** まとめに載せる活動。締切月のまとめと同じく、大学生だけが対象の活動は載せない */
export function postsInTopic(posts: Post[], topic: Topic): Post[] {
  return posts.filter((post) => post.targetGrade.some((grade) => TARGET_GRADES.includes(grade)) && topic.matches(post));
}

/** その活動が載るまとめ（更新を検索エンジンに知らせるときに使う） */
export function topicPathsOf(posts: Post[]): string[] {
  return TOPICS.filter((topic) => postsInTopic(posts, topic).length > 0).map(topicPath);
}

/** 記事ページからつなぐまとめ。その活動が当てはまり、ほかにも募集中の活動が載っているものだけ */
export function relatedTopics(openPosts: Post[], post: Post): Topic[] {
  return TOPICS.filter((topic) => postsInTopic([post], topic).length > 0 && postsInTopic(openPosts, topic).some((other) => other.id !== post.id));
}

/** 導入文に続ける、いまの件数。0件の条件は書かない */
export function topicCountText(posts: Post[]): string {
  if (posts.length === 0) return "いま募集中の活動はありません。新しい募集をお待ちください。";
  const free = posts.filter((post) => isFree(post.fee)).length;
  const online = posts.filter((post) => post.format === FORMAT_ONLINE).length;
  const details = [free > 0 ? `参加費が無料のものは${free}件` : "", online > 0 ? `オンラインで参加できるものは${online}件` : ""].filter(Boolean);
  return `いま応募できるのは${posts.length}件${details.length > 0 ? `で、${details.join("、")}` : ""}です。`;
}
