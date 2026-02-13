/**
 * Firebase Seed Script — Full Production Seed
 * Run: npx tsx scripts/seed-firebase.ts
 *
 * Clears ALL existing data, then populates Firestore with realistic test data:
 * - 7 users (2 admin, 2 manager, 3 employee)
 * - 2 branches
 * - 20 customers
 * - 25 policies (active, expired, archived mix)
 * - 15 renewals
 * - 20 premiums
 * - 15 commissions + 8 commission rules
 * - 30 days attendance records
 * - 10 notifications
 * - 3 campaigns
 * - 15 audit logs
 * - Holidays, system config, counters
 *
 * NOTE: Uses Firebase Admin SDK.
 * Ensure FIREBASE_ADMIN_PRIVATE_KEY and FIREBASE_ADMIN_CLIENT_EMAIL
 * are set in .env.local
 */

import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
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

// ════════════════════════════════════════════════════════════════
// COLLECTIONS TO CLEAR & SEED
// ════════════════════════════════════════════════════════════════

const ALL_COLLECTIONS = [
  "users",
  "branches",
  "customers",
  "policies",
  "renewals",
  "premiums",
  "commissions",
  "commission_rules",
  "attendance",
  "notifications",
  "campaigns",
  "audit_logs",
  "holidays",
  "system_config",
  "counters",
  "documents",
  "daily_reminders",
  "weekly_aggregations",
  "policy_verification_log",
  "company_templates",
];

// ════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ════════════════════════════════════════════════════════════════

const now = Timestamp.now();

function daysAgo(n: number): Timestamp {
  return Timestamp.fromDate(new Date(Date.now() - n * 86400000));
}

function daysFromNow(n: number): Timestamp {
  return Timestamp.fromDate(new Date(Date.now() + n * 86400000));
}

function isoDate(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return d.toISOString().split("T")[0];
}

function randomFrom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ════════════════════════════════════════════════════════════════
// TEST DATA
// ════════════════════════════════════════════════════════════════

// Passwords are read from environment variables — never hardcode.
// Set SEED_ADMIN_PASSWORD, SEED_MANAGER_PASSWORD, SEED_EMPLOYEE_PASSWORD before running.
const ADMIN_PW = process.env.SEED_ADMIN_PASSWORD;
const MANAGER_PW = process.env.SEED_MANAGER_PASSWORD;
const EMPLOYEE_PW = process.env.SEED_EMPLOYEE_PASSWORD;

if (!ADMIN_PW || !MANAGER_PW || !EMPLOYEE_PW) {
  console.error("❌ Set SEED_ADMIN_PASSWORD, SEED_MANAGER_PASSWORD, SEED_EMPLOYEE_PASSWORD env vars before running.");
  process.exit(1);
}

const TEST_USERS = [
  { email: "admin@bpaf.in", password: ADMIN_PW, name: "Rajesh Kumar", role: "admin", branch_id: "main", phone: "9876543210" },
  { email: "admin2@bpaf.in", password: ADMIN_PW, name: "Sanjay Mishra", role: "admin", branch_id: "main", phone: "9876543217" },
  { email: "manager@bpaf.in", password: MANAGER_PW, name: "Priya Sharma", role: "manager", branch_id: "main", phone: "9876543211" },
  { email: "manager2@bpaf.in", password: MANAGER_PW, name: "Neha Kapoor", role: "manager", branch_id: "branch-south", phone: "9876543216" },
  { email: "employee@bpaf.in", password: EMPLOYEE_PW, name: "Amit Patel", role: "employee", branch_id: "main", phone: "9876543212" },
  { email: "employee2@bpaf.in", password: EMPLOYEE_PW, name: "Ravi Shankar", role: "employee", branch_id: "main", phone: "9876543213" },
  { email: "employee3@bpaf.in", password: EMPLOYEE_PW, name: "Divya Nair", role: "employee", branch_id: "branch-south", phone: "9876543214" },
];

