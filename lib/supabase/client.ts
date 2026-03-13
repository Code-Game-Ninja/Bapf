import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:54321" : (() => { throw new Error("NEXT_PUBLIC_SUPABASE_URL is required"); })());
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  (process.env.NODE_ENV === "development" ? "test-anon-key" : (() => { throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is required"); })());

export function createClient() {
  return createBrowserClient<Database>(
    supabaseUrl,
    supabaseAnonKey
  );
}

// Singleton for client-side usage (replaces firebase client.ts exports)
let _client: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient() {
  if (!_client) {
    _client = createClient();
  }
  return _client;
}

export const supabase = getSupabaseClient();
