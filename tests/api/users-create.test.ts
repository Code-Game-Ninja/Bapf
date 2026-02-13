/**
 * Tests for POST /api/users/create route
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateUser = vi.fn();
const mockSetCustomUserClaims = vi.fn();
const mockVerifyIdToken = vi.fn();
const mockDocSet = vi.fn();

vi.mock("@/lib/firebase/admin", () => ({
  getAdminAuth: () => ({
    createUser: mockCreateUser,
    setCustomUserClaims: mockSetCustomUserClaims,
    verifyIdToken: mockVerifyIdToken,
  }),
  getAdminDb: () => ({
    collection: () => ({
      doc: () => ({
        set: mockDocSet,
      }),
    }),
  }),
}));

vi.mock("@/lib/security/rate-limiter", () => ({
  rateLimit: () => null,
}));

import { POST } from "@/app/api/users/create/route";
import { NextRequest } from "next/server";

function makeRequest(body: Record<string, unknown>, token = "valid-admin-token") {
  return new NextRequest("http://localhost:3000/api/users/create", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
}

function makeRequestNoAuth(body: Record<string, unknown>) {
  return new NextRequest("http://localhost:3000/api/users/create", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
    },
  });
}

describe("POST /api/users/create", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateUser.mockResolvedValue({ uid: "new-user-123" });
    mockDocSet.mockResolvedValue(undefined);
    mockSetCustomUserClaims.mockResolvedValue(undefined);
    // Default: valid admin token
    mockVerifyIdToken.mockResolvedValue({ uid: "admin-uid", role: "admin" });
  });

  it("returns 401 if no Bearer token is provided", async () => {
    const res = await POST(makeRequestNoAuth({ name: "Test" }));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain("Unauthorized");
  });

  it("returns 403 if caller is not admin", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "emp-uid", role: "employee" });
    const res = await POST(
      makeRequest({
        name: "Test",
        email: "test@test.com",
        password: "Password@1",
        role: "employee",
      })
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain("admin");
  });

  it("returns 400 if required fields are missing", async () => {
    const res = await POST(makeRequest({ name: "Test" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns 400 for invalid role", async () => {
    const res = await POST(
      makeRequest({
        name: "Test",
        email: "test@test.com",
        password: "Password@1",
        role: "superadmin",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("creates user successfully with valid data", async () => {
    const res = await POST(
      makeRequest({
        name: "New User",
        email: "new@test.com",
        password: "Password@123",
        role: "employee",
        phone: "9876543210",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.user.uid).toBe("new-user-123");
    expect(body.user.role).toBe("employee");

    // Verify Firebase calls
    expect(mockCreateUser).toHaveBeenCalledWith({
      email: "new@test.com",
      password: "Password@123",
      displayName: "New User",
    });
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith("new-user-123", { role: "employee" });
    expect(mockDocSet).toHaveBeenCalled();
  });

  it("returns 500 if Firebase auth fails", async () => {
    mockCreateUser.mockRejectedValue(new Error("auth/email-already-exists"));
    const res = await POST(
      makeRequest({
        name: "Test",
        email: "existing@test.com",
        password: "Password@1",
        role: "admin",
      })
    );
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toContain("auth/");
  });
});
