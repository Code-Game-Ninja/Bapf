/**
 * scripts/clear.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Clears ALL data from the Firebase project:
 *   - Deletes every Firebase Auth user
 *   - Deletes every document in every Firestore collection
 *
 * Usage:
 *   npx tsx scripts/clear.ts
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as dotenv from "dotenv";
import * as path from "path";
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

import { initializeApp, getApps, cert, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function initAdmin() {
  if (getApps().length > 0) return getApps()[0];
  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    } as ServiceAccount),
  });
}

const app = initAdmin();
const auth = getAuth(app);
const db = getFirestore(app);

// ── ALL collections to wipe ───────────────────────────────────────────────────
const COLLECTIONS = [
  "users",
  "customers",
  "policies",
  "policy_verification_log",
  "renewals",
  "premiums",
  "commissions",
  "commission_rules",
  "attendance",
  "early_checkout_requests",
  "holidays",
  "notifications",
  "audit_logs",
  "documents",
  "system_config",
  "campaigns",
  "reports",
];

// ── Delete all Auth users (paginated) ────────────────────────────────────────
async function clearAuthUsers() {
  console.log("\n🔐 Deleting Firebase Auth users...");
  let total = 0;
  let nextPageToken: string | undefined;

  do {
    const result = await auth.listUsers(1000, nextPageToken);
    if (result.users.length === 0) break;

    const uids = result.users.map((u) => u.uid);
    await auth.deleteUsers(uids);
    total += uids.length;
    console.log(`  → Deleted ${uids.length} users (total: ${total})`);
    nextPageToken = result.pageToken;
  } while (nextPageToken);

  console.log(`  ✓ Auth users cleared (${total} total)`);
}

// ── Delete all docs in a collection (paginated in batches) ───────────────────
async function clearCollection(name: string) {
  let total = 0;

  while (true) {
    const snap = await db.collection(name).limit(400).get();
    if (snap.empty) break;

    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    total += snap.docs.length;
  }

  if (total > 0) console.log(`  ✓ ${name} — deleted ${total} docs`);
  else console.log(`  · ${name} — already empty`);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🗑️  Starting Firebase clear script...");
  console.log(`   Project: ${process.env.FIREBASE_ADMIN_PROJECT_ID}`);

  try {
    await clearAuthUsers();

    console.log("\n📦 Clearing Firestore collections...");
    for (const col of COLLECTIONS) {
      await clearCollection(col);
    }

    console.log("\n✅ Database fully cleared!\n");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ Clear failed:", err);
    process.exit(1);
  }
}

main();
