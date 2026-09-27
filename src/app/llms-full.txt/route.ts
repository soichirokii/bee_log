import { getPublishedPosts } from "@/lib/notion";
import { buildLlmsFullTxt, LLMS_TXT_HEADERS } from "@/lib/llms";

// ISR: トップページと同じ60秒で再生成
export const revalidate = 60;

export async function GET() {
  const posts = await getPublishedPosts();
  return new Response(buildLlmsFullTxt(posts), { headers: LLMS_TXT_HEADERS });
}
