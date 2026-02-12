/**
 * Firestore Security Rules Tests
 *
 * Run with Firebase Emulator:
 *   firebase emulators:exec --only firestore "npx vitest run tests/firestore-rules.test.ts"
 *
 * Or start emulator first, then run tests:
 *   firebase emulators:start --only firestore
 *   npx vitest run tests/firestore-rules.test.ts
 *
 * These tests validate the deny-by-default rules in firestore.rules
 * across all 16 collections with 3 roles (admin, manager, employee).
 */

import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
  RulesTestEnvironment,
  RulesTestContext,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";
import {
  setDoc,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  setLogLevel,
} from "firebase/firestore";

// Suppress Firestore log noise during tests
setLogLevel("error");

const PROJECT_ID = "bapf-rules-test";
const RULES_PATH = resolve(__dirname, "../firestore.rules");

let testEnv: RulesTestEnvironment;

// User IDs
const ADMIN_UID = "admin-user-1";
const MANAGER_UID = "manager-user-1";
const EMPLOYEE_UID = "employee-user-1";
const EMPLOYEE2_UID = "employee-user-2";
const BRANCH_A = "branch-a";

// Helper: get authenticated context for a user
function getContext(uid: string): RulesTestContext {
  return testEnv.authenticatedContext(uid);
}

function unauthContext(): RulesTestContext {
  return testEnv.unauthenticatedContext();
}

beforeAll(async () => {
  const rules = readFileSync(RULES_PATH, "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules, host: "127.0.0.1", port: 8080 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  // Seed user documents for role-based access
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", ADMIN_UID), {
      role: "admin",
      branch_id: BRANCH_A,
      status: "active",
    });
    await setDoc(doc(db, "users", MANAGER_UID), {
      role: "manager",
      branch_id: BRANCH_A,
      status: "active",
    });
    await setDoc(doc(db, "users", EMPLOYEE_UID), {
      role: "employee",
      branch_id: BRANCH_A,
      status: "active",
    });
    await setDoc(doc(db, "users", EMPLOYEE2_UID), {
      role: "employee",
      branch_id: "branch-b",
      status: "active",
    });
  });
});

// ============================================================
// USERS COLLECTION
// ============================================================
describe("users collection", () => {
  it("admin can read any user", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "users", EMPLOYEE_UID)));
  });

  it("manager can read same-branch user", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "users", EMPLOYEE_UID)));
  });

  it("employee can read own doc", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "users", EMPLOYEE_UID)));
  });

  it("employee cannot read other user", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertFails(getDoc(doc(db, "users", EMPLOYEE_UID)));
  });

  it("admin can create user", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "users", "new-user"), {
        role: "employee",
        branch_id: BRANCH_A,
        status: "active",
      })
    );
  });

  it("employee cannot create user", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "users", "new-user"), {
        role: "employee",
        branch_id: BRANCH_A,
        status: "active",
      })
    );
  });

  it("user can update own non-protected fields", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "users", EMPLOYEE_UID), { bio: "Hello" })
    );
  });

  it("employee cannot change own role", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "users", EMPLOYEE_UID), { role: "admin" })
    );
  });

  it("admin can delete user", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(deleteDoc(doc(db, "users", EMPLOYEE2_UID)));
  });

  it("unauthenticated cannot read users", async () => {
    const db = unauthContext().firestore();
    await assertFails(getDoc(doc(db, "users", ADMIN_UID)));
  });
});

// ============================================================
// CUSTOMERS COLLECTION
// ============================================================
describe("customers collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "customers", "cust-1"), {
        name: "Test Customer",
        branch_id: BRANCH_A,
      });
    });
  });

  it("admin can read any customer", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "customers", "cust-1")));
  });

  it("any authenticated employee can read customer", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "customers", "cust-1")));
  });

  it("employee from other branch can also read customer", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "customers", "cust-1")));
  });

  it("employee can create customer", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "customers", "cust-new"), {
        name: "New Customer",
        branch_id: BRANCH_A,
      })
    );
  });

  it("employee cannot update customer", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "customers", "cust-1"), { name: "Updated" })
    );
  });

  it("admin can delete customer", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(deleteDoc(doc(db, "customers", "cust-1")));
  });

  it("manager cannot delete customer", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertFails(deleteDoc(doc(db, "customers", "cust-1")));
  });

  it("unauthenticated cannot read customer", async () => {
    const db = unauthContext().firestore();
    await assertFails(getDoc(doc(db, "customers", "cust-1")));
  });

  it("rejects customer create without name", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "customers", "cust-bad"), { phone: "1234567890" })
    );
  });
});