const BRANCHES = [
  { id: "main", name: "Head Office — Mumbai", address: "42 Marine Drive", city: "Mumbai", state: "Maharashtra", pincode: "400020", phone: "022-12345678", isActive: true },
  { id: "branch-south", name: "South Branch — Chennai", address: "15 Anna Salai", city: "Chennai", state: "Tamil Nadu", pincode: "600002", phone: "044-87654321", isActive: true },
];

const CUSTOMERS = [
  { name: "Vikram Singh", phone: "9812345001", email: "vikram.singh@gmail.com", address: "12 Lokhandwala Complex", city: "Mumbai", state: "Maharashtra", pincode: "400053" },
  { name: "Anita Desai", phone: "9812345002", email: "anita.desai@yahoo.com", address: "45 Hauz Khas Village", city: "New Delhi", state: "Delhi", pincode: "110016" },
  { name: "Rahul Verma", phone: "9812345003", email: "rahul.verma@outlook.com", address: "78 Koramangala 4th Block", city: "Bangalore", state: "Karnataka", pincode: "560034" },
  { name: "Sunita Reddy", phone: "9812345004", email: "sunita.reddy@gmail.com", address: "23 Jubilee Hills Road No.36", city: "Hyderabad", state: "Telangana", pincode: "500033" },
  { name: "Deepak Joshi", phone: "9812345005", email: "deepak.joshi@gmail.com", address: "9 Aundh Road", city: "Pune", state: "Maharashtra", pincode: "411007" },
  { name: "Kavitha Nair", phone: "9812345006", email: "kavitha.nair@gmail.com", address: "56 T. Nagar", city: "Chennai", state: "Tamil Nadu", pincode: "600017" },
  { name: "Manoj Gupta", phone: "9812345007", email: "manoj.gupta@hotmail.com", address: "101 Park Street", city: "Kolkata", state: "West Bengal", pincode: "700016" },
  { name: "Pooja Mehta", phone: "9812345008", email: "pooja.mehta@gmail.com", address: "33 C.G. Road", city: "Ahmedabad", state: "Gujarat", pincode: "380006" },
  { name: "Suresh Rao", phone: "9812345009", email: "suresh.rao@gmail.com", address: "18 MI Road", city: "Jaipur", state: "Rajasthan", pincode: "302001" },
  { name: "Meena Iyer", phone: "9812345010", email: "meena.iyer@yahoo.com", address: "7 MG Road", city: "Kochi", state: "Kerala", pincode: "682016" },
  { name: "Arjun Malhotra", phone: "9812345011", email: "arjun.malhotra@gmail.com", address: "25 Rajpath", city: "New Delhi", state: "Delhi", pincode: "110001" },
  { name: "Shalini Chopra", phone: "9812345012", email: "shalini.chopra@gmail.com", address: "14 Sector 17", city: "Chandigarh", state: "Punjab", pincode: "160017" },
  { name: "Karthik Subramanian", phone: "9812345013", email: "karthik.s@outlook.com", address: "88 ECR Main Road", city: "Chennai", state: "Tamil Nadu", pincode: "600041" },
  { name: "Nisha Agarwal", phone: "9812345014", email: "nisha.agarwal@gmail.com", address: "5 Civil Lines", city: "Lucknow", state: "Uttar Pradesh", pincode: "226001" },
  { name: "Rohit Saxena", phone: "9812345015", email: "rohit.saxena@gmail.com", address: "62 Mall Road", city: "Shimla", state: "Himachal Pradesh", pincode: "171001" },
  { name: "Preeti Bhatia", phone: "9812345016", email: "preeti.bhatia@yahoo.com", address: "41 Banjara Hills", city: "Hyderabad", state: "Telangana", pincode: "500034" },
  { name: "Gaurav Tiwari", phone: "9812345017", email: "gaurav.tiwari@gmail.com", address: "17 Gomti Nagar", city: "Lucknow", state: "Uttar Pradesh", pincode: "226010" },
  { name: "Asha Menon", phone: "9812345018", email: "asha.menon@gmail.com", address: "29 Vyttila", city: "Kochi", state: "Kerala", pincode: "682019" },
  { name: "Vivek Chandra", phone: "9812345019", email: "vivek.chandra@outlook.com", address: "73 Whitefield Main Road", city: "Bangalore", state: "Karnataka", pincode: "560066" },
  { name: "Rekha Pillai", phone: "9812345020", email: "rekha.pillai@gmail.com", address: "8 Panaji Beach Road", city: "Panaji", state: "Goa", pincode: "403001" },
];

