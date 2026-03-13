/**
 * Legacy Firebase admin compatibility shim.
 *
 * Admin auth, database, and storage access now live in the Supabase server
 * helpers. This shim stays in place so stale imports fail with a clear error
 * instead of keeping `firebase-admin` as an unnecessary root dependency.
 */

function removed(name: string): never {
  throw new Error(`Legacy Firebase admin export \"${name}\" was accessed after the Supabase migration.`);
}

export const adminAuth = new Proxy({}, { get: () => removed("adminAuth") }) as never;
export const adminDb = new Proxy({}, { get: () => removed("adminDb") }) as never;
export const adminStorage = new Proxy({}, { get: () => removed("adminStorage") }) as never;
