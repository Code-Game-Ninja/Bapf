import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ??
  (() => { throw new Error("NEXT_PUBLIC_SUPABASE_URL is required"); })();
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ??
  (() => { throw new Error("SUPABASE_SERVICE_ROLE_KEY is required"); })();

/**
 * Server-side Supabase client using the service_role key.
 * Bypasses RLS — use only in API routes and server actions.
 * Use only in API routes and server actions.
 */
export function createServiceClient() {
  return createSupabaseClient<Database>(
    supabaseUrl,
    supabaseServiceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

// Singleton for server-side usage
let _serviceClient: ReturnType<typeof createServiceClient> | null = null;

export function getServiceClient() {
  if (!_serviceClient) {
    _serviceClient = createServiceClient();
  }
  return _serviceClient;
}

export const supabaseAdmin = getServiceClient();

export const createAdminClient = createServiceClient;
