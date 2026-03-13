/**
 * Legacy Firebase client compatibility shim.
 *
 * The application runtime has migrated to Supabase. This module intentionally
 * avoids importing the Firebase SDK so the root web app no longer depends on
 * `firebase` just to satisfy old path aliases in tests or stale imports.
 */

function removed(name: string): never {
  throw new Error(`Legacy Firebase client export \"${name}\" was accessed after the Supabase migration.`);
}

export const app = null;
export const auth = new Proxy({}, { get: () => removed("auth") }) as never;
export const db = new Proxy({}, { get: () => removed("db") }) as never;
export const storage = new Proxy({}, { get: () => removed("storage") }) as never;