// ============================================================
// POLICIES COLLECTION
// ============================================================
describe("policies collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "policies", "pol-1"), {
        policy_number: "MOTOR-2026-0001",
        policy_type: "motor",
        customer_id: "cust-1",
        customer_name: "Test Customer",
        premium_amount: 15000,
        branch_id: BRANCH_A,
        assigned_to: EMPLOYEE_UID,
        lockedForEmployee: false,
        status: "active",
      });
      await setDoc(doc(db, "policies", "pol-locked"), {
        policy_number: "HEALTH-2026-0001",
        policy_type: "health",
        customer_id: "cust-1",
        customer_name: "Test Customer",
        premium_amount: 25000,
        branch_id: BRANCH_A,
        assigned_to: EMPLOYEE_UID,
        lockedForEmployee: true,
        status: "active",
      });
    });
  });

  it("admin can read any policy", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "policies", "pol-1")));
  });

  it("assigned employee can read policy", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "policies", "pol-1")));
  });

  it("unassigned employee cannot read policy", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertFails(getDoc(doc(db, "policies", "pol-1")));
  });

  it("employee can update unlocked policy", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "policies", "pol-1"), { customer_name: "Updated" })
    );
  });

  it("employee cannot update locked policy", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "policies", "pol-locked"), {
        customer_name: "Updated",
      })
    );
  });

  it("admin can delete policy", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(deleteDoc(doc(db, "policies", "pol-1")));
  });

  it("employee cannot delete policy", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(deleteDoc(doc(db, "policies", "pol-1")));
  });
});

// ============================================================
// ATTENDANCE COLLECTION
// ============================================================
describe("attendance collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "attendance", "att-1"), {
        user_id: EMPLOYEE_UID,
        branch_id: BRANCH_A,
        date: "2026-02-12",
        status: "present",
      });
    });
  });

  it("admin can read any attendance", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "attendance", "att-1")));
  });

  it("employee can read own attendance", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "attendance", "att-1")));
  });

  it("other employee cannot read attendance", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertFails(getDoc(doc(db, "attendance", "att-1")));
  });

  it("employee can create own attendance", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "attendance", "att-new"), {
        user_id: EMPLOYEE_UID,
        branch_id: BRANCH_A,
        date: "2026-02-12",
        status: "present",
      })
    );
  });

  it("employee cannot create attendance for others", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "attendance", "att-fake"), {
        user_id: MANAGER_UID,
        branch_id: BRANCH_A,
        date: "2026-02-12",
        status: "present",
      })
    );
  });

  it("employee cannot override own status", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "attendance", "att-1"), {
        status: "late",
        override_by: "self",
      })
    );
  });

  it("manager can override employee attendance", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "attendance", "att-1"), {
        status: "late",
        override_by: MANAGER_UID,
        override_reason: "Manager override",
      })
    );
  });
});

// ============================================================
// NOTIFICATIONS COLLECTION
// ============================================================
describe("notifications collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "notifications", "notif-1"), {
        user_id: EMPLOYEE_UID,
        title: "Test",
        message: "Test message",
        read: false,
      });
    });
  });

  it("employee can read own notification", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "notifications", "notif-1")));
  });

  it("other user cannot read notification", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertFails(getDoc(doc(db, "notifications", "notif-1")));
  });

  it("employee can update own notification (mark read)", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "notifications", "notif-1"), { read: true })
    );
  });

  it("employee can delete own notification", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(deleteDoc(doc(db, "notifications", "notif-1")));
  });
});

// ============================================================
// AUDIT LOGS — IMMUTABLE
// ============================================================
describe("audit_logs collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "audit_logs", "log-1"), {
        user_id: ADMIN_UID,
        action: "create",
        module: "policies",
        details: "Test log",
      });
    });
  });

  it("admin can read audit logs", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "audit_logs", "log-1")));
  });

  it("employee cannot read audit logs", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(getDoc(doc(db, "audit_logs", "log-1")));
  });

  it("authenticated user can create audit log", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "audit_logs", "log-new"), {
        user_id: EMPLOYEE_UID,
        action: "login",
        module: "auth",
        details: "Logged in",
      })
    );
  });

  it("nobody can update audit logs (immutable)", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "audit_logs", "log-1"), { details: "tampered" })
    );
  });

  it("nobody can delete audit logs (immutable)", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(deleteDoc(doc(db, "audit_logs", "log-1")));
  });
});

