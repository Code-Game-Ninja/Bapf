import { initializeApp, getApps, cert, deleteApp, App } from "firebase-admin/app";
import { getAuth, Auth } from "firebase-admin/auth";
import { getFirestore, Firestore } from "firebase-admin/firestore";

/**
 * Use globalThis to persist the admin app across Next.js HMR reloads.
 * Module-level variables are reset when the module is re-evaluated during
 * hot-module replacement, but globalThis survives — preventing stale/duplicate
 * admin app instances that cause gRPC UNAUTHENTICATED errors.
 */
const globalForFirebase = globalThis as unknown as {
  _firebaseAdminApp?: App;
  _firebaseAdminAppProjectId?: string;
};

function getAdminApp(): App {
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;

  if (!projectId || !clientEmail || !privateKey || privateKey === "your_private_key_here") {
    throw new Error(
      "Firebase Admin SDK is not configured. Set FIREBASE_ADMIN_* environment variables in .env.local"
    );
  }

  // Return cached app if it was initialized with the same project
  if (
    globalForFirebase._firebaseAdminApp &&
    globalForFirebase._firebaseAdminAppProjectId === projectId
  ) {
    return globalForFirebase._firebaseAdminApp;
  }

  // In dev, prior HMR cycles may have left orphaned apps in the registry
  // with stale credentials. Delete them before creating a fresh instance.
  for (const app of getApps()) {
    try {
      deleteApp(app);
    } catch {
      // ignore — app may already be deleted
    }
  }

  const app = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    }),
  });

  globalForFirebase._firebaseAdminApp = app;
  globalForFirebase._firebaseAdminAppProjectId = projectId;
  return app;
}

// Lazy getters — only initialize when actually called
export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

/**
 * Force re-initialization of the admin SDK.
 * Call this if the admin SDK encounters credential errors (e.g. UNAUTHENTICATED).
 */
export function resetAdminApp(): void {
  delete globalForFirebase._firebaseAdminApp;
  delete globalForFirebase._firebaseAdminAppProjectId;
}