const COMMISSION_RULES = [
  { policy_type: "motor", commission_type: "percentage", value: 15, min_premium: 0, max_premium: 100000, isActive: true },
  { policy_type: "health", commission_type: "percentage", value: 20, min_premium: 0, max_premium: 200000, isActive: true },
  { policy_type: "life", commission_type: "percentage", value: 25, min_premium: 0, max_premium: 500000, isActive: true },
  { policy_type: "fire", commission_type: "percentage", value: 15, min_premium: 0, max_premium: 100000, isActive: true },
  { policy_type: "marine", commission_type: "percentage", value: 12, min_premium: 0, max_premium: 200000, isActive: true },
  { policy_type: "liability", commission_type: "percentage", value: 10, min_premium: 0, max_premium: 300000, isActive: true },
  { policy_type: "travel", commission_type: "flat", value: 500, min_premium: 0, max_premium: 50000, isActive: true },
  { policy_type: "other", commission_type: "percentage", value: 10, min_premium: 0, max_premium: 100000, isActive: true },
];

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

const HOLIDAYS_2026 = [
  { name: "Republic Day", date: "2026-01-26", isRecurring: true },
  { name: "Holi", date: "2026-03-17", isRecurring: false },
  { name: "Good Friday", date: "2026-04-03", isRecurring: false },
  { name: "Eid-ul-Fitr", date: "2026-03-31", isRecurring: false },
  { name: "Independence Day", date: "2026-08-15", isRecurring: true },
  { name: "Ganesh Chaturthi", date: "2026-09-07", isRecurring: false },
  { name: "Gandhi Jayanti", date: "2026-10-02", isRecurring: true },
  { name: "Dussehra", date: "2026-10-12", isRecurring: false },
  { name: "Diwali", date: "2026-10-20", isRecurring: false },
  { name: "Christmas", date: "2026-12-25", isRecurring: true },
];

const INSURERS = ["Bajaj Allianz", "HDFC Ergo", "ICICI Lombard", "New India Assurance", "LIC", "Star Health", "Tata AIG", "SBI General"];
const POLICY_TYPES = ["motor", "health", "life", "fire", "marine", "liability", "travel", "other"] as const;

// ════════════════════════════════════════════════════════════════
// CLEAR ALL DATA
// ════════════════════════════════════════════════════════════════

async function clearCollection(collectionName: string) {
  const snapshot = await db.collection(collectionName).get();
  if (snapshot.empty) {
    console.log(`  ⊘ ${collectionName} — already empty`);
    return;
  }
  let batch = db.batch();
  let count = 0;
  let pending = 0;
  for (const doc of snapshot.docs) {
    batch.delete(doc.ref);
    count++;
    pending++;
    // Firestore batch limit is 500, safe limit 450
    if (pending >= 450) {
      await batch.commit();
      console.log(`  🗑️  ${collectionName} — deleted ${count} docs (batch)...`);
      batch = db.batch();
      pending = 0;
    }
  }
  if (pending > 0) {
    await batch.commit();
  }
  console.log(`  🗑️  ${collectionName} — cleared ${count} docs`);
}

async function clearAllData() {
  console.log("\n🧹 CLEARING ALL EXISTING DATA...\n");
  for (const col of ALL_COLLECTIONS) {
    await clearCollection(col);
  }
  console.log("\n✅ All collections cleared.\n");
}

