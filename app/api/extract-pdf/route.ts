/**
 * POST /api/extract-pdf
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side proxy to the external PDF text-extractor API.
 * Avoids CORS issues by making the external call from the server.
 *
 * Request: multipart/form-data with a "file" field (PDF)
 * Response: { text: string } — raw extracted text
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { protect } from "@/lib/api/protect";

const EXTERNAL_API_URL =
  "https://pdf-extractor-pi-eight.vercel.app/api/upload";

export async function POST(req: NextRequest) {
  // Rate limit: 10 req/min
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  // Auth check
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  try {
    // Read the multipart form data from the incoming request
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "No file provided. Send a PDF as multipart/form-data with key 'file'." },
        { status: 400 }
      );
    }

    // Forward the file to the external API
    // The external API expects the field name "pdf" (multer config)
    const externalForm = new FormData();
    externalForm.append("pdf", file);

    const externalRes = await fetch(EXTERNAL_API_URL, {
      method: "POST",
      body: externalForm,
      signal: AbortSignal.timeout(60_000), // 60s timeout for OCR processing
    });

    if (!externalRes.ok) {
      const errText = await externalRes.text().catch(() => "");
      return NextResponse.json(
        {
          error: `External PDF extractor returned ${externalRes.status}`,
          detail: errText || externalRes.statusText,
        },
        { status: 502 }
      );
    }

    const data = await externalRes.json();

    // The external API returns:
    // { success, data: { combinedText, structuredData: { policyDetails, customerDetails }, ... } }
    const text =
      typeof data === "string"
        ? data
        : data.data?.combinedText || data.data?.text || data.text || data.content || data.result || "";

    // Pass through Gemini-extracted structured data if available
    const structuredData = data.data?.structuredData || null;

    return NextResponse.json({ text, structuredData });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[extract-pdf] Error:", message);
    return NextResponse.json(
      { error: "Failed to extract PDF text", detail: message },
      { status: 500 }
    );
  }
}
