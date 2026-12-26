// お問い合わせフォームの定数・型・バリデーション。
// クライアント（ContactForm）とサーバー（/api/contact）の両方で読み込むので server-only にはしない。

// プライバシーポリシーの施行日。ポリシーを改定したら更新する（contacts.privacy_policy_version に保存される）。
// 同じ日に2回目の改定をしたときは ".2" のように連番を付ける（2026-09-28.2：Adobe Fonts の削除）。
export const PRIVACY_POLICY_VERSION = "2026-10-29";

export const CONTACT_KINDS = [
  { value: "listing", label: "掲載依頼", hint: "活動を載せてほしい" },
  { value: "correction", label: "情報の誤り報告", hint: "まちがいを見つけた" },
  { value: "partnership", label: "取材・提携", hint: "一緒に何かしたい" },
  { value: "other", label: "その他", hint: "質問や感想など" },
] as const;

export type ContactKind = (typeof CONTACT_KINDS)[number]["value"];

// contacts.status の値（docs/db/contact_schema.sql の check 制約と同じ）。
// done / spam にすると DB のトリガーが resolved_at を入れ、それ以外に戻すと null に戻す。
export const CONTACT_STATUS_LABELS = {
  new: "未対応",
  in_progress: "対応中",
  done: "対応済み",
  spam: "スパム",
} as const;

export type ContactStatus = keyof typeof CONTACT_STATUS_LABELS;

// /admin で「未対応」として数える status
export const UNHANDLED_CONTACT_STATUSES = ["new", "in_progress"] as const satisfies readonly ContactStatus[];

export function isContactStatus(value: unknown): value is ContactStatus {
  return typeof value === "string" && Object.hasOwn(CONTACT_STATUS_LABELS, value);
}

export function isUnhandledContactStatus(status: ContactStatus): boolean {
  return (UNHANDLED_CONTACT_STATUSES as readonly ContactStatus[]).includes(status);
}

// Turnstile のトークンの上限（Cloudflare の仕様）
export const TURNSTILE_TOKEN_MAX_LENGTH = 2048;

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  organization: 200,
  activityUrl: 2048,
  message: 5000,
} as const;

export type ContactField = "kind" | "name" | "email" | "organization" | "activityUrl" | "message" | "privacyAgreed";

export type ContactErrors = Partial<Record<ContactField, string>>;

// バリデーション済みの値（DB に入れる形）
export type ContactInput = {
  kind: ContactKind;
  name: string;
  email: string;
  organization: string | null;
  activityUrl: string | null;
  message: string;
};

export type ContactValidationResult = { ok: true; value: ContactInput } | { ok: false; errors: ContactErrors };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function contactKindLabel(kind: ContactKind): string {
  return CONTACT_KINDS.find((item) => item.value === kind)?.label ?? kind;
}

export function isContactKind(value: unknown): value is ContactKind {
  return CONTACT_KINDS.some((item) => item.value === value);
}

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// 入力をバリデーションし、DB に入れる形に整える。
// 掲載依頼以外で送られてきた activityUrl は捨てて null にする。
export function validateContactInput(raw: Record<string, unknown>): ContactValidationResult {
  const errors: ContactErrors = {};

  const kind = raw.kind;
  if (!isContactKind(kind)) errors.kind = "お問い合わせの種類を選んでください";

  // 名前は LINE 通知に載るので、改行やタブで偽の行を作れないよう空白1つにまとめる（全角スペースは残す）
  const name = trimmed(raw.name).replace(/[\r\n\t\v\f\u0085\u2028\u2029]+/g, " ");
  if (!name) errors.name = "お名前を入力してください";
  else if (name.length > CONTACT_LIMITS.name) errors.name = `${CONTACT_LIMITS.name}字以内で入力してください`;

  const email = trimmed(raw.email);
  if (!email) errors.email = "メールアドレスを入力してください";
  else if (email.length > CONTACT_LIMITS.email || !EMAIL_PATTERN.test(email)) errors.email = "メールアドレスの形を確かめてください（例：name@example.com）";

  const organization = trimmed(raw.organization);
  if (organization.length > CONTACT_LIMITS.organization) {
    errors.organization = `${CONTACT_LIMITS.organization}字以内で入力してください`;
  }

  let activityUrl: string | null = null;
  if (kind === "listing") {
    activityUrl = trimmed(raw.activityUrl);
    if (!activityUrl) errors.activityUrl = "活動のURLを入力してください";
    else if (activityUrl.length > CONTACT_LIMITS.activityUrl || !isHttpUrl(activityUrl)) {
      errors.activityUrl = "http:// か https:// で始まるURLを入力してください";
    }
  }

  const message = trimmed(raw.message);
  if (!message) errors.message = "本文を入力してください";
  else if (message.length > CONTACT_LIMITS.message) errors.message = `${CONTACT_LIMITS.message}字以内で入力してください`;

  if (raw.privacyAgreed !== true) errors.privacyAgreed = "プライバシーポリシーを読んで、チェックを入れてください";

  if (Object.keys(errors).length > 0 || !isContactKind(kind)) return { ok: false, errors };

  return {
    ok: true,
    value: {
      kind,
      name,
      email,
      organization: organization || null,
      activityUrl,
      message,
    },
  };
}