// ════════════════════════════════════════════════════════════════
// SEED FUNCTIONS
// ════════════════════════════════════════════════════════════════

// Returns a map of email → uid for linking to other docs
const userUids: Record<string, string> = {};

async function seedUsers() {
  console.log("🔑 Seeding users...");
  for (const u of TEST_USERS) {
    try {
      let firebaseUser;
      try {
        firebaseUser = await auth.getUserByEmail(u.email);
        await auth.updateUser(firebaseUser.uid, {
          password: u.password,
          displayName: u.name,
        });
        console.log(`  ↳ Auth user exists & updated: ${u.email} (${firebaseUser.uid})`);
      } catch {
        firebaseUser = await auth.createUser({
          email: u.email,
          password: u.password,
          displayName: u.name,
        });
        console.log(`  ✅ Created auth: ${u.email} (${firebaseUser.uid})`);
      }

      // Set custom claims
      await auth.setCustomUserClaims(firebaseUser.uid, { role: u.role });

      await db.collection("users").doc(firebaseUser.uid).set({
        uid: firebaseUser.uid,
        name: u.name,
        email: u.email,
        role: u.role,
        status: "active",
        phone: u.phone,
        branch_id: u.branch_id,
        bio: "",
        avatarUrl: "",
        createdAt: daysAgo(randomBetween(60, 365)),
        updatedAt: now,
      });
      userUids[u.email] = firebaseUser.uid;
      console.log(`  ✅ User doc: ${u.name} (${u.role})`);
    } catch (err) {
      console.error(`  ❌ Failed: ${u.email}`, err);
    }
  }
}

async function seedBranches() {
  console.log("🏢 Seeding branches...");
  for (const b of BRANCHES) {
    await db.collection("branches").doc(b.id).set({
      name: b.name,
      address: b.address,
      city: b.city,
      state: b.state,
      pincode: b.pincode,
      phone: b.phone,
      isActive: b.isActive,
      createdAt: daysAgo(365),
      updatedAt: now,
    });
    console.log(`  ✅ Branch: ${b.name}`);
  }
}

// Returns array of { docId, name } for linking
const customerIds: { id: string; name: string }[] = [];

async function seedCustomers() {
  console.log("👥 Seeding customers...");
  let counter = 0;
  const creatorUid = userUids["admin@bpaf.in"] || "seed-system";

  for (const c of CUSTOMERS) {
    counter++;
    const uid = `C-${String(counter).padStart(4, "0")}`;
    const ref = db.collection("customers").doc();
    await ref.set({
      uid,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      city: c.city,
      state: c.state,
      pincode: c.pincode,
      created_by: creatorUid,
      createdAt: daysAgo(randomBetween(30, 300)),
      updatedAt: now,
    });
    customerIds.push({ id: ref.id, name: c.name });
    console.log(`  ✅ Customer: ${c.name} (${uid})`);
  }

  await db.collection("counters").doc("customer_uid").set({ value: counter });
}

// Returns array of policy doc IDs for linking
const policyIds: { id: string; customerId: string; customerName: string; type: string; assignedTo: string; premiumAmount: number }[] = [];

