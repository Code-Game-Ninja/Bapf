/**
 * Tests for GET /api/search route
 *
 * The search route now uses:
 *   1. Prefix queries: collection("x").where(...).select(...).limit(...).get()
 *   2. Fallback scan:  collection("x").select(...).limit(...).get()
 *
 * We mock the collection() method to return a chainable query builder
 * that ultimately resolves with the supplied docs.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Firebase Admin
const mockVerifyIdToken = vi.fn();

/**
 * Create a chainable Firestore query mock.
 * Supports: .where().select().limit().get() in any order.
 */
function chainableMock(docs: Array<{ id: string; data: () => Record<string, unknown> }>) {
  const snap = { docs };
  const chain: Record<string, unknown> = {};
  chain.where = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.get = vi.fn().mockResolvedValue(snap);
  return chain;
}

/** Empty chainable mock (no docs) */
function emptyChain() {
  return chainableMock([]);
}

/**
 * Build a mock `getAdminDb` that returns different docs per collection.
 * Prefix queries (with .where()) always return empty; fallback scan returns the supplied docs.
 * This simulates the route's behavior: prefix queries find nothing → fallback scan catches matches.
 */
function buildDbMock(
  customerDocs: Array<{ id: string; data: () => Record<string, unknown> }> = [],
  policyDocs: Array<{ id: string; data: () => Record<string, unknown> }> = []
) {
  return () => ({
    collection: vi.fn().mockImplementation((name: string) => {
      if (name === "customers") {
        // Each call to collection("customers") returns a fresh chain.
        // Prefix queries (where-based) return empty; fallback returns full docs.
        let callCount = 0;
        const colObj: Record<string, unknown> = {};
        colObj.where = vi.fn().mockReturnValue(emptyChain());
        colObj.select = vi.fn().mockImplementation(() => {
          // This is the fallback path (no .where() before .select())
          return chainableMock(customerDocs);
        });
        colObj.limit = vi.fn().mockReturnValue(chainableMock(customerDocs));
        colObj.get = vi.fn().mockResolvedValue({ docs: customerDocs });
        return colObj;
      }
      if (name === "policies") {
        const colObj: Record<string, unknown> = {};
        colObj.where = vi.fn().mockReturnValue(emptyChain());
        colObj.select = vi.fn().mockImplementation(() => {
          return chainableMock(policyDocs);
        });
        colObj.limit = vi.fn().mockReturnValue(chainableMock(policyDocs));
        colObj.get = vi.fn().mockResolvedValue({ docs: policyDocs });
        return colObj;
      }
      return emptyChain();
    }),
  });
}

let mockGetAdminDb = buildDbMock();

vi.mock("@/lib/firebase/admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: mockVerifyIdToken,
  }),
  getAdminDb: () => mockGetAdminDb(),
}));

vi.mock("@/lib/security/rate-limiter", () => ({
  rateLimit: () => null, // no rate limiting in tests
}));

// Import after mocks
import { GET } from "@/app/api/search/route";
import { NextRequest } from "next/server";

function makeRequest(query: string, token = "valid-token") {
  const url = `http://localhost:3000/api/search?q=${encodeURIComponent(query)}`;
  return new NextRequest(url, {
    headers: {
      authorization: `Bearer ${token}`,
    },
  });
}

describe("GET /api/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyIdToken.mockResolvedValue({ uid: "test-user" });
    mockGetAdminDb = buildDbMock(); // reset to empty
  });

  it("returns 401 without auth header", async () => {
    const req = new NextRequest("http://localhost:3000/api/search?q=test");
    const res = await GET(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain("Authorization");
  });

  it("returns 401 with invalid token", async () => {
    mockVerifyIdToken.mockRejectedValue(new Error("Invalid token"));
    const req = makeRequest("test");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 if query is too short", async () => {
    const req = makeRequest("a");
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("2 characters");
  });

  it("returns matching customers and policies", async () => {
    const customerDocs = [
      {
        id: "cust1",
        data: () => ({ name: "Vikram Singh", email: "vikram@test.com", phone: "9876543210", uid: "C-0001" }),
      },
      {
        id: "cust2",
        data: () => ({ name: "Priya Patel", email: "priya@test.com", phone: "9876543211", uid: "C-0002" }),
      },
    ];
    const policyDocs = [
      {
        id: "pol1",
        data: () => ({ policy_number: "MOTOR-2026-0001", customer_name: "Vikram Singh", policy_type: "motor", insurer_name: "Bajaj Allianz" }),
      },
    ];

    mockGetAdminDb = buildDbMock(customerDocs, policyDocs);

    const req = makeRequest("vikram");
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.results).toHaveLength(2); // 1 customer + 1 policy
    const types = body.results.map((r: { type: string }) => r.type);
    expect(types).toContain("customer");
    expect(types).toContain("policy");
  });

  it("ranks exact matches higher than partial", async () => {
    const customerDocs = [
      { id: "c1", data: () => ({ name: "Motor Parts", email: "", phone: "", uid: "C-0010" }) },
      { id: "c2", data: () => ({ name: "This has motor in it", email: "", phone: "", uid: "C-0011" }) },
    ];

    mockGetAdminDb = buildDbMock(customerDocs, []);

    const req = makeRequest("motor parts");
    const res = await GET(req);
    const body = await res.json();
    expect(body.results[0].score).toBeGreaterThanOrEqual(body.results[1]?.score || 0);
  });

  it("returns empty results for no matches", async () => {
    mockGetAdminDb = buildDbMock([], []);

    const req = makeRequest("nonexistent");
    const res = await GET(req);
    const body = await res.json();
    expect(body.results).toHaveLength(0);
    expect(body.total).toBe(0);
  });

  it("respects limit parameter", async () => {
    const docs = Array.from({ length: 20 }, (_, i) => ({
      id: `c${i}`,
      data: () => ({ name: `Test Customer ${i}`, email: "", phone: "", uid: `C-${i}` }),
    }));

    mockGetAdminDb = buildDbMock(docs, []);

    const url = "http://localhost:3000/api/search?q=test&limit=3";
    const req = new NextRequest(url, {
      headers: { authorization: "Bearer valid-token" },
    });
    const res = await GET(req);
    const body = await res.json();
    expect(body.results.length).toBeLessThanOrEqual(3);
  });
});
