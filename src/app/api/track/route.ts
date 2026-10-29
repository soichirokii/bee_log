import { NextRequest, NextResponse } from "next/server";
import { describeSupabaseConfig, getSupabase } from "@/lib/supabase";

const EVENT_TYPES = new Set([
  "page_view",
  "card_click",
  "filter_apply",
  "apply_click",
  "search",
  "session_start",
  "apply_view",
  "share_click",
]);
const MAX_METADATA_BYTES = 2 * 1024;
const MAX_SESSION_ID_LENGTH = 64;

// 既知のボット・クローラー・プレビュー取得・自動化ツール。User-Agent はこの判定にだけ使い、保存もログ出力もしない
const BOT_USER_AGENT =
  // "bot" は「Googlebot/2.1」「Slackbot-…」のように直後が / ; ) - の形か単語だけを見る（端末名の Cubot などを巻き込まない）
  /bot[/;)+-]|\bbot\b|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|quora link preview|pinterest|vkshare|w3c_validator|lighthouse|pagespeed|headlesschrome|phantomjs|puppeteer|playwright|selenium|python-requests|python-urllib|curl|wget|httpclient|go-http-client|okhttp|axios|node-fetch|undici|postman|google-inspectiontool|googleother|bingpreview|yahoo! slurp|duckduckgo|baiduspider|yandex|petalbot|bytespider|semrush|ahrefs|mj12|dotbot|gptbot|claudebot|anthropic-ai|ccbot|perplexity|amazonbot|applebot/i;

const isBot = (userAgent: string | null) => !userAgent || BOT_USER_AGENT.test(userAgent);

type TrackRequest = {
  session_id?: unknown;
  event_type?: unknown;
  activity_id?: unknown;
  slug?: unknown;
  tags?: unknown;
  metadata?: unknown;
};

export async function POST(request: NextRequest) {
  // 本番のデプロイだけ記録する。プレビュー・ローカル開発の閲覧は本番データに入れない
  if (process.env.VERCEL_ENV !== "production") return NextResponse.json({ ok: true });
  if (isBot(request.headers.get("user-agent"))) return NextResponse.json({ ok: true });

  let payload: TrackRequest;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const body = contentType.includes("application/json")
      ? await request.json()
      : JSON.parse(await request.text());
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: true });
    }
    payload = body as TrackRequest;
  } catch {
    return NextResponse.json({ ok: true });
  }

  if (typeof payload.event_type !== "string" || !EVENT_TYPES.has(payload.event_type)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (typeof payload.session_id !== "string" || !payload.session_id || payload.session_id.length > MAX_SESSION_ID_LENGTH) {
    return NextResponse.json({ ok: true });
  }
  if (payload.metadata !== undefined && Buffer.byteLength(JSON.stringify(payload.metadata), "utf8") > MAX_METADATA_BYTES) {
    return NextResponse.json({ ok: true });
  }

  const activityId = typeof payload.activity_id === "string" ? payload.activity_id : null;
  const slug = typeof payload.slug === "string" ? payload.slug : null;
  const tags = Array.isArray(payload.tags) && payload.tags.every((tag) => typeof tag === "string") ? payload.tags : null;
  const metadata = payload.metadata && typeof payload.metadata === "object" && !Array.isArray(payload.metadata)
    ? payload.metadata
    : null;
  const supabase = getSupabase();
  if (!supabase) {
    console.error("[track] Supabase client unavailable (env missing)", describeSupabaseConfig());
    return NextResponse.json({ ok: true });
  }

  // Fire-and-forget tracking intentionally does not expose storage errors to the client,
  // but they are logged so failures show up in Vercel logs.
  try {
    // rpc() resolves with { error } instead of throwing on API errors.
    const { error } = await supabase.rpc("record_event", {
      p_session_id: payload.session_id,
      p_event_type: payload.event_type,
      p_activity_id: activityId,
      p_slug: slug,
      p_tags: tags,
      p_metadata: metadata,
    });
    if (error) {
      console.error("[track] record_event failed", {
        ...describeSupabaseConfig(),
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
    }
  } catch (error) {
    console.error("[track] record_event threw", {
      ...describeSupabaseConfig(),
      message: error instanceof Error ? error.message : String(error),
    });
  }

  return NextResponse.json({ ok: true });
}
