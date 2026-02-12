/**
 * Tests for GET /api/search route
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Firebase Admin
const mockVerifyIdToken = vi.fn();
const mockCollectionGet = vi.fn();

vi.mock("@/lib/firebase/admin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: mockVerifyIdToken,
  }),
  getAdminDb: () => ({
    collection: () => ({
      get: mockCollectionGet,
    }),
  }),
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

    // First call = customers, second call = policies
    mockCollectionGet
      .mockResolvedValueOnce({ docs: customerDocs })
      .mockResolvedValueOnce({ docs: policyDocs });

    const req = makeRequest("vikram");
    const res = await GET(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.results).toHaveLength(2); // 1 customer + 1 policy
    // Both match "vikram" — customer has exact match on name, policy has partial on customer_name
    const types = body.results.map((r: { type: string }) => r.type);
    expect(types).toContain("customer");
    expect(types).toContain("policy");
  });

  it("ranks exact matches higher than partial", async () => {
    mockCollectionGet
      .mockResolvedValueOnce({
        docs: [
          { id: "c1", data: () => ({ name: "Motor Parts", email: "", phone: "", uid: "C-0010" }) },
          { id: "c2", data: () => ({ name: "This has motor in it", email: "", phone: "", uid: "C-0011" }) },
        ],
      })
      .mockResolvedValueOnce({ docs: [] });

    const req = makeRequest("motor parts");
    const res = await GET(req);
    const body = await res.json();
    expect(body.results[0].score).toBeGreaterThanOrEqual(body.results[1]?.score || 0);
  });

  it("returns empty results for no matches", async () => {
    mockCollectionGet
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({ docs: [] });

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

    mockCollectionGet
      .mockResolvedValueOnce({ docs })
      .mockResolvedValueOnce({ docs: [] });

    const url = "http://localhost:3000/api/search?q=test&limit=3";
    const req = new NextRequest(url, {
      headers: { authorization: "Bearer valid-token" },
    });
    const res = await GET(req);
    const body = await res.json();
    expect(body.results.length).toBeLessThanOrEqual(3);
  });
});
