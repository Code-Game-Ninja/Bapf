/**
 * tests/api/vision.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Unit tests for POST /api/vision — Gemini API extraction proxy
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Set env var before module import
process.env.GEMINI_API_KEY = "test-gemini-key";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const { mockVerifyIdToken } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: { verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args) },
}));

// Mock protect (rate limit + CSRF) so tests aren't blocked
vi.mock("@/lib/api/protect", () => ({
  protect: () => null,
}));

// Mock global fetch (Gemini API calls + imageUrl downloads)
const mockFetch = vi.fn();
const originalFetch = global.fetch;
beforeEach(() => { global.fetch = mockFetch; });
afterEach(() => { global.fetch = originalFetch; });

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeReq(body: unknown, token = "valid-token") {
  mockVerifyIdToken.mockResolvedValue({ uid: "uid-1", email: "test@bpaf.com", role: "employee" });
  return new NextRequest("http://localhost:3000/api/vision", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
}

/**
 * Simulate a successful Gemini API response.
 * Gemini returns: { candidates: [{ content: { parts: [{ text }] } }] }
 */
function geminiResponse(text: string) {
  return {
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
  };
}

/**
 * Simulate a successful image download (for imageUrl → base64 conversion).
 */
function imageDownload(mimeType = "image/jpeg") {
  return {
    ok: true,
    arrayBuffer: async () => new ArrayBuffer(8),
    headers: new Headers({ "content-type": mimeType }),
  };
}

// ── Import (after mocks) ──────────────────────────────────────────────────────

import { POST } from "@/app/api/vision/route";

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("POST /api/vision", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 without auth token", async () => {
    mockVerifyIdToken.mockRejectedValue(new Error("No token"));
    const req = new NextRequest("http://localhost:3000/api/vision", {
      method: "POST",
      body: JSON.stringify({ base64: "aWdvcmU=", mimeType: "image/png" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 422 if neither imageUrl nor base64 provided", async () => {
    const res = await POST(makeReq({ someOtherField: "value" }));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toContain("imageUrl");
  });

  it("returns 400 for invalid JSON body", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "uid-1", email: "test@bpaf.com", role: "employee" });
    const req = new NextRequest("http://localhost:3000/api/vision", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json", Authorization: "Bearer valid-token" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("calls Gemini API with base64 and returns extracted text", async () => {
    mockFetch.mockResolvedValue(geminiResponse("Policy No: MOT-2026-0001\nPremium: ₹12,500"));
    const res = await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "image/png" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("Policy No: MOT-2026-0001\nPremium: ₹12,500");
    // Verify the Gemini API was called
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const fetchCall = mockFetch.mock.calls[0];
    expect(fetchCall[0]).toContain("generativelanguage.googleapis.com");
    expect(fetchCall[0]).toContain("generateContent");
  });

  it("calls Gemini API with imageUrl after downloading", async () => {
    // First call: download image; Second call: Gemini API
    mockFetch
      .mockResolvedValueOnce(imageDownload("image/jpeg"))
      .mockResolvedValueOnce(geminiResponse("Extracted from URL"));
    const res = await POST(makeReq({ imageUrl: "https://example.com/policy.jpg" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("Extracted from URL");
    // Two fetch calls: 1) download image  2) Gemini API
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[1][0]).toContain("generativelanguage.googleapis.com");
  });

  it("returns empty text when Gemini returns no content", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: "" }] } }] }),
    });
    const res = await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "image/png" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("");
  });

  it("returns 502 when Gemini API fails on all models", async () => {
    // All model attempts fail with non-quota error
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => '{"error":{"message":"Invalid API key"}}',
    });
    const res = await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "image/png" }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toContain("Gemini");
  });

  it("sends correct content structure for base64 input", async () => {
    mockFetch.mockResolvedValue(geminiResponse("test text"));
    await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "image/png" }));
    const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(payload.contents[0].parts[0].inline_data.mime_type).toBe("image/png");
    expect(payload.contents[0].parts[0].inline_data.data).toBe("iVBORw0KGgo=");
  });

  it("uses temperature 0 for deterministic output", async () => {
    mockFetch.mockResolvedValue(geminiResponse("text"));
    await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "application/pdf" }));
    const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(payload.generationConfig.temperature).toBe(0);
  });

  it("rejects non-HTTPS imageUrl", async () => {
    const res = await POST(makeReq({ imageUrl: "http://example.com/policy.jpg" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("HTTPS");
  });
});
