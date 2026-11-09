import "server-only";

import { BASE_URL } from "@/constants/site";

const DEV_ORIGIN = "http://localhost:3000";

// ブラウザからの POST を受け付けてよい Origin（本番ドメイン。開発中は localhost も）。
export function isAllowedOrigin(origin: string): boolean {
  if (origin === new URL(BASE_URL).origin) return true;
  return process.env.NODE_ENV !== "production" && origin === DEV_ORIGIN;
}
