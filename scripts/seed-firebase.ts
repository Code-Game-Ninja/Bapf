/**
 * Firebase Seed Script
 * Run: npx tsx scripts/seed-firebase.ts
 *
 * Populates dev Firestore with test data:
 * - 3 test users (admin, manager, employee)
 * - 10 sample customers
 * - Commission rules for each policy type
 * - System config defaults
 * - Holiday calendar entries
 *
 * NOTE: This script uses Firebase Admin SDK.
 * Ensure FIREBASE_ADMIN_PRIVATE_KEY and FIREBASE_ADMIN_CLIENT_EMAIL
 * are set in .env.local
 */

import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import * as dotenv from "dotenv";
import * as path from "path";

// Load env
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

// Initialize Firebase Admin
if (getApps().length === 0) {
  initializeApp({
    credential: cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
}

const db = getFirestore();
const auth = getAuth();

// ---- Test Users ----
const TEST_USERS = [
  {
    email: "admin@bpaf.in",
    password: "Admin@123",
    name: "Rajesh Kumar",
    role: "admin",
    branch_id: "main",
    phone: "9876543210",
    status: "active",
  },
  {
    email: "manager@bpaf.in",
    password: "Manager@123",
    name: "Priya Sharma",
    role: "manager",
    branch_id: "main",
    phone: "9876543211",
    status: "active",
  },
  {
    email: "employee@bpaf.in",
    password: "Employee@123",
    name: "Amit Patel",
    role: "employee",
    branch_id: "main",
    phone: "9876543212",
    status: "active",
  },
];

// ---- Sample Customers ----
const SAMPLE_CUSTOMERS = [
  { name: "Vikram Singh", phone: "9812345001", email: "vikram@example.com", city: "Mumbai", state: "Maharashtra" },
  { name: "Anita Desai", phone: "9812345002", email: "anita@example.com", city: "Delhi", state: "Delhi" },
  { name: "Rahul Verma", phone: "9812345003", email: "rahul@example.com", city: "Bangalore", state: "Karnataka" },
  { name: "Sunita Reddy", phone: "9812345004", email: "sunita@example.com", city: "Hyderabad", state: "Telangana" },
  { name: "Deepak Joshi", phone: "9812345005", email: "deepak@example.com", city: "Pune", state: "Maharashtra" },
  { name: "Kavitha Nair", phone: "9812345006", email: "kavitha@example.com", city: "Chennai", state: "Tamil Nadu" },
  { name: "Manoj Gupta", phone: "9812345007", email: "manoj@example.com", city: "Kolkata", state: "West Bengal" },
  { name: "Pooja Mehta", phone: "9812345008", email: "pooja@example.com", city: "Ahmedabad", state: "Gujarat" },
  { name: "Suresh Rao", phone: "9812345009", email: "suresh@example.com", city: "Jaipur", state: "Rajasthan" },
  { name: "Meena Iyer", phone: "9812345010", email: "meena@example.com", city: "Kochi", state: "Kerala" },
];

// ---- Commission Rules ----
const COMMISSION_RULES = [
  { policy_type: "motor", commission_type: "percentage", rate: 15, min_premium: 0, max_premium: 100000, is_active: true },
  { policy_type: "health", commission_type: "percentage", rate: 20, min_premium: 0, max_premium: 200000, is_active: true },
  { policy_type: "life", commission_type: "percentage", rate: 25, min_premium: 0, max_premium: 500000, is_active: true },
  { policy_type: "fire", commission_type: "percentage", rate: 15, min_premium: 0, max_premium: 100000, is_active: true },
  { policy_type: "marine", commission_type: "percentage", rate: 12, min_premium: 0, max_premium: 200000, is_active: true },
  { policy_type: "liability", commission_type: "percentage", rate: 10, min_premium: 0, max_premium: 300000, is_active: true },
  { policy_type: "travel", commission_type: "flat", rate: 500, min_premium: 0, max_premium: 50000, is_active: true },
  { policy_type: "other", commission_type: "percentage", rate: 10, min_premium: 0, max_premium: 100000, is_active: true },
];

// ---- System Config Defaults ----
const SYSTEM_CONFIG = [
  { key: "company_name", value: "BP & AF Insurance Broker Pvt. Ltd.", category: "general" },
  { key: "company_email", value: "info@bpaf.in", category: "general" },
  { key: "company_phone", value: "+91 22 1234 5678", category: "general" },
  { key: "branch_mode", value: "single", category: "general" },
  { key: "session_timeout_minutes", value: "30", category: "security" },
  { key: "max_file_size_mb", value: "10", category: "security" },
  { key: "late_threshold_time", value: "10:15", category: "attendance" },
  { key: "working_hours_start", value: "09:00", category: "attendance" },
  { key: "working_hours_end", value: "18:00", category: "attendance" },
  { key: "working_days", value: "mon,tue,wed,thu,fri,sat", category: "attendance" },
  { key: "auto_policy_number", value: "true", category: "policy" },
  { key: "policy_number_format", value: "TYPE-YEAR-NNNN", category: "policy" },
  { key: "premium_visible_to_manager", value: "true", category: "policy" },
  { key: "notification_email_enabled", value: "false", category: "notifications" },
  { key: "notification_sms_enabled", value: "false", category: "notifications" },
  { key: "notification_in_app_enabled", value: "true", category: "notifications" },
  { key: "renewal_reminder_days", value: "30,15,7,1", category: "notifications" },
];

// ---- Holidays ----
const HOLIDAYS_2026 = [
  { name: "Republic Day", date: "2026-01-26", is_recurring: true },
  { name: "Holi", date: "2026-03-17", is_recurring: false },
  { name: "Good Friday", date: "2026-04-03", is_recurring: false },
  { name: "Independence Day", date: "2026-08-15", is_recurring: true },
  { name: "Gandhi Jayanti", date: "2026-10-02", is_recurring: true },
  { name: "Diwali", date: "2026-10-20", is_recurring: false },
  { name: "Christmas", date: "2026-12-25", is_recurring: true },
];

// ---- Branches ----
const BRANCHES = [
  { id: "main", name: "Main Office", city: "Mumbai", is_active: true },
];

// ---- Seed Functions ----

async function seedUsers() {
  console.log("🔑 Seeding users...");
  for (const u of TEST_USERS) {
    try {
      let firebaseUser;
      try {
        firebaseUser = await auth.getUserByEmail(u.email);
        console.log(`  ↳ User ${u.email} already exists (${firebaseUser.uid})`);
      } catch {
        firebaseUser = await auth.createUser({
          email: u.email,
          password: u.password,
          displayName: u.name,
        });
        console.log(`  ✅ Created auth user: ${u.email} (${firebaseUser.uid})`);
      }

      await db
        .collection("users")
        .doc(firebaseUser.uid)
        .set(
          {
            name: u.name,
            email: u.email,
            role: u.role,
            branch_id: u.branch_id,
            phone: u.phone,
            status: u.status,
            createdAt: Timestamp.now(),
            updatedAt: Timestamp.now(),
          },
          { merge: true }
        );
      console.log(`  ✅ User doc: ${u.name} (${u.role})`);
    } catch (err) {
      console.error(`  ❌ Failed: ${u.email}`, err);
    }
  }
}

async function seedCustomers() {
  console.log("👥 Seeding customers...");
  const counterRef = db.collection("counters").doc("customer_uid");
  const counterSnap = await counterRef.get();
  let counter = counterSnap.exists ? (counterSnap.data()?.value || 0) : 0;

  for (const c of SAMPLE_CUSTOMERS) {
    counter++;
    const uid = String(counter).padStart(4, "0");
    const ref = db.collection("customers").doc();
    await ref.set({
      uid_4_digit: uid,
      name: c.name,
      phone: c.phone,
      email: c.email,
      city: c.city,
      state: c.state,
      address: "",
      pincode: "",
      branch_id: "main",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    console.log(`  ✅ Customer: ${c.name} (UID: ${uid})`);
  }

  await counterRef.set({ value: counter }, { merge: true });
}

async function seedCommissionRules() {
  console.log("📊 Seeding commission rules...");
  for (const rule of COMMISSION_RULES) {
    const ref = db.collection("commission_rules").doc();
    await ref.set({
      ...rule,
      name: `${rule.policy_type} commission`,
      description: `${rule.commission_type === "percentage" ? rule.rate + "%" : "₹" + rule.rate} on ${rule.policy_type} policies`,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    console.log(`  ✅ Rule: ${rule.policy_type} → ${rule.commission_type === "percentage" ? rule.rate + "%" : "₹" + rule.rate}`);
  }
}

async function seedSystemConfig() {
  console.log("⚙️  Seeding system config...");
  for (const cfg of SYSTEM_CONFIG) {
    await db.collection("system_config").doc(cfg.key).set({
      key: cfg.key,
      value: cfg.value,
      category: cfg.category,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    }, { merge: true });
    console.log(`  ✅ Config: ${cfg.key} = ${cfg.value}`);
  }
}

async function seedHolidays() {
  console.log("🎉 Seeding holidays...");
  for (const h of HOLIDAYS_2026) {
    const ref = db.collection("holidays").doc();
    await ref.set({
      name: h.name,
      date: h.date,
      year: 2026,
      is_recurring: h.is_recurring,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    console.log(`  ✅ Holiday: ${h.name} (${h.date})`);
  }
}

async function seedBranches() {
  console.log("🏢 Seeding branches...");
  for (const b of BRANCHES) {
    await db.collection("branches").doc(b.id).set({
      name: b.name,
      city: b.city,
      is_active: b.is_active,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    }, { merge: true });
    console.log(`  ✅ Branch: ${b.name}`);
  }
}

// ---- Main ----

async function main() {
  console.log("🚀 Starting BPAF Firebase Seed...\n");

  await seedBranches();
  await seedUsers();
  await seedCustomers();
  await seedCommissionRules();
  await seedSystemConfig();
  await seedHolidays();

  console.log("\n✅ Seed complete!");
  console.log("\n📋 Test Credentials:");
  for (const u of TEST_USERS) {
    console.log(`  ${u.role.padEnd(10)} → ${u.email} / ${u.password}`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
