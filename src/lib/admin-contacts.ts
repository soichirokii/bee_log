import "server-only";

import {
  UNHANDLED_CONTACT_STATUSES,
  isContactKind,
  isContactStatus,
  type ContactKind,
  type ContactStatus,
} from "@/lib/contact";
import { getSupabase } from "@/lib/supabase";

// /admin のお問い合わせタブ用。contacts は service_role でしか読み書きできないので、必ずサーバーで呼ぶ。

export type AdminContact = {
  id: string;
  createdAt: string;
  kind: ContactKind;
  name: string;
  email: string;
  organization: string | null;
  activityUrl: string | null;
  message: string;
  status: ContactStatus;
  resolvedAt: string | null;
  notifiedAt: string | null;
};

export type ContactFilter = {
  kind: ContactKind | null;
  unhandledOnly: boolean;
};

// 一度に出す件数。超えたら画面で「新しい順に◯件まで」と伝える
export const ADMIN_CONTACTS_LIMIT = 200;

const CONTACT_COLUMNS =
  "id, created_at, kind, name, email, organization, activity_url, message, status, resolved_at, notified_at";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isContactId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

const asString = (value: unknown) => (typeof value === "string" ? value : "");
const asNullableString = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

// DB の行を画面用の形にする。想定外の kind / status の行は出さない（制約があるので通常は起きない）
function toAdminContact(row: Record<string, unknown>): AdminContact | null {
  const { kind, status } = row;
  if (!isContactKind(kind) || !isContactStatus(status)) return null;
  return {
    id: asString(row.id),
    createdAt: asString(row.created_at),
    kind,
    name: asString(row.name),
    email: asString(row.email),
    organization: asNullableString(row.organization),
    activityUrl: asNullableString(row.activity_url),
    message: asString(row.message),
    status,
    resolvedAt: asNullableString(row.resolved_at),
    notifiedAt: asNullableString(row.notified_at),
  };
}

// 取得に失敗したときは null（0件と区別して画面にエラーを出す）
export async function getAdminContacts(filter: ContactFilter): Promise<AdminContact[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  let query = supabase
    .from("contacts")
    .select(CONTACT_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(ADMIN_CONTACTS_LIMIT);
  if (filter.kind) query = query.eq("kind", filter.kind);
  if (filter.unhandledOnly) query = query.in("status", [...UNHANDLED_CONTACT_STATUSES]);

  const { data, error } = await query;
  if (error || !data) {
    console.error("[admin] contacts select failed", { code: error?.code, message: error?.message });
    return null;
  }
  return (data as Record<string, unknown>[]).flatMap((row) => toAdminContact(row) ?? []);
}

// 未対応の件数（タブのバッジ）。読めなかったときは null
export async function getUnhandledContactCount(): Promise<number | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { count, error } = await supabase
    .from("contacts")
    .select("id", { count: "exact", head: true })
    .in("status", [...UNHANDLED_CONTACT_STATUSES]);
  if (error) {
    console.error("[admin] contacts count failed", { code: error.code, message: error.message });
    return null;
  }
  return count ?? 0;
}

// status を変える。resolved_at は DB のトリガーが入れる / 消す
export async function updateContactStatus(id: string, status: ContactStatus): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error, count } = await supabase.from("contacts").update({ status }, { count: "exact" }).eq("id", id);
  if (error) {
    console.error("[admin] contacts status update failed", { code: error.code, message: error.message });
    return false;
  }
  return count === 1;
}