async function seedPolicies() {
  console.log("📄 Seeding policies...");
  const employees = TEST_USERS.filter((u) => u.role === "employee");
  const allStaff = TEST_USERS.filter((u) => u.role !== "admin");
  let policyCounter = 0;

  for (let i = 0; i < 25; i++) {
    policyCounter++;
    const customer = customerIds[i % customerIds.length];
    const policyType = POLICY_TYPES[i % POLICY_TYPES.length];
    const assignee = allStaff[i % allStaff.length];
    const assignedUid = userUids[assignee.email] || "seed-system";
    const creatorUid = userUids["admin@bpaf.in"] || "seed-system";
    const premiumAmount = randomBetween(5000, 150000);
    const isActive = i < 18; // first 18 active, last 7 expired/archived
    const status = isActive ? "active" : i < 22 ? "expired" : i < 24 ? "cancelled" : "archived";
    const startDaysAgo = isActive ? randomBetween(30, 300) : randomBetween(400, 700);
    const durationDays = randomBetween(180, 365);

    const policyNumber = `${policyType.toUpperCase().substring(0, 3)}-2026-${String(policyCounter).padStart(4, "0")}`;

    const ref = db.collection("policies").doc();
    await ref.set({
      policy_number: policyNumber,
      policy_type: policyType,
      customer_id: customer.id,
      customer_name: customer.name,
      start_date: daysAgo(startDaysAgo),
      end_date: isActive ? daysFromNow(durationDays - startDaysAgo) : daysAgo(startDaysAgo - durationDays),
      premium_amount: premiumAmount,
      sum_insured: premiumAmount * randomBetween(10, 50),
      insurer_name: randomFrom(INSURERS),
      payment_frequency: randomFrom(["annual", "semi-annual", "quarterly", "monthly"] as const),
      status,
      assigned_to: assignedUid,
      assigned_to_name: assignee.name,
      pdf_url: "",
      lockedForEmployee: false,
      verification_confirmed: i < 15,
      remark: i % 3 === 0 ? "Reviewed and verified" : "",
      branch_id: assignee.branch_id,
      created_by: creatorUid,
      createdAt: daysAgo(startDaysAgo),
      updatedAt: now,
    });

    policyIds.push({
      id: ref.id,
      customerId: customer.id,
      customerName: customer.name,
      type: policyType,
      assignedTo: assignedUid,
      premiumAmount,
    });
    console.log(`  ✅ Policy: ${policyNumber} — ${customer.name} (${status})`);
  }

  await db.collection("counters").doc("policy_number").set({ value: policyCounter });
}

async function seedRenewals() {
  console.log("🔄 Seeding renewals...");
  const statuses = ["due", "contacted", "renewed", "lost"] as const;
  const updaterUid = userUids["manager@bpaf.in"] || "seed-system";

  for (let i = 0; i < 15; i++) {
    const policy = policyIds[i % policyIds.length];
    const status = statuses[i % statuses.length];
    const ref = db.collection("renewals").doc();
    await ref.set({
      policy_id: policy.id,
      policy_number: `POL-${i + 1}`,
      customer_id: policy.customerId,
      customer_name: policy.customerName,
      status,
      notes: status === "contacted" ? "Customer interested, follow up next week" : status === "lost" ? "Switched to competitor" : "",
      due_date: i < 8 ? daysFromNow(randomBetween(1, 30)) : daysAgo(randomBetween(1, 60)),
      renewed_date: status === "renewed" ? daysAgo(randomBetween(1, 30)) : null,
      updated_by: updaterUid,
      createdAt: daysAgo(randomBetween(5, 60)),
      updatedAt: now,
    });
    console.log(`  ✅ Renewal: Policy ${i + 1} — ${status}`);
  }
}

async function seedPremiums() {
  console.log("💰 Seeding premiums...");
  const statuses = ["pending", "collected", "overdue"] as const;
  const collectorUid = userUids["admin@bpaf.in"] || "seed-system";

  for (let i = 0; i < 20; i++) {
    const policy = policyIds[i % policyIds.length];
    const status = statuses[i % statuses.length];
    const month = (i % 12) + 1;
    const ref = db.collection("premiums").doc();
    await ref.set({
      policy_id: policy.id,
      user_id: collectorUid,
      amount: policy.premiumAmount,
      period: `2026-${String(month).padStart(2, "0")}`,
      status,
      collected_date: status === "collected" ? daysAgo(randomBetween(1, 30)) : null,
      notes: status === "overdue" ? "Follow-up needed" : "",
      createdAt: daysAgo(randomBetween(5, 90)),
      updatedAt: now,
    });
    console.log(`  ✅ Premium: ₹${policy.premiumAmount.toLocaleString()} — ${status}`);
  }
}

