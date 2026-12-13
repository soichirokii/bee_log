import { ADMIN_CONTACT_PATH, ADMIN_TAB_PARAM, type AdminTab } from "@/lib/admin-constants";
import type { ContactFilter } from "@/lib/admin-contacts";
import { isContactKind } from "@/lib/contact";

export { ADMIN_TAB_PARAM };

export type AdminSearchParams = Record<string, string | string[] | undefined>;

// お問い合わせタブの絞り込み
export const CONTACT_KIND_PARAM = "kind";
export const CONTACT_UNHANDLED_PARAM = "unhandled";
// status を切り替えたあとの戻り先で使う。opened はその行を開いて表示し、result は結果の知らせ
export const CONTACT_OPENED_PARAM = "opened";
export const CONTACT_RESULT_PARAM = "result";
export const CONTACT_RESULTS = ["done", "new", "error"] as const;
export type ContactResult = (typeof CONTACT_RESULTS)[number];

// status を切り替えるフォームの送信先（route.ts）。/admin 配下なので middleware の Basic 認証がかかる
export const ADMIN_CONTACT_STATUS_PATH = "/admin/contacts/status";

// 「サイトを今すぐ更新」の送信先（route.ts）と、戻ったあとの結果の知らせ
export const ADMIN_REVALIDATE_PATH = "/admin/revalidate";
export const REVALIDATED_PARAM = "revalidated";

// アナリティクスの「くわしい数字」で開いているタブ
export const ADMIN_VIEW_PARAM = "view";
export const ADMIN_VIEWS = ["activities", "traffic", "search", "trend", "line"] as const;
export type AdminView = (typeof ADMIN_VIEWS)[number];

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseAdminTab(value: string | string[] | undefined): AdminTab {
  return first(value) === "contact" ? "contact" : "analytics";
}

export function parseAdminView(params: AdminSearchParams): AdminView {
  const view = first(params[ADMIN_VIEW_PARAM]);
  return ADMIN_VIEWS.find((known) => known === view) ?? ADMIN_VIEWS[0];
}

// 知らない値は無視して「絞り込みなし」に倒す
export function parseContactFilter(params: AdminSearchParams): ContactFilter {
  const kind = first(params[CONTACT_KIND_PARAM]);
  return {
    kind: isContactKind(kind) ? kind : null,
    unhandledOnly: first(params[CONTACT_UNHANDLED_PARAM]) === "1",
  };
}

export function parseContactResult(params: AdminSearchParams): { result: ContactResult | null; openedId: string | null } {
  const result = first(params[CONTACT_RESULT_PARAM]);
  const opened = first(params[CONTACT_OPENED_PARAM]);
  return {
    result: (CONTACT_RESULTS as readonly string[]).includes(result ?? "") ? (result as ContactResult) : null,
    openedId: opened ?? null,
  };
}

export function adminTabHref(tab: AdminTab): string {
  return tab === "contact" ? ADMIN_CONTACT_PATH : "/admin";
}

// 絞り込みを保ったお問い合わせタブの URL。extra に opened / result を足せる
export function contactTabHref(filter: ContactFilter, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams({ [ADMIN_TAB_PARAM]: "contact" });
  if (filter.kind) params.set(CONTACT_KIND_PARAM, filter.kind);
  if (filter.unhandledOnly) params.set(CONTACT_UNHANDLED_PARAM, "1");
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  return `/admin?${params.toString()}`;
}

// 一覧の各行の id（切り替え後にその行までスクロールさせる）
export const contactAnchorId = (id: string) => `contact-${id}`;

export function parseRevalidated(params: AdminSearchParams): boolean {
  return first(params[REVALIDATED_PARAM]) === "1";
}
