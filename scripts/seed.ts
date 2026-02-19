/**
 * scripts/seed.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Seeds the Firebase project with initial data:
 *   - Admin user (Firebase Auth + Firestore profile + custom claims)
 *   - Manager user
 *   - Employee user
 *   - System config defaults
 *   - Sample commission rules
 *   - Sample holiday list
 *
 * Usage:
 *   npx ts-node --project tsconfig.json scripts/seed.ts
 *
 * Requires .env.local with FIREBASE_ADMIN_* variables.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as dotenv from "dotenv";
import * as path from "path";
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

import { initializeApp, getApps, cert, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";

// ── Initialize Admin SDK ──────────────────────────────────────────────────────

function initAdmin() {
  if (getApps().length > 0) return getApps()[0];
  const serviceAccount: ServiceAccount = {
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  };
  return initializeApp({ credential: cert(serviceAccount) });
}

const app = initAdmin();
const auth = getAuth(app);
const db = getFirestore(app);
const now = FieldValue.serverTimestamp();

// ── Helper: create Firebase Auth user + Firestore profile ────────────────────

async function createUser(opts: {
  email: string;
  password: string;
  name: string;
  role: "admin" | "manager" | "employee";
  phone?: string;
}) {
  const { email, password, name, role, phone } = opts;

  // Check if user already exists by email
  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;
    console.log(`  → ${role} user already exists: ${email} (${uid})`);
  } catch {
    // User doesn't exist – create
    const record = await auth.createUser({ email, password, displayName: name });
    uid = record.uid;
    console.log(`  ✓ Created ${role} user: ${email} (${uid})`);
  }

  // Set custom claims
  await auth.setCustomUserClaims(uid, { role });

  // Write Firestore profile
  await db.collection("users").doc(uid).set(
    {
      uid,
      name,
      email,
      role,
      status: "active",
      phone: phone ?? null,
      branch_id: null,
      bio: null,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );

  return uid;
}

// ── Seed functions ────────────────────────────────────────────────────────────

async function seedUsers() {
  console.log("\n👤 Seeding users...");

  await createUser({
    email: "admin@bpaf.com",
    password: "Admin@123456",
    name: "System Admin",
    role: "admin",
    phone: "+91-9000000001",
  });

  await createUser({
    email: "manager@bpaf.com",
    password: "Manager@123456",
    name: "Branch Manager",
    role: "manager",
    phone: "+91-9000000002",
  });

  await createUser({
    email: "employee@bpaf.com",
    password: "Employee@123456",
    name: "Test Employee",
    role: "employee",
    phone: "+91-9000000003",
  });
}

async function seedSystemConfig() {
  console.log("\n⚙️  Seeding system config...");

  const configs = [
    { key: "company_name",                value: "BP & AF Insurance Brokers" },
    { key: "company_email",               value: "info@bpaf.com" },
    { key: "company_phone",               value: "+91-9000000000" },
    { key: "branch_mode",                 value: "single" },
    { key: "late_threshold_time",         value: "10:15" },
    { key: "session_timeout_minutes",     value: 30 },
    { key: "max_file_size_mb",            value: 10 },
    { key: "renewal_reminder_days",       value: "30" },
    { key: "notification_email_enabled",  value: true },
    { key: "notification_in_app_enabled", value: true },
  ];

  const batch = db.batch();
  for (const cfg of configs) {
    const ref = db.collection("system_config").doc(cfg.key);
    batch.set(ref, { key: cfg.key, value: cfg.value, createdAt: now, updatedAt: now }, { merge: true });
  }
  await batch.commit();
  console.log(`  ✓ Wrote ${configs.length} config entries`);
}

async function seedCommissionRules() {
  console.log("\n💰 Seeding commission rules...");

  const rules = [
    { policy_type: "life",          commission_type: "percentage", value: 15, isActive: true },
    { policy_type: "health",        commission_type: "percentage", value: 12, isActive: true },
    { policy_type: "motor",         commission_type: "percentage", value: 10, isActive: true },
    { policy_type: "home",          commission_type: "percentage", value: 8,  isActive: true },
    { policy_type: "travel",        commission_type: "percentage", value: 10, isActive: true },
    { policy_type: "commercial",    commission_type: "percentage", value: 10, isActive: true },
    { policy_type: "personal_accident", commission_type: "percentage", value: 12, isActive: true },
  ];

  const batch = db.batch();
  for (const rule of rules) {
    const ref = db.collection("commission_rules").doc();
    batch.set(ref, { ...rule, createdAt: now, updatedAt: now });
  }
  await batch.commit();
  console.log(`  ✓ Created ${rules.length} commission rules`);
}

async function seedHolidays() {
  const year = new Date().getFullYear();
  console.log(`\n🗓️  Seeding holidays (${year})...`);
  const holidays = [
    { name: "Republic Day",         date: `${year}-01-26`, isRecurring: true },
    { name: "Holi",                 date: `${year}-03-14`, isRecurring: false },
    { name: "Good Friday",          date: `${year}-04-18`, isRecurring: false },
    { name: "Independence Day",     date: `${year}-08-15`, isRecurring: true },
    { name: "Gandhi Jayanti",       date: `${year}-10-02`, isRecurring: true },
    { name: "Diwali",               date: `${year}-10-20`, isRecurring: false },
    { name: "Christmas",            date: `${year}-12-25`, isRecurring: true },
  ];

  const batch = db.batch();
  for (const h of holidays) {
    const ref = db.collection("holidays").doc();
    batch.set(ref, { ...h, createdAt: now, updatedAt: now });
  }
  await batch.commit();
  console.log(`  ✓ Created ${holidays.length} holidays`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Starting Firebase seed script...");
  console.log(`   Project: ${process.env.FIREBASE_ADMIN_PROJECT_ID}`);

  try {
    await seedUsers();
    await seedSystemConfig();
    await seedCommissionRules();
    await seedHolidays();
    console.log("\n✅ Seed complete!\n");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ Seed failed:", err);
    process.exit(1);
  }
}

main();
