import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdmin } from "@/lib/admin-auth";
import { isContactId, updateContactStatus } from "@/lib/admin-contacts";
import { isAllowedOrigin } from "@/lib/origin";
import {
  CONTACT_OPENED_PARAM,
  CONTACT_RESULT_PARAM,
  contactAnchorId,
  contactTabHref,
  parseContactFilter,
  type AdminSearchParams,
  type ContactResult,
} from "../../admin-params";

// /admin のお問い合わせ一覧から送られる「未対応 ⇄ 対応済み」の切り替え。
// 普通のフォーム POST → 303 で元の絞り込みに戻す。JS なしでも動き、画面はページ全体の読み込みで最新になる。
// （Server Action + クライアントでの再描画は、本番ビルドで「更新中…」のまま止まることがあったので使わない）

const SETTABLE_STATUSES = ["new", "done"] as const;
type SettableStatus = (typeof SETTABLE_STATUSES)[number];
const isSettableStatus = (value: unknown): value is SettableStatus =>
  typeof value === "string" && (SETTABLE_STATUSES as readonly string[]).includes(value);

const formString = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
};

export async function POST(request: NextRequest) {
  // middleware の Basic 認証に加えてここでも確かめる。別サイトから送らせる CSRF は Origin で弾く
  if (!(await isAuthorizedAdmin(request.headers.get("authorization")))) {
    return new NextResponse("Authentication required", { status: 401 });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin && !isAllowedOrigin(origin)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new NextResponse("Bad Request", { status: 400 });
  }

  // 戻り先は送られてきた URL をそのまま使わず、知っている絞り込みだけから組み直す（オープンリダイレクトにしない）
  const filterParams: AdminSearchParams = {
    kind: formString(formData, "kind"),
    unhandled: formString(formData, "unhandled"),
  };
  const filter = parseContactFilter(filterParams);

  const id = formString(formData, "id");
  const status = formString(formData, "status");
  let result: ContactResult = "error";
  if (isContactId(id) && isSettableStatus(status) && (await updateContactStatus(id, status))) {
    result = status;
  }

  const extra: Record<string, string> = { [CONTACT_RESULT_PARAM]: result };
  if (isContactId(id)) extra[CONTACT_OPENED_PARAM] = id;
  const location = `${contactTabHref(filter, extra)}${isContactId(id) ? `#${contactAnchorId(id)}` : ""}`;
  return NextResponse.redirect(new URL(location, request.nextUrl.origin), 303);
}
