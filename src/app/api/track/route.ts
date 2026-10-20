import { NextRequest, NextResponse } from "next/server";
import { isAllowedOrigin } from "@/lib/origin";
import { describeSupabaseConfig, getSupabase } from "@/lib/supabase";

const EVENT_TYPES = new Set(["page_view", "card_click", "filter_apply", "apply_click"]);
const MAX_METADATA_BYTES = 2 * 1024;
const MAX_ID_LENGTH = 100;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;

// 他サイトやプレビュー環境からの送信は捨てる。Origin を付けない送信もあるので、無いときは通す。
function isForeignOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && !isAllowedOrigin(origin);
}

function shortString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ID_LENGTH ? value : null;
}

function parseTags(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_TAGS) return null;
  const valid = value.every((tag) => typeof tag === "string" && tag.length > 0 && tag.length <= MAX_TAG_LENGTH);
  return valid ? (value as string[]) : null;
}

type TrackRequest = {
  session_id?: unknown;
  event_type?: unknown;
  activity_id?: unknown;
  slug?: unknown;
  tags?: unknown;
  metadata?: unknown;
};

export async function POST(request: NextRequest) {
  if (isForeignOrigin(request)) return NextResponse.json({ ok: true });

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
  const sessionId = shortString(payload.session_id);
  if (!sessionId) {
    return NextResponse.json({ ok: true });
  }
  if (payload.metadata !== undefined && Buffer.byteLength(JSON.stringify(payload.metadata), "utf8") > MAX_METADATA_BYTES) {
    return NextResponse.json({ ok: true });
  }

  const activityId = shortString(payload.activity_id);
  const slug = shortString(payload.slug);
  const tags = parseTags(payload.tags);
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
      p_session_id: sessionId,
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
