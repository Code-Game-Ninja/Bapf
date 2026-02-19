/**
 * tests/api/vision.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Unit tests for POST /api/vision — Google Cloud Vision OCR proxy
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Set env var before module import so route reads it at request time
process.env.GOOGLE_VISION_API_KEY = "test-vision-key";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const { mockVerifyIdToken } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: { verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args) },
}));

// Mock global fetch (Vision API calls)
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
      "Content-Type":  "application/json",
      Authorization:   `Bearer ${token}`,
    },
  });
}

function visionResponse(text: string) {
  return {
    ok: true,
    json: async () => ({
      responses: [{ fullTextAnnotation: { text } }],
    }),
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
      body: JSON.stringify({ imageUrl: "https://example.com/img.jpg" }),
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

  it("calls Vision API with imageUrl and returns extracted text", async () => {
    mockFetch.mockResolvedValue(visionResponse("Policy No: MOT-2026-0001\nPremium: ₹12,500"));
    const res = await POST(makeReq({ imageUrl: "https://example.com/policy.jpg" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("Policy No: MOT-2026-0001\nPremium: ₹12,500");
    // Verify the Vision API was called with correct structure
    const fetchCall = mockFetch.mock.calls[0];
    expect(fetchCall[0]).toContain("vision.googleapis.com");
    const payload = JSON.parse(fetchCall[1].body);
    expect(payload.requests[0].image.source.imageUri).toBe("https://example.com/policy.jpg");
  });

  it("calls Vision API with base64 image", async () => {
    mockFetch.mockResolvedValue(visionResponse("Extracted from base64"));
    const res = await POST(makeReq({ base64: "iVBORw0KGgo=", mimeType: "image/png" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("Extracted from base64");
    const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(payload.requests[0].image.content).toBe("iVBORw0KGgo=");
  });

  it("returns empty text (not error) when Vision finds no text", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ responses: [{}] }),   // no fullTextAnnotation
    });
    const res = await POST(makeReq({ imageUrl: "https://example.com/blank.jpg" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.text).toBe("");
  });

  it("returns 502 when Vision API responds with an error", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      text: async () => "Invalid API key",
    });
    const res = await POST(makeReq({ imageUrl: "https://example.com/img.jpg" }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toContain("Vision API");
  });

  it("includes language hints for English and Hindi", async () => {
    mockFetch.mockResolvedValue(visionResponse("some text"));
    await POST(makeReq({ imageUrl: "https://example.com/img.jpg" }));
    const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(payload.requests[0].imageContext.languageHints).toContain("en");
    expect(payload.requests[0].imageContext.languageHints).toContain("hi");
  });

  it("uses DOCUMENT_TEXT_DETECTION feature type", async () => {
    mockFetch.mockResolvedValue(visionResponse("any"));
    await POST(makeReq({ imageUrl: "https://example.com/img.jpg" }));
    const payload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(payload.requests[0].features[0].type).toBe("DOCUMENT_TEXT_DETECTION");
  });
});