async function seedCommissions() {
  console.log("🤑 Seeding commissions...");
  const statuses = ["pending", "approved", "paid"] as const;

  for (let i = 0; i < 15; i++) {
    const policy = policyIds[i % policyIds.length];
    const status = statuses[i % statuses.length];
    const commissionRate = randomBetween(10, 25);
    const amount = Math.round(policy.premiumAmount * commissionRate / 100);
    const agentUid = policy.assignedTo;
    const agentName = TEST_USERS.find((u) => userUids[u.email] === agentUid)?.name || "Agent";

    const ref = db.collection("commissions").doc();
    await ref.set({
      policy_id: policy.id,
      policy_number: `POL-${i + 1}`,
      user_id: agentUid,
      user_name: agentName,
      amount,
      status,
      paid_date: status === "paid" ? daysAgo(randomBetween(1, 30)) : null,
      createdAt: daysAgo(randomBetween(5, 90)),
      updatedAt: now,
    });
    console.log(`  ✅ Commission: ₹${amount.toLocaleString()} to ${agentName} — ${status}`);
  }
}

async function seedCommissionRules() {
  console.log("📊 Seeding commission rules...");
  for (const rule of COMMISSION_RULES) {
    const ref = db.collection("commission_rules").doc();
    await ref.set({
      policy_type: rule.policy_type,
      commission_type: rule.commission_type,
      value: rule.value,
      min_premium: rule.min_premium,
      max_premium: rule.max_premium,
      insurer_name: "",
      isActive: rule.isActive,
      createdAt: daysAgo(365),
      updatedAt: now,
    });
    console.log(`  ✅ Rule: ${rule.policy_type} → ${rule.commission_type === "percentage" ? rule.value + "%" : "₹" + rule.value}`);
  }
}

async function seedAttendance() {
  console.log("⏰ Seeding attendance (last 30 days)...");
  const allUsers = TEST_USERS;
  const statuses = ["present", "present", "present", "late", "half-day", "absent", "leave"] as const; // weighted toward present
  let count = 0;

  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    const date = isoDate(-dayOffset);
    const dayOfWeek = new Date(Date.now() - dayOffset * 86400000).getDay();
    if (dayOfWeek === 0) continue; // Skip Sundays

    for (const user of allUsers) {
      const uid = userUids[user.email];
      if (!uid) continue;
      const status = randomFrom(statuses);
      const checkInHour = status === "late" ? randomBetween(10, 11) : randomBetween(8, 9);
      const checkInMin = randomBetween(0, 59);
      const workedHours = status === "half-day" ? randomBetween(3, 5) : status === "present" || status === "late" ? randomBetween(7, 9) : 0;

      const checkInDate = new Date(Date.now() - dayOffset * 86400000);
      checkInDate.setHours(checkInHour, checkInMin, 0, 0);

      const checkOutDate = new Date(checkInDate.getTime() + workedHours * 3600000);

      const ref = db.collection("attendance").doc();
      await ref.set({
        user_id: uid,
        user_name: user.name,
        date,
        check_in: status !== "absent" && status !== "leave" ? Timestamp.fromDate(checkInDate) : null,
        check_out: status !== "absent" && status !== "leave" && workedHours > 0 ? Timestamp.fromDate(checkOutDate) : null,
        status,
        worked_hours: workedHours,
        branch_id: user.branch_id,
        createdAt: daysAgo(dayOffset),
        updatedAt: daysAgo(dayOffset),
      });
      count++;
    }
  }
  console.log(`  ✅ Created ${count} attendance records`);
}

