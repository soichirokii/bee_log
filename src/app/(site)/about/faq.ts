import { BASE_URL } from "@/constants/site";
import { CONTACT_CORRECTION_PATH, CONTACT_LISTING_PATH, EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH } from "@/lib/site-links";

// About の FAQ。画面表示と FAQPage の JSON-LD はどちらもこの配列から作る。
// 答えは「文字」と「リンク」を並べた配列で持ち、JSON-LD にはつなげた文字列を入れるので、
// 画面の文章と JSON-LD の文章は常に一致する。

export type FaqAnswerPart = string | { text: string; href: string };

export type FaqItem = {
  question: string;
  answer: FaqAnswerPart[];
};

export const ABOUT_FAQ: FaqItem[] = [
  {
    question: "BEE logってどんなサイト？",
    answer: [
      "BEE logは、10代のための探究・課外活動メディアです。学校の外で挑戦できる機会の中から、いま応募できるものを集めて紹介しています。",
    ],
  },
  {
    question: "ほかの課外活動サイトと何が違うの？",
    answer: [
      "BEE logは、現役の高校生が運営しています。載せているのは、私たちが高校生の目線で見て「これ、いいな」と思った活動だけです。たくさん集めることより、同じ10代が本当に参加したくなるかどうかを大切にしています。くわしくは",
      { text: EDITORIAL_POLICY_LABEL, href: EDITORIAL_POLICY_PATH },
      "をご覧ください。",
    ],
  },
  {
    question: "誰が運営しているの？",
    answer: [
      "地方に住む高校生がつくっています。自分たちも情報を探すのに苦労したので、同じ思いをしている10代に届けたくて始めました。",
    ],
  },
  {
    question: "使うのにお金や登録は必要？",
    answer: ["BEE logは無料で、会員登録をしなくてもすべての活動情報を見られます。"],
  },
  {
    question: "自分に合う活動はどう探せばいい？",
    answer: [
      "BEE logの探すページで、カテゴリや対象学年、活動期間、形式などから絞り込めます。締切が近い活動にはマークが付きます。",
    ],
  },
  {
    question: "載っている活動に申し込みたいときは？",
    answer: [
      "各活動ページの応募ボタンから、主催者の公式ページに進んで申し込んでください。BEE logは活動の主催者ではないため、応募方法や内容についての質問は主催者に直接お問い合わせください。最新の情報も公式ページで確認してください。",
    ],
  },
  {
    question: "自分たちの活動をBEE logに載せてほしい",
    answer: [
      "BEE logでは、活動の掲載依頼を受け付けています。",
      { text: "お問い合わせフォーム", href: CONTACT_LISTING_PATH },
      "からご連絡ください。掲載の条件は、内容を確認したうえでご相談させていただきます。",
    ],
  },
  {
    question: "情報がまちがっていたら？",
    answer: [
      { text: "お問い合わせフォーム", href: CONTACT_CORRECTION_PATH },
      "から教えてください。BEE logで確認して修正します。",
    ],
  },
  {
    question: "閲覧データはどう扱われている？",
    answer: [
      "BEE logでは、サイト改善のためにどの活動が見られたかを記録していますが、名前やIPアドレスなど個人を特定できる情報は保存していません。くわしくは",
      { text: "プライバシーポリシー", href: "/privacy" },
      "をご覧ください。",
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
    name: question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faqAnswerText(answer),
    },
  })),
};