// ============================================================
// SYSTEM CONFIG — Admin write, all read
// ============================================================
describe("system_config collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "system_config", "general"), {
        company_name: "BPAF",
      });
    });
  });

  it("any authenticated user can read config", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "system_config", "general")));
  });

  it("admin can update config", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "system_config", "general"), { company_name: "Updated" })
    );
  });

  it("employee cannot write config", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "system_config", "general"), { company_name: "Hacked" })
    );
  });

  it("unauthenticated cannot read config", async () => {
    const db = unauthContext().firestore();
    await assertFails(getDoc(doc(db, "system_config", "general")));
  });
});

// ============================================================
// COMMISSIONS — Admin/Manager only
// ============================================================
describe("commissions collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "commissions", "comm-1"), {
        amount: 5000,
        policy_id: "pol-1",
      });
    });
  });

  it("admin can read commission", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "commissions", "comm-1")));
  });

  it("employee cannot read commission", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(getDoc(doc(db, "commissions", "comm-1")));
  });

  it("only admin can delete commission", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertFails(deleteDoc(doc(db, "commissions", "comm-1")));
  });
});

// ============================================================
// WEEKLY AGGREGATIONS — Read-only (no client writes)
// ============================================================
describe("weekly_aggregations collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "weekly_aggregations", "week-1"), {
        total_policies: 10,
      });
    });
  });

  it("admin can read aggregations", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "weekly_aggregations", "week-1")));
  });

  it("nobody can write aggregations (Cloud Functions only)", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "weekly_aggregations", "week-1"), { total_policies: 99 })
    );
  });
});

// ============================================================
// POLICY VERIFICATION LOG — Immutable
// ============================================================
describe("policy_verification_log collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "policy_verification_log", "vlog-1"), {
        policy_id: "pol-1",
        verified_by: MANAGER_UID,
      });
    });
  });

  it("admin can read verification log", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      getDoc(doc(db, "policy_verification_log", "vlog-1"))
    );
  });

  it("employee cannot read verification log", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      getDoc(doc(db, "policy_verification_log", "vlog-1"))
    );
  });

  it("nobody can update verification log (immutable)", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "policy_verification_log", "vlog-1"), {
        verified_by: "hacker",
      })
    );
  });
});

// ============================================================
// HOLIDAYS — All read, Admin write
// ============================================================
describe("holidays collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "holidays", "h-1"), {
        name: "Republic Day",
        date: "2026-01-26",
      });
    });
  });

  it("employee can read holidays", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "holidays", "h-1")));
  });

  it("admin can create holiday", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "holidays", "h-new"), {
        name: "New Holiday",
        date: "2026-12-25",
      })
    );
  });

  it("employee cannot write holidays", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "holidays", "h-hack"), {
        name: "Fake Holiday",
        date: "2026-06-01",
      })
    );
  });
});

// ============================================================
// RENEWALS — All authenticated can read, admin/manager write
// ============================================================
describe("renewals collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "renewals", "ren-1"), {
        policy_id: "pol-1",
        customer_id: "cust-1",
        status: "pending",
        due_date: "2026-03-01",
        updated_by: MANAGER_UID,
      });
    });
  });

  it("employee can read renewal", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "renewals", "ren-1")));
  });

  it("admin can read renewal", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "renewals", "ren-1")));
  });

  it("admin/manager can create renewal", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "renewals", "ren-new"), {
        policy_id: "pol-2",
        customer_id: "cust-2",
        status: "pending",
        due_date: "2026-04-01",
        updated_by: MANAGER_UID,
      })
    );
  });

  it("employee cannot create renewal", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "renewals", "ren-emp"), {
        policy_id: "pol-1",
        customer_id: "cust-1",
        status: "pending",
        due_date: "2026-04-01",
        updated_by: EMPLOYEE_UID,
      })
    );
  });

  it("only admin can delete renewal", async () => {
    const db = getContext(MANAGER_UID).firestore();
    await assertFails(deleteDoc(doc(db, "renewals", "ren-1")));
  });

  it("unauthenticated cannot read renewal", async () => {
    const db = unauthContext().firestore();
    await assertFails(getDoc(doc(db, "renewals", "ren-1")));
  });
});

