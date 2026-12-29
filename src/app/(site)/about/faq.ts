import { BASE_URL } from "@/constants/site";
import { CONTACT_CORRECTION_PATH, CONTACT_LISTING_PATH, EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH } from "@/lib/site-links";

// About の FAQ。画面表示と FAQPage の JSON-LD はどちらもこの配列から作る。
// 答えは「文字」と「リンク」を並べた配列で持ち、JSON-LD にはつなげた文字列を入れるので、
// 画面の文章と JSON-LD の文章は常に一致する。

// 質問と答えの「|」は、折り返してよい位置（文節の切れ目）。画面では <wbr> にし、JSON-LD では取り除く。
// 句読点のあとは「|」がなくても折り返す。文節で折り返す CSS（auto-phrase）が Safari などにないので、ここで決める。
// 文章を直すときは「|」も入れる（スマホの幅で切れないよう、句読点か「|」までを12文字くらいまでにする）
const PHRASE_BREAK = "|";

export const splitPhrases = (text: string): string[] => text.split(PHRASE_BREAK);
const withoutPhraseBreaks = (text: string): string => text.replaceAll(PHRASE_BREAK, "");

export type FaqAnswerPart = string | { text: string; href: string };

export type FaqItem = {
  question: string;
  answer: FaqAnswerPart[];
};

export const ABOUT_FAQ: FaqItem[] = [
  {
    question: "BEE logってどんなサイト？",
    answer: [
      "BEE logは、10代のための|探究・課外活動メディアです。学校の外で|挑戦できる|機会の中から、いま応募できる|ものを|集めて|紹介しています。",
    ],
  },
  {
    question: "ほかの課外活動サイトと|何が違うの？",
    answer: [
      "BEE logは、現役の高校生が|運営しています。載せているのは、私たちが|高校生の目線で|見て|「これ、いいな」と|思った活動だけです。たくさん|集めることより、同じ10代が|本当に|参加したくなるか|どうかを|大切に|しています。くわしくは|",
      { text: EDITORIAL_POLICY_LABEL, href: EDITORIAL_POLICY_PATH },
      "を|ご覧ください。",
    ],
  },
  {
    question: "誰が運営しているの？",
    answer: [
      "地方に住む|高校生が|つくっています。自分たちも|情報を探すのに|苦労したので、同じ思いを|している|10代に|届けたくて|始めました。",
    ],
  },
  {
    question: "使うのにお金や登録は必要？",
    answer: ["BEE logは|無料で、会員登録を|しなくても|すべての|活動情報を|見られます。"],
  },
  {
    question: "自分に合う活動は|どう探せばいい？",
    answer: [
      "BEE logの|探すページで、カテゴリや|対象学年、活動期間、形式などから|絞り込めます。締切が近い|活動には|マークが|付きます。",
    ],
  },
  {
    question: "載っている活動に|申し込みたいときは？",
    answer: [
      "各活動ページの|応募ボタンから、主催者の|公式ページに|進んで|申し込んで|ください。BEE logは|活動の|主催者ではないため、応募方法や|内容についての|質問は|主催者に|直接|お問い合わせください。最新の情報も|公式ページで|確認してください。",
    ],
  },
  {
    question: "自分たちの活動を|BEE logに載せてほしい",
    answer: [
      "BEE logでは、活動の|掲載依頼を|受け付けています。|",
      { text: "お問い合わせフォーム", href: CONTACT_LISTING_PATH },
      "から|ご連絡ください。掲載の条件は、内容を|確認したうえで|ご相談させていただきます。",
    ],
  },
  {
    question: "情報がまちがっていたら？",
    answer: [
      { text: "お問い合わせフォーム", href: CONTACT_CORRECTION_PATH },
      "から|教えてください。BEE logで|確認して|修正します。",
    ],
  },
  {
    question: "閲覧データは|どう扱われている？",
    answer: [
      "BEE logでは、サイト改善の|ために|どの活動が|見られたかを|記録していますが、名前や|IPアドレスなど|個人を|特定できる|情報は|保存していません。くわしくは|",
      { text: "プライバシーポリシー", href: "/privacy" },
      "を|ご覧ください。",
    ],
  },
];

export function faqAnswerText(answer: FaqAnswerPart[]): string {
  return answer.map((part) => (typeof part === "string" ? part : part.text)).join("");
}

export const faqPageJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  url: `${BASE_URL}/about`,
  mainEntity: ABOUT_FAQ.map(({ question, answer }) => ({
    "@type": "Question",
    name: withoutPhraseBreaks(question),
    acceptedAnswer: {
      "@type": "Answer",
      text: withoutPhraseBreaks(faqAnswerText(answer)),
    },
  })),
};
