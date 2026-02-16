/**
 * Server-side proxy for Google Cloud Vision API
 * Keeps the API key on the server — never exposed to browser.
 *
 * POST /api/vision
 * Body: { content: string (base64), mimeType: string }
 * Returns: { text: string }
 */

import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/security/rate-limiter";
import { csrfProtection } from "@/lib/security/csrf";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { logRequest } from "@/lib/utils/logger";

const VISION_API_KEY = process.env.GOOGLE_VISION_API_KEY || "";

/** Max base64 payload size: 20 MB (Vision API accepts up to 20 MB) */
const MAX_PAYLOAD_BYTES = 20 * 1024 * 1024;

/** Allowed mimeTypes for Vision API */
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/bmp",
  "image/webp",
  "image/tiff",
];

export async function POST(req: NextRequest) {
  const { end: logEnd } = logRequest(req);

  try {
    // Rate limit: 10 Vision API calls per minute per IP
    const limited = rateLimit(req, { maxRequests: 10, windowMs: 60_000 });
    if (limited) { logEnd(429); return limited; }

    // CSRF protection
    const csrfBlocked = csrfProtection(req);
    if (csrfBlocked) return csrfBlocked;

    // Verify auth via Firebase ID token
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const idToken = authHeader.split("Bearer ")[1];
    let decodedToken;
    try {
      decodedToken = await getAdminAuth().verifyIdToken(idToken);
    } catch {
      return NextResponse.json(
        { error: "Unauthorized — invalid or expired token" },
        { status: 401 }
      );
    }

    // Role-based access: admin and manager only (paid API — restrict to privileged roles)
    const userSnap = await getAdminDb().collection("users").doc(decodedToken.uid).get();
    const userRole = userSnap.exists ? userSnap.data()?.role : null;
    if (userRole !== "admin" && userRole !== "manager") {
      return NextResponse.json(
        { error: "Forbidden — admin or manager access required" },
        { status: 403 }
      );
    }

    if (!VISION_API_KEY) {
      return NextResponse.json(
        { error: "Vision API key not configured on server" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { content, mimeType } = body;

    if (!content || !mimeType) {
      return NextResponse.json(
        { error: "Missing content or mimeType" },
        { status: 400 }
      );
    }

    // Validate mimeType
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return NextResponse.json(
        { error: `Unsupported mimeType: ${mimeType}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    // Validate payload size (base64 string length ≈ 4/3 × raw bytes)
    const estimatedBytes = Math.ceil((content.length * 3) / 4);
    if (estimatedBytes > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: `Payload too large. Maximum size is ${MAX_PAYLOAD_BYTES / (1024 * 1024)} MB.` },
        { status: 413 }
      );
    }

    const isPdf = mimeType === "application/pdf";

    if (isPdf) {
      // PDF: use files:annotate
      const response = await fetch(
        `https://vision.googleapis.com/v1/files:annotate?key=${VISION_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                inputConfig: { mimeType: "application/pdf", content },
                features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const msg = errorData?.error?.message || response.statusText;
        if (response.status === 403 || msg.includes("has not been used") || msg.includes("disabled")) {
          return NextResponse.json(
            { error: "Google Cloud Vision API is not enabled. Please enable it in the Google Cloud Console." },
            { status: 403 }
          );
        }
        return NextResponse.json({ error: `Vision API error: ${msg}` }, { status: 502 });
      }

      const data = await response.json();
      const pages = data.responses?.[0]?.responses || [];
      const allText: string[] = [];
      for (const page of pages) {
        const fullText = page.fullTextAnnotation?.text;
        if (fullText) allText.push(fullText);
      }

      return NextResponse.json({ text: allText.join("\n\n--- Page Break ---\n\n") });
    } else {
      // Image: use images:annotate
      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${VISION_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requests: [
              {
                image: { content },
                features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const msg = errorData?.error?.message || response.statusText;
        if (response.status === 403 || msg.includes("has not been used") || msg.includes("disabled")) {
          return NextResponse.json(
            { error: "Google Cloud Vision API is not enabled. Please enable it in the Google Cloud Console." },
            { status: 403 }
          );
        }
        return NextResponse.json({ error: `Vision API error: ${msg}` }, { status: 502 });
      }

      const data = await response.json();
      const fullText = data.responses?.[0]?.fullTextAnnotation?.text;
      const partialText = data.responses?.[0]?.textAnnotations?.[0]?.description;

      return NextResponse.json({ text: fullText || partialText || "" });
    }
  } catch (err) {
    logEnd(500, { error: err instanceof Error ? err.message : "unknown" });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