// ============================================================
// DOCUMENTS — All authenticated read, admin/manager update
// ============================================================
describe("documents collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "documents", "doc-1"), {
        policy_id: "pol-1",
        uploaded_by: EMPLOYEE_UID,
        file_path: "policies/pol-1/doc.pdf",
        file_url: "https://storage.example.com/doc.pdf",
        document_type: "policy_pdf",
        file_name: "doc.pdf",
      });
    });
  });

  it("any authenticated user can read document", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "documents", "doc-1")));
  });

  it("employee can create document", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "documents", "doc-new"), {
        policy_id: "pol-1",
        uploaded_by: EMPLOYEE_UID,
        file_path: "policies/pol-1/new.pdf",
        file_url: "https://storage.example.com/new.pdf",
        document_type: "policy_pdf",
        file_name: "new.pdf",
      })
    );
  });

  it("employee cannot update document", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "documents", "doc-1"), { file_name: "hack.pdf" })
    );
  });

  it("admin can delete document", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(deleteDoc(doc(db, "documents", "doc-1")));
  });

  it("employee cannot delete document", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(deleteDoc(doc(db, "documents", "doc-1")));
  });
});

// ============================================================
// COUNTERS — Admin/Manager write only
// ============================================================
describe("counters collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "counters", "customer_uid"), { value: 100 });
    });
  });

  it("any authenticated user can read counter", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "counters", "customer_uid")));
  });

  it("admin can write counter", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "counters", "customer_uid"), { value: 101 })
    );
  });

  it("employee cannot write counter", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      updateDoc(doc(db, "counters", "customer_uid"), { value: 999 })
    );
  });
});

// ============================================================
// DAILY REMINDERS — Owner only
// ============================================================
describe("daily_reminders collection", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "daily_reminders", "rem-1"), {
        user_id: EMPLOYEE_UID,
        message: "Follow up with client",
        dismissed: false,
      });
    });
  });

  it("employee can read own reminder", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(getDoc(doc(db, "daily_reminders", "rem-1")));
  });

  it("other employee cannot read reminder", async () => {
    const db = getContext(EMPLOYEE2_UID).firestore();
    await assertFails(getDoc(doc(db, "daily_reminders", "rem-1")));
  });

  it("employee can create own reminder", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "daily_reminders", "rem-new"), {
        user_id: EMPLOYEE_UID,
        message: "New reminder",
        dismissed: false,
      })
    );
  });

  it("employee cannot create reminder for others", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "daily_reminders", "rem-fake"), {
        user_id: MANAGER_UID,
        message: "Fake reminder",
        dismissed: false,
      })
    );
  });

  it("employee can update own reminder", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(db, "daily_reminders", "rem-1"), { dismissed: true })
    );
  });

  it("only admin can delete reminders", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(deleteDoc(doc(db, "daily_reminders", "rem-1")));
  });
});

// ============================================================
// DATA VALIDATION — Policy create must have valid fields
// ============================================================
describe("data validation rules", () => {
  it("policy create requires valid policy_type", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      setDoc(doc(db, "policies", "pol-bad"), {
        customer_id: "cust-1",
        customer_name: "Test",
        premium_amount: 5000,
        status: "active",
        assigned_to: EMPLOYEE_UID,
        lockedForEmployee: false,
      })
    );
  });

  it("policy create requires positive premium", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      setDoc(doc(db, "policies", "pol-bad2"), {
        policy_type: "motor",
        customer_id: "cust-1",
        customer_name: "Test",
        premium_amount: -100,
        status: "active",
        assigned_to: EMPLOYEE_UID,
        lockedForEmployee: false,
      })
    );
  });

  it("user create requires valid role", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertFails(
      setDoc(doc(db, "users", "user-bad"), {
        role: "superadmin",
        branch_id: BRANCH_A,
        status: "active",
      })
    );
  });

  it("user create with valid role succeeds", async () => {
    const db = getContext(ADMIN_UID).firestore();
    await assertSucceeds(
      setDoc(doc(db, "users", "user-good"), {
        role: "employee",
        branch_id: BRANCH_A,
        status: "active",
      })
    );
  });

  it("attendance create requires date field", async () => {
    const db = getContext(EMPLOYEE_UID).firestore();
    await assertFails(
      setDoc(doc(db, "attendance", "att-bad"), {
        user_id: EMPLOYEE_UID,
        status: "present",
      })
    );
  });
});

// ============================================================
// UNAUTHENTICATED ACCESS — Denied everywhere
// ============================================================
describe("unauthenticated access denied on all collections", () => {
  const collections = [
    "users", "branches", "roles", "system_config", "customers",
    "policies", "renewals", "premiums", "commissions", "commission_rules",
    "attendance", "notifications", "documents", "campaigns",
    "audit_logs", "weekly_aggregations", "company_templates",
    "holidays", "counters", "daily_reminders",
  ];

  for (const col of collections) {
    it(`denies unauthenticated read on ${col}`, async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, col, "test-doc"), { test: true });
      });
      const db = unauthContext().firestore();
      await assertFails(getDoc(doc(db, col, "test-doc")));
    });
  }
});
