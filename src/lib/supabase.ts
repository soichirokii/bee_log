import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let supabase: SupabaseClient | null | undefined;

export function getSupabase() {
  if (supabase !== undefined) return supabase;

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    supabase = null;
    return supabase;
  }

  supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabase;
}

// Identifies which Supabase config is loaded without exposing the URL or key.
export function describeSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let project = url ? "unparseable" : "missing";
  if (url) {
    try {
      project = new URL(url).hostname.split(".")[0] || "unparseable";
    } catch {
      // Keep "unparseable".
    }
  }

  let keyType = "missing";
  if (key) {
    if (key.startsWith("sb_secret_")) keyType = "sb_secret";
    else if (key.startsWith("eyJ")) keyType = "jwt";
    else keyType = "other";
  }

  return { project, keyType };
}