async function seedNotifications() {
  console.log("🔔 Seeding notifications...");
  const types = ["policy_expiry", "renewal", "assignment", "attendance", "commission", "system"] as const;
  const messages = [
    { title: "Policy Expiring Soon", message: "Motor policy MOT-2026-0001 expires in 7 days", type: "policy_expiry" as const },
    { title: "Renewal Due", message: "Health policy for Anita Desai is due for renewal", type: "renewal" as const },
    { title: "New Assignment", message: "You have been assigned a new life insurance policy", type: "assignment" as const },
    { title: "Check-in Reminder", message: "Don't forget to check in for today", type: "attendance" as const },
    { title: "Commission Approved", message: "Your commission of ₹12,500 has been approved", type: "commission" as const },
    { title: "System Update", message: "New features have been added to the dashboard", type: "system" as const },
    { title: "Policy Expiry Alert", message: "3 policies expiring this week — review now", type: "policy_expiry" as const },
    { title: "Premium Overdue", message: "Premium for policy TRV-2026-0007 is overdue", type: "renewal" as const },
    { title: "Welcome!", message: "Welcome to BP & AF Insurance Broker dashboard", type: "system" as const },
    { title: "Monthly Report Ready", message: "February 2026 commission report is ready to view", type: "commission" as const },
  ];

  // Distribute across all users
  for (let i = 0; i < messages.length; i++) {
    const user = TEST_USERS[i % TEST_USERS.length];
    const uid = userUids[user.email];
    if (!uid) continue;
    const msg = messages[i];
    const ref = db.collection("notifications").doc();
    await ref.set({
      user_id: uid,
      title: msg.title,
      message: msg.message,
      type: msg.type,
      read: i < 4, // first 4 read, rest unread
      link: "",
      createdAt: daysAgo(randomBetween(0, 14)),
      updatedAt: now,
    });
    console.log(`  ✅ Notification: ${msg.title} → ${user.name}`);
  }
}

async function seedCampaigns() {
  console.log("📣 Seeding campaigns...");
  const campaigns = [
    { name: "Summer Motor Insurance Drive", channel: "whatsapp", budget: 50000, status: "active", daysAgoStart: 30 },
    { name: "Health Shield 2026", channel: "email", budget: 75000, status: "completed", daysAgoStart: 90 },
    { name: "Family Protection Plan", channel: "social", budget: 100000, status: "draft", daysAgoStart: 5 },
  ];
  const creatorUid = userUids["admin@bpaf.in"] || "seed-system";

  for (const c of campaigns) {
    const ref = db.collection("campaigns").doc();
    await ref.set({
      name: c.name,
      channel: c.channel,
      budget: c.budget,
      start_date: daysAgo(c.daysAgoStart),
      end_date: c.status === "completed" ? daysAgo(c.daysAgoStart - 60) : daysFromNow(60),
      status: c.status,
      created_by: creatorUid,
      linked_policies_count: randomBetween(0, 10),
      total_premium_generated: randomBetween(100000, 500000),
      roi: randomBetween(-10, 200),
      createdAt: daysAgo(c.daysAgoStart),
      updatedAt: now,
    });
    console.log(`  ✅ Campaign: ${c.name} (${c.status})`);
  }
}

async function seedAuditLogs() {
  console.log("📝 Seeding audit logs...");
  const actions = [
    { action: "login", module: "auth", details: "User logged in: admin@bpaf.in" },
    { action: "create", module: "customer", details: "Created customer: Vikram Singh (C-0001)" },
    { action: "create", module: "policy", details: "Created policy: MOT-2026-0001 for Vikram Singh" },
    { action: "update", module: "policy", details: "Updated policy status to active" },
    { action: "create", module: "premium", details: "Recorded premium payment: ₹25,000" },
    { action: "login", module: "auth", details: "User logged in: manager@bpaf.in" },
    { action: "update", module: "renewal", details: "Renewal status changed to contacted" },
    { action: "create", module: "customer", details: "Created customer: Anita Desai (C-0002)" },
    { action: "login", module: "auth", details: "User logged in: employee@bpaf.in" },
    { action: "create", module: "attendance", details: "Employee checked in at 09:15 AM" },
    { action: "pdf_upload", module: "policy", details: "Policy PDF uploaded for HEA-2026-0002" },
    { action: "config_change", module: "settings", details: "Updated company phone number" },
    { action: "create", module: "campaign", details: "Created campaign: Summer Motor Insurance Drive" },
    { action: "logout", module: "auth", details: "User logged out: admin@bpaf.in" },
    { action: "update", module: "commission", details: "Commission approved: ₹12,500 for Amit Patel" },
  ];

  for (let i = 0; i < actions.length; i++) {
    const user = TEST_USERS[i % 3]; // rotate through admin, manager, employee
    const uid = userUids[user.email] || "seed-system";
    const ref = db.collection("audit_logs").doc();
    await ref.set({
      user_id: uid,
      user_name: user.name,
      action: actions[i].action,
      module: actions[i].module,
      details: actions[i].details,
      ip_address: "127.0.0.1",
      createdAt: daysAgo(randomBetween(0, 30)),
      updatedAt: now,
    });
    console.log(`  ✅ Audit: [${actions[i].action}] ${actions[i].details.substring(0, 50)}`);
  }
}

