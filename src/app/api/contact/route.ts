import { after, NextRequest, NextResponse } from "next/server";
import { BASE_URL } from "@/constants/site";
import {
  contactKindLabel,
  PRIVACY_POLICY_VERSION,
  TURNSTILE_TOKEN_MAX_LENGTH,
  validateContactInput,
  type ContactErrors,
} from "@/lib/contact";
import { getClientIp, hashClientIp } from "@/lib/contact-server";
import { pushLineText } from "@/lib/line";
import { getSupabase } from "@/lib/supabase";
import { verifyTurnstile } from "@/lib/turnstile";

// 必要な環境変数:
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ... contacts への保存
//   TURNSTILE_SECRET_KEY                      ... Turnstile の検証
//   CONTACT_IP_HASH_SECRET                    ... レート制限用の IP ハッシュ
//   LINE_CHANNEL_ACCESS_TOKEN / LINE_ADMIN_USER_ID ... 運営者への通知（未設定なら通知しない）
//
// Supabase・LINE のエラー詳細はレスポンスに含めない。

const DEV_ORIGIN = "http://localhost:3000";

function allowedOrigins(): Set<string> {
  const origins = new Set([new URL(BASE_URL).origin]);
  if (process.env.NODE_ENV !== "production") origins.add(DEV_ORIGIN);
  return origins;
}

function fail(status: number, errors?: ContactErrors) {
  return NextResponse.json(errors ? { ok: false, errors } : { ok: false }, { status });
}

export async function POST(request: NextRequest) {
  // 1. Origin
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins().has(origin)) return fail(403);

  // 2. JSON
  let payload: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400);
    payload = body as Record<string, unknown>;
  } catch {
    return fail(400);
  }

  // 3. honeypot: bot には成功に見せ、保存も通知もしない
  if (payload.website !== undefined && payload.website !== "") {
    return NextResponse.json({ ok: true });
  }

  // 4. バリデーション
  const result = validateContactInput(payload);
  const turnstileToken = typeof payload.turnstileToken === "string" ? payload.turnstileToken : "";
  if (!result.ok) return fail(400, result.errors);
  if (!turnstileToken || turnstileToken.length > TURNSTILE_TOKEN_MAX_LENGTH) return fail(400);
  const input = result.value;

  const supabase = getSupabase();
  if (!supabase) {
    console.error("[contact] Supabase client unavailable (env missing)");
    return fail(500);
  }

  // 5. レート制限（siteverify の呼び出し回数を抑えるため Turnstile より先に置く）
  const clientIp = getClientIp(request.headers);
  try {
    const { data: allowed, error } = await supabase.rpc("contact_rate_check", {
      p_ip_hash: hashClientIp(clientIp),
    });
    if (error) {
      console.error("[contact] contact_rate_check failed", { code: error.code, message: error.message });
      return fail(500);
    }
    if (allowed !== true) return fail(429);
  } catch (error) {
    console.error("[contact] rate check threw", { message: error instanceof Error ? error.message : String(error) });
    return fail(500);
  }

  // 6. Turnstile
  try {
    if (!(await verifyTurnstile(turnstileToken, clientIp))) return fail(403);
  } catch (error) {
    console.error("[contact] turnstile verification threw", {
      message: error instanceof Error ? error.message : String(error),
    });
    return fail(500);
  }

  // 7. 保存
  const { data: inserted, error: insertError } = await supabase
    .from("contacts")
    .insert({
      kind: input.kind,
      name: input.name,
      email: input.email,
      organization: input.organization,
      activity_url: input.activityUrl,
      message: input.message,
      privacy_agreed_at: new Date().toISOString(),
      privacy_policy_version: PRIVACY_POLICY_VERSION,
    })
    .select("id")
    .single();
  if (insertError || !inserted) {
    console.error("[contact] insert failed", { code: insertError?.code, message: insertError?.message });
    return fail(500);
  }
  const contactId = String(inserted.id);

  // 8. LINE 通知（種類と名前だけ）。失敗してもレスポンスは変えない
  const adminUserId = process.env.LINE_ADMIN_USER_ID;
  if (adminUserId) {
    after(async () => {
      const text = [
        "📩 BEE log お問い合わせ",
        `種類：${contactKindLabel(input.kind)}`,
        `お名前：${input.name}`,
        "内容はSupabaseのcontactsテーブルで確認",
      ].join("\n");
      try {
        await pushLineText(adminUserId, text);
        const { error } = await supabase
          .from("contacts")
          .update({ notified_at: new Date().toISOString() })
          .eq("id", contactId);
        if (error) console.error("[contact] notified_at update failed", { code: error.code, message: error.message });
      } catch (error) {
        console.error("[contact] LINE push failed", { message: error instanceof Error ? error.message : String(error) });
      }
    });
  }

  // 9. 成功
  return NextResponse.json({ ok: true });
}
