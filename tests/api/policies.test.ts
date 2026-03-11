/**
 * tests/api/policies.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Unit tests for:
 *   POST   /api/policies                — create policy
 *   PUT    /api/policies/[id]           — update (lock enforcement)
 *   DELETE /api/policies/[id]           — admin-only delete
 *   POST   /api/policies/[id]/lock      — toggle lock
 *   POST   /api/policies/[id]/verify    — verification log
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const {
  mockVerifyIdToken,
  mockAdd,
  mockUpdate,
  mockDelete,
  mockDocGet,
} = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
  mockAdd:    vi.fn().mockResolvedValue({ id: "new-doc-id" }),
  mockUpdate: vi.fn().mockResolvedValue(undefined),
  mockDelete: vi.fn().mockResolvedValue(undefined),
  mockDocGet: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
}));

// We need to control what .get() returns per test
let mockPolicyData: Record<string, unknown> | null = {
  id: "policy-001",
  policy_number: "MOT-2026-0001",
  policy_type: "motor",
  customer_name: "Test Customer",
  lockedForEmployee: false,
  verification_confirmed: false,
};

function makePolicyDoc(exists = true, data = mockPolicyData) {
  return {
    exists,
    id: "policy-001",
    data: () => data,
  };
}

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: {
    verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args),
  },
  adminDb: {
    collection: vi.fn().mockReturnValue({
      add:  (...args: unknown[]) => mockAdd(...args),
      doc:  vi.fn().mockReturnValue({
        get:    (...args: unknown[]) => mockDocGet(...args),
        update: (...args: unknown[]) => mockUpdate(...args),
        delete: (...args: unknown[]) => mockDelete(...args),
        set:    vi.fn().mockResolvedValue(undefined),
      }),
      where: vi.fn().mockReturnValue({
        count: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue({ data: () => ({ count: 5 }) }),
        }),
      }),
    }),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
        set: vi.fn(),
      };
      return cb(tx);
    }),
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn().mockReturnValue("__serverTimestamp__"),
  },
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d, _seconds: d.getTime() / 1000 }),
  },
}));

// Mock protect (rate limit + CSRF) so tests aren't blocked
vi.mock("@/lib/api/protect", () => ({
  protect: () => null,
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeReq(url: string, body: unknown, role = "admin") {
  mockVerifyIdToken.mockResolvedValue({ uid: "uid-1", email: "test@bpaf.com", role, branch_id: "b1" });
  return new NextRequest(`http://localhost:3000${url}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer valid-token",
    },
  });
}

function makePutReq(url: string, body: unknown, role = "admin") {
  mockVerifyIdToken.mockResolvedValue({ uid: "uid-1", email: "test@bpaf.com", role, branch_id: "b1" });
  return new NextRequest(`http://localhost:3000${url}`, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer valid-token",
    },
  });
}

function makeDeleteReq(url: string, role = "admin") {
  mockVerifyIdToken.mockResolvedValue({ uid: "uid-1", email: "test@bpaf.com", role, branch_id: "b1" });
  return new NextRequest(`http://localhost:3000${url}`, {
    method: "DELETE",
    headers: { Authorization: "Bearer valid-token" },
  });
}

// ── Imports (after mocks) ─────────────────────────────────────────────────────

import { POST as createPolicy }  from "@/app/api/policies/route";
import { PUT,  DELETE }          from "@/app/api/policies/[id]/route";
import { POST as lockPolicy }    from "@/app/api/policies/[id]/lock/route";
import { POST as verifyPolicy }  from "@/app/api/policies/[id]/verify/route";

const params = { params: Promise.resolve({ id: "policy-001" }) };

// ── POST /api/policies ────────────────────────────────────────────────────────

describe("POST /api/policies", () => {
  beforeEach(() => vi.clearAllMocks());

  const validBody = {
    policy_type:     "motor",
    customer_id:     "cust-1",
    customer_name:   "John Doe",
    start_date:      "2026-01-01",
    end_date:        "2026-12-31",
    premium_amount:  10000,
    assigned_to:     "agent-1",
    assigned_to_name: "Agent One",
    pdf_url:         "https://storage.example.com/policy.pdf",
  };

  it("returns 401 with no token", async () => {
    const req = new NextRequest("http://localhost:3000/api/policies", {
      method: "POST",
      body: JSON.stringify(validBody),
      headers: { "Content-Type": "application/json" },
    });
    mockVerifyIdToken.mockRejectedValue(new Error("No token"));
    const res = await createPolicy(req);
    expect(res.status).toBe(401);
  });

  it("admin can create policy without pdf_url", async () => {
    const { pdf_url: _, ...noPdf } = validBody;
    void _;
    const res = await createPolicy(makeReq("/api/policies", noPdf, "admin"));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBeDefined();
    expect(body.policy_number).toMatch(/^MOT-/);
  });

  it("employee without pdf_url gets 400", async () => {
    const { pdf_url: _, ...noPdf } = validBody;
    void _;
    const res = await createPolicy(makeReq("/api/policies", noPdf, "employee"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("PDF");
  });

  it("employee with pdf_url succeeds and policy is auto-locked", async () => {
    const res = await createPolicy(makeReq("/api/policies", validBody, "employee"));
    expect(res.status).toBe(201);
    // lockedForEmployee should be true for employee-created policies
    const addCall = mockAdd.mock.calls[0][0];
    expect(addCall.lockedForEmployee).toBe(true);
  });

  it("returns 400 when required field is missing", async () => {
    const { customer_name: _, ...missing } = validBody;
    void _;
    const res = await createPolicy(makeReq("/api/policies", missing, "admin"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("customer_name");
  });
});

// ── PUT /api/policies/[id] ────────────────────────────────────────────────────

describe("PUT /api/policies/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocGet.mockResolvedValue(makePolicyDoc(true, { ...mockPolicyData, lockedForEmployee: false }));
  });

  it("admin can update unlocked policy", async () => {
    const res = await PUT(makePutReq("/api/policies/policy-001", { status: "cancelled" }, "admin"), params);
    expect(res.status).toBe(200);
  });

  it("employee can update unlocked policy", async () => {
    const res = await PUT(makePutReq("/api/policies/policy-001", { remark: "Updated" }, "employee"), params);
    expect(res.status).toBe(200);
  });

  it("employee cannot update non-remark fields on locked policy", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(true, { ...mockPolicyData, lockedForEmployee: true }));
    const res = await PUT(makePutReq("/api/policies/policy-001", { premium_amount: 9999 }, "employee"), params);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain("locked");
  });

  it("employee CAN update remark on locked policy", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(true, { ...mockPolicyData, lockedForEmployee: true }));
    const res = await PUT(makePutReq("/api/policies/policy-001", { remark: "Remark only" }, "employee"), params);
    expect(res.status).toBe(200);
  });

  it("returns 404 for missing policy", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(false, null));
    const res = await PUT(makePutReq("/api/policies/missing", {}, "admin"), params);
    expect(res.status).toBe(404);
  });
});

// ── DELETE /api/policies/[id] ─────────────────────────────────────────────────

describe("DELETE /api/policies/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocGet.mockResolvedValue(makePolicyDoc());
  });

  it("admin can delete a policy", async () => {
    const res = await DELETE(makeDeleteReq("/api/policies/policy-001", "admin"), params);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.deleted).toBe(true);
  });

  it("manager cannot delete (admin-only)", async () => {
    const res = await DELETE(makeDeleteReq("/api/policies/policy-001", "manager"), params);
    expect(res.status).toBe(403);
  });

  it("employee cannot delete", async () => {
    const res = await DELETE(makeDeleteReq("/api/policies/policy-001", "employee"), params);
    expect(res.status).toBe(403);
  });

  it("returns 404 if policy does not exist", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(false, null));
    const res = await DELETE(makeDeleteReq("/api/policies/missing", "admin"), params);
    expect(res.status).toBe(404);
  });
});

// ── POST /api/policies/[id]/lock ──────────────────────────────────────────────

describe("POST /api/policies/[id]/lock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocGet.mockResolvedValue(makePolicyDoc(true, { ...mockPolicyData, lockedForEmployee: false }));
  });

  it("admin can lock a policy", async () => {
    const res = await lockPolicy(makeReq("/api/policies/policy-001/lock", { lock: true }, "admin"), params);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lockedForEmployee).toBe(true);
  });

  it("manager can unlock a policy", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(true, { ...mockPolicyData, lockedForEmployee: true }));
    const res = await lockPolicy(makeReq("/api/policies/policy-001/lock", { lock: false }, "manager"), params);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lockedForEmployee).toBe(false);
  });

  it("employee cannot call lock endpoint", async () => {
    const res = await lockPolicy(makeReq("/api/policies/policy-001/lock", {}, "employee"), params);
    expect(res.status).toBe(403);
  });

  it("toggles lock when `lock` field is omitted", async () => {
    // Currently unlocked → should become locked
    const res = await lockPolicy(makeReq("/api/policies/policy-001/lock", {}, "admin"), params);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lockedForEmployee).toBe(true);
  });
});

// ── POST /api/policies/[id]/verify ───────────────────────────────────────────

describe("POST /api/policies/[id]/verify", () => {
  const validChecks = {
    checks: {
      policyNumberCorrect: true,
      datesCorrect:        true,
      premiumCorrect:      true,
      customerCorrect:     true,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockDocGet.mockResolvedValue(makePolicyDoc());
  });

  it("returns verification log id on success", async () => {
    const res = await verifyPolicy(makeReq("/api/policies/policy-001/verify", validChecks), params);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.verified).toBe(true);
    expect(body.log_id).toBeDefined();
  });

  it("returns 422 if any check is false", async () => {
    const partial = {
      checks: { ...validChecks.checks, premiumCorrect: false },
    };
    const res = await verifyPolicy(makeReq("/api/policies/policy-001/verify", partial), params);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toContain("premiumCorrect");
  });

  it("returns 422 if checks object is missing", async () => {
    const res = await verifyPolicy(makeReq("/api/policies/policy-001/verify", {}), params);
    expect(res.status).toBe(400);
  });

  it("returns 422 if a check has a non-boolean value", async () => {
    const bad = {
      checks: { ...validChecks.checks, datesCorrect: "yes" },
    };
    const res = await verifyPolicy(makeReq("/api/policies/policy-001/verify", bad), params);
    expect(res.status).toBe(422);
  });

  it("returns 404 for unknown policy", async () => {
    mockDocGet.mockResolvedValue(makePolicyDoc(false, null));
    const res = await verifyPolicy(makeReq("/api/policies/missing/verify", validChecks), params);
    expect(res.status).toBe(404);
  });
});