async function seedSystemConfig() {
  console.log("⚙️  Seeding system config...");
  for (const cfg of SYSTEM_CONFIG) {
    await db.collection("system_config").doc(cfg.key).set({
      key: cfg.key,
      value: cfg.value,
      category: cfg.category,
      createdAt: daysAgo(365),
      updatedAt: now,
    });
  }
  console.log(`  ✅ ${SYSTEM_CONFIG.length} config entries`);
}

async function seedHolidays() {
  console.log("🎉 Seeding holidays...");
  for (const h of HOLIDAYS_2026) {
    const ref = db.collection("holidays").doc();
    await ref.set({
      name: h.name,
      date: h.date,
      isRecurring: h.isRecurring,
      createdAt: daysAgo(365),
      updatedAt: now,
    });
  }
  console.log(`  ✅ ${HOLIDAYS_2026.length} holidays for 2026`);
}

// ════════════════════════════════════════════════════════════════
// MAIN
// ════════════════════════════════════════════════════════════════

async function main() {
  console.log("═".repeat(60));
  console.log("  🚀 BPAF Firebase Full Seed");
  console.log("  Project: " + process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  console.log("═".repeat(60));

  // Step 1: Clear everything
  await clearAllData();

  // Step 2: Seed in dependency order
  await seedBranches();
  await seedUsers();
  await seedCustomers();
  await seedCommissionRules();
  await seedPolicies();
  await seedRenewals();
  await seedPremiums();
  await seedCommissions();
  await seedAttendance();
  await seedNotifications();
  await seedCampaigns();
  await seedAuditLogs();
  await seedSystemConfig();
  await seedHolidays();

  console.log("\n" + "═".repeat(60));
  console.log("  ✅ SEED COMPLETE!");
  console.log("═".repeat(60));
  console.log("\n📋 Test Credentials:\n");
  console.log("  Role         Email                   Password");
  console.log("  ─────────    ─────────────────────    ──────────");
  for (const u of TEST_USERS) {
    console.log(`  ${u.role.padEnd(12)} ${u.email.padEnd(24)} ${u.password}`);
  }
  console.log("\n📊 Data Summary:");
  console.log(`  Users:        ${TEST_USERS.length}`);
  console.log(`  Branches:     ${BRANCHES.length}`);
  console.log(`  Customers:    ${CUSTOMERS.length}`);
  console.log(`  Policies:     25`);
  console.log(`  Renewals:     15`);
  console.log(`  Premiums:     20`);
  console.log(`  Commissions:  15`);
  console.log(`  Attendance:   ~180 records (30 days × 7 users)`);
  console.log(`  Notifications: 10`);
  console.log(`  Campaigns:    3`);
  console.log(`  Audit Logs:   15`);
  console.log(`  Holidays:     ${HOLIDAYS_2026.length}`);
  console.log(`  Config:       ${SYSTEM_CONFIG.length}`);
  console.log(`  Comm. Rules:  ${COMMISSION_RULES.length}`);

  process.exit(0);
}

main().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});
