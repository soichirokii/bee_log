import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthorizedAdmin } from "@/lib/admin-auth";
import { isAllowedOrigin } from "@/lib/origin";
import { REVALIDATED_PARAM } from "../admin-params";

// /admin の「サイトを今すぐ更新」。Notion を直したあと、30分待たずにサイトへ反映させる。
// 記事ページ・トップ・サイトマップ・llms.txt など公開記事を使うページと、Notion のデータのキャッシュをまとめて作り直す
// （毎晩の api/unpublish-expired と同じ呼び出し）。普通のフォーム POST → 303 で /admin に戻す。
export async function POST(request: NextRequest) {
  // middleware の Basic 認証に加えてここでも確かめる。別サイトから送らせる CSRF は Origin で弾く
  if (!(await isAuthorizedAdmin(request.headers.get("authorization")))) {
    return new NextResponse("Authentication required", { status: 401 });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin && !isAllowedOrigin(origin)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  revalidatePath("/", "layout");
  return NextResponse.redirect(new URL(`/admin?${REVALIDATED_PARAM}=1`, request.nextUrl.origin), 303);
}
