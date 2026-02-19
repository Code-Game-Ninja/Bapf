/**
 * POST /api/vision
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side proxy to Google Gemini API for document text extraction.
 * Supports ALL file types: PDF, images (JPG/PNG/WEBP/GIF/BMP/TIFF),
 * Word documents, text files, and more.
 * Keeps the API key server-only (never exposed to the browser).
 *
 * Request body:
 *   { base64: string, mimeType?: string }  — base64-encoded file bytes
 *   { imageUrl: string }                   — publicly accessible HTTPS URL
 *
 * Response:
 *   { text: string }  — extracted text from the document
 *   { error: string } — on failure
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";

const GEMINI_MODEL = "gemini-1.5-flash";  // 1.5-flash has broadest inline_data support
const GEMINI_BASE = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// 20 MB Gemini inline_data limit (base64 is ~33% larger than binary, so cap at 19 MB base64)
const MAX_BASE64_BYTES = 19 * 1024 * 1024;

// ── POST ──────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const caller = await requireAuth(req);
  if (isAuthError(caller)) return authError(caller);

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json(
      { error: "Gemini API key not configured. Set GEMINI_API_KEY in environment variables." },
      { status: 503 }
    );
  }

  let body: { imageUrl?: string; base64?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.imageUrl && !body.base64) {
    return NextResponse.json(
      { error: "Provide either `imageUrl` or `base64` in the request body." },
      { status: 422 }
    );
  }

  // Guard: reject files that exceed Gemini inline_data limit
  if (body.base64 && body.base64.length > MAX_BASE64_BYTES) {
    const sizeMB = (body.base64.length / (1024 * 1024)).toFixed(1);
    return NextResponse.json(
      { error: `File too large for extraction (${sizeMB} MB base64). Please use a smaller file (< 14 MB).` },
      { status: 413 }
    );
  }

  // Build the file part for Gemini
  let filePart: Record<string, unknown>;

  if (body.imageUrl) {
    // Fetch the remote URL and encode as base64
    const imgRes = await fetch(body.imageUrl);
    if (!imgRes.ok) {
      return NextResponse.json({ error: "Failed to fetch imageUrl." }, { status: 400 });
    }
    const imgBuffer = await imgRes.arrayBuffer();
    const base64 = Buffer.from(imgBuffer).toString("base64");
    const mimeType = imgRes.headers.get("content-type") || "image/jpeg";
    filePart = { inline_data: { mime_type: mimeType, data: base64 } };
  } else {
    filePart = {
      inline_data: {
        mime_type: body.mimeType || "application/pdf",
        data: body.base64,
      },
    };
  }

  const geminiPayload = {
    contents: [
      {
        parts: [
          filePart,
          {
            text: [
              "Extract ALL text from this insurance document exactly as it appears.",
              "Preserve every piece of data including:",
              "- Policy number, certificate number",
              "- Insured/policyholder name, address, phone, email",
              "- Premium amounts (in Indian number format), sum insured / IDV",
              "- Policy start date, end date, period of insurance",
              "- Insurer/company name, branch, agent details",
              "- Vehicle details, health details, or any other coverage specifics",
              "- All dates, amounts, codes, and reference numbers",
              "Output ONLY the extracted text, preserving the original layout as closely as possible.",
              "Do not summarise, interpret, or add any commentary.",
            ].join(" "),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 8192,
    },
  };

  const geminiRes = await fetch(`${GEMINI_BASE}?key=${geminiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(geminiPayload),
  });

  if (!geminiRes.ok) {
    const errText = await geminiRes.text();
    console.error("[Gemini API error]", geminiRes.status, errText);

    // Try to extract human-readable Gemini error message
    let friendlyDetail = errText;
    try {
      const errJson = JSON.parse(errText);
      const msg = errJson?.error?.message ?? errJson?.error?.status;
      if (msg) friendlyDetail = msg;
    } catch { /* keep raw text */ }

    return NextResponse.json(
      { error: "Gemini API request failed.", detail: friendlyDetail },
      { status: 502 }
    );
  }

  const data = await geminiRes.json();

  // Extract text from Gemini response
  const text: string =
    data.candidates?.[0]?.content?.parts?.[0]?.text ??
    "";

  if (!text && data.candidates?.[0]?.finishReason === "SAFETY") {
    return NextResponse.json({ error: "Document blocked by safety filter." }, { status: 422 });
  }

  return NextResponse.json({ text });
}
