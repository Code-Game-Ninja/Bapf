/**
 * tests/security/role-enforcement.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Security Tests: Role Enforcement & Privilege Escalation Prevention
 *
 * Tests:
 *   1. Employee cannot edit a locked policy (any field except remark)
 *   2. Employee cannot call lock/unlock endpoint
 *   3. Employee cannot delete a policy
 *   4. Manager cannot delete a policy (admin-only)
 *   5. No role can bypass 401 by omitting auth header
 *   6. Spoofed role in body is ignored (role comes from token only)
 *   7. Employee cannot create a policy without PDF
 *   8. Vision route requires authentication
 *   9. Upload route rejects disallowed path prefixes
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ── Shared mocks ──────────────────────────────────────────────────────────────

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
  mockDocGet: vi.fn(),
}));

const LOCKED_POLICY = {
  id:                    "locked-001",
  policy_number:         "MOT-2026-0001",
  policy_type:           "motor",
  customer_name:         "Test Customer",
  lockedForEmployee:     true,
  verification_confirmed: false,
};

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: { verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args) },
  adminDb: {
    collection: vi.fn().mockReturnValue({
      add:  (...args: unknown[]) => mockAdd(...args),
      doc:  vi.fn().mockReturnValue({
        get:    (...args: unknown[]) => mockDocGet(...args),
        update: (...args: unknown[]) => mockUpdate(...args),
        delete: (...args: unknown[]) => mockDelete(...args),
      }),
      where: vi.fn().mockReturnValue({
        count: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue({ data: () => ({ count: 0 }) }),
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
  adminStorage: {
    bucket: vi.fn().mockReturnValue({
      name: "test-bucket",
      file: vi.fn().mockReturnValue({
        getSignedUrl: vi.fn().mockResolvedValue(["https://signed-url.example.com"]),
      }),
    }),
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn().mockReturnValue("__serverTimestamp__"),
  },
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d }),
  },
}));

// Mock protect (rate limit + CSRF) so tests aren't blocked
vi.mock("@/lib/api/protect", () => ({
  protect: () => null,
}));

// ── Import routes ─────────────────────────────────────────────────────────────

import { PUT, DELETE }         from "@/app/api/policies/[id]/route";
import { POST as lockPolicy }  from "@/app/api/policies/[id]/lock/route";
import { POST as createPolicy } from "@/app/api/policies/route";
import { POST as visionRoute } from "@/app/api/vision/route";
import { POST as uploadRoute } from "@/app/api/upload/route";

const params = { params: Promise.resolve({ id: "locked-001" }) };

// ── Helpers ───────────────────────────────────────────────────────────────────

function asRole(role: "admin" | "manager" | "employee") {
  mockVerifyIdToken.mockResolvedValue({ uid: `${role}-uid`, email: `${role}@bpaf.com`, role });
}

function req(method: "GET" | "POST" | "PUT" | "DELETE", url: string, body?: unknown) {
  return new NextRequest(`http://localhost:3000${url}`, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer real-token",
    },
  });
}

function noAuthReq(url: string, body?: unknown) {
  return new NextRequest(`http://localhost:3000${url}`, {
    method: "POST",
    body: body !== undefined ? JSON.stringify(body) : undefined,
    headers: { "Content-Type": "application/json" },
    // No Authorization header
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockDocGet.mockResolvedValue({ exists: true, id: "locked-001", data: () => LOCKED_POLICY });
});

describe("Employee cannot bypass locked policy", () => {
  it("cannot update premium_amount on locked policy", async () => {
    asRole("employee");
    const res = await PUT(req("PUT", "/api/policies/locked-001", { premium_amount: 1 }), params);
    expect(res.status).toBe(403);
  });

  it("cannot update status on locked policy", async () => {
    asRole("employee");
    const res = await PUT(req("PUT", "/api/policies/locked-001", { status: "cancelled" }), params);
    expect(res.status).toBe(403);
  });

  it("cannot update customer_name on locked policy", async () => {
    asRole("employee");
    const res = await PUT(req("PUT", "/api/policies/locked-001", { customer_name: "Hacker" }), params);
    expect(res.status).toBe(403);
  });

  it("CAN update remark on locked policy (allowed exception)", async () => {
    asRole("employee");
    const res = await PUT(req("PUT", "/api/policies/locked-001", { remark: "Requested review" }), params);
    expect(res.status).toBe(200);
  });
});

describe("Employee cannot access admin-only endpoints", () => {
  it("cannot delete a policy", async () => {
    asRole("employee");
    const res = await DELETE(req("DELETE", "/api/policies/locked-001"), params);
    expect(res.status).toBe(403);
  });

  it("cannot call lock endpoint", async () => {
    asRole("employee");
    const res = await lockPolicy(req("POST", "/api/policies/locked-001/lock", { lock: false }), params);
    expect(res.status).toBe(403);
  });
});

describe("Manager cannot perform admin-only actions", () => {
  it("manager cannot delete a policy", async () => {
    asRole("manager");
    const res = await DELETE(req("DELETE", "/api/policies/locked-001"), params);
    expect(res.status).toBe(403);
  });

  it("manager CAN call lock endpoint", async () => {
    asRole("manager");
    const res = await lockPolicy(req("POST", "/api/policies/locked-001/lock", { lock: true }), params);
    expect(res.status).toBe(200);
  });
});

describe("Auth header enforcement — all routes reject unauthenticated requests", () => {
  beforeEach(() => {
    mockVerifyIdToken.mockRejectedValue(new Error("Firebase ID token has been revoked."));
  });

  it("POST /api/policies → 401 without token", async () => {
    const res = await createPolicy(noAuthReq("/api/policies", {}));
    expect(res.status).toBe(401);
  });

  it("PUT /api/policies/[id] → 401 without token", async () => {
    const res = await PUT(noAuthReq("/api/policies/locked-001", {}), params);
    expect(res.status).toBe(401);
  });

  it("DELETE /api/policies/[id] → 401 without token", async () => {
    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/policies/locked-001", { method: "DELETE" }),
      params
    );
    expect(res.status).toBe(401);
  });

  it("POST /api/vision → 401 without token", async () => {
    const res = await visionRoute(noAuthReq("/api/vision", { imageUrl: "https://example.com/img.jpg" }));
    expect(res.status).toBe(401);
  });

  it("POST /api/upload → 401 without token", async () => {
    const res = await uploadRoute(noAuthReq("/api/upload", { path: "policies/test.pdf", mimeType: "application/pdf" }));
    expect(res.status).toBe(401);
  });
});

describe("Spoofed role in body is ignored", () => {
  it("employee claiming admin role in body cannot delete", async () => {
    // Token says employee; body includes role: "admin" — must be ignored
    asRole("employee");
    const res = await DELETE(req("DELETE", "/api/policies/locked-001", { role: "admin" }), params);
    expect(res.status).toBe(403);
  });

  it("employee claiming admin in body cannot lock", async () => {
    asRole("employee");
    const res = await lockPolicy(req("POST", "/api/policies/locked-001/lock", { lock: false, role: "admin" }), params);
    expect(res.status).toBe(403);
  });
});

describe("Employee policy creation requires PDF", () => {
  it("employee gets 400 without pdf_url", async () => {
    asRole("employee");
    const body = {
      policy_type:    "motor",
      customer_id:    "c1",
      customer_name:  "Customer",
      start_date:     "2026-01-01",
      end_date:       "2026-12-31",
      premium_amount: 5000,
      assigned_to:    "emp-uid",
      // NO pdf_url
    };
    const res = await createPolicy(req("POST", "/api/policies", body));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/pdf/i);
  });

  it("admin gets 201 without pdf_url", async () => {
    asRole("admin");
    const body = {
      policy_type:    "motor",
      customer_id:    "c1",
      customer_name:  "Customer",
      start_date:     "2026-01-01",
      end_date:       "2026-12-31",
      premium_amount: 5000,
      assigned_to:    "admin-uid",
      // NO pdf_url
    };
    const res = await createPolicy(req("POST", "/api/policies", body));
    expect(res.status).toBe(201);
  });
});

describe("Upload route path security", () => {
  it("rejects path traversal", async () => {
    asRole("admin");
    const res = await uploadRoute(
      req("POST", "/api/upload", { path: "../etc/passwd", mimeType: "application/pdf" })
    );
    expect(res.status).toBe(422);
  });

  it("rejects absolute path", async () => {
    asRole("admin");
    const res = await uploadRoute(
      req("POST", "/api/upload", { path: "/root/secrets", mimeType: "application/pdf" })
    );
    expect(res.status).toBe(422);
  });

  it("rejects unlisted prefix", async () => {
    asRole("admin");
    const res = await uploadRoute(
      req("POST", "/api/upload", { path: "system/config.pdf", mimeType: "application/pdf" })
    );
    expect(res.status).toBe(422);
  });

  it("rejects unsupported MIME type", async () => {
    asRole("admin");
    const res = await uploadRoute(
      req("POST", "/api/upload", { path: "policies/test.exe", mimeType: "application/x-msdownload" })
    );
    expect(res.status).toBe(422);
  });

  it("accepts valid path and MIME", async () => {
    asRole("admin");
    const res = await uploadRoute(
      req("POST", "/api/upload", { path: "policies/abc123.pdf", mimeType: "application/pdf", size: 500000 })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.uploadUrl).toBeDefined();
    expect(body.downloadUrl).toContain("policies/abc123.pdf");
  });
});
