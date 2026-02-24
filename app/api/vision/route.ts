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

// Model fallback chain — tried in order until one succeeds
const GEMINI_MODELS = [
  "gemini-2.0-flash-lite",  // highest free-tier quota
  "gemini-2.0-flash",       // stable
  "gemini-2.5-flash",       // latest flash
];
const GEMINI_BASE = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

// 20 MB Gemini inline_data limit (base64 is ~33% larger than binary, so cap at 19 MB base64)
const MAX_BASE64_BYTES = 19 * 1024 * 1024;

/** Sleep helper for retry backoff */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Returns true when the error looks like a transient quota / rate-limit */
function isQuotaError(status: number, body: string): boolean {
  return (
    status === 429 ||
    (status === 503 && body.includes("quota")) ||
    body.toLowerCase().includes("quota exceeded") ||
    body.toLowerCase().includes("rate limit")
  );
}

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

  let body: { imageUrl?: string; base64?: string; mimeType?: string; mode?: "text" | "structured" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const extractionMode = body.mode || "text";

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

  // ── Build prompt based on extraction mode ──────────────────────────────────

  const structuredPrompt = [
    "You are an expert Indian insurance document parser. Extract ALL data from this insurance policy document and return it as a JSON object.",
    "Return ONLY a valid JSON object with no markdown, no code fences, no commentary.",
    "",
    "Required JSON schema (use null for any field you cannot find):",
    "{",
    '  "policyNumber": "string — policy/certificate number exactly as printed",',
    '  "policyType": "string — one of: motor, health, life, fire, marine, liability, travel",',
    '  "premium": number — total/gross/net premium amount as a plain number (no commas),',
    '  "startDate": "YYYY-MM-DD — policy start/inception/commencement date",',
    '  "endDate": "YYYY-MM-DD — policy end/expiry/maturity date",',
    '  "insurerName": "string — full insurance company name",',
    '  "sumInsured": number — sum insured / IDV / cover amount as plain number (no commas),',
    '  "customerName": "string — insured/policyholder/proposer full name (without Mr/Mrs/Ms prefix)",',
    '  "customerPhone": "string — 10-digit mobile number",',
    '  "customerEmail": "string — email address",',
    '  "customerAddress": "string — full street address",',
    '  "customerCity": "string — city/town/district",',
    '  "customerState": "string — Indian state name",',
    '  "customerPincode": "string — 6-digit pincode",',
    '  "paymentFrequency": "string — one of: annual, semi-annual, quarterly, monthly, single",',
    '  "rawText": "string — complete extracted raw text from the document preserving layout"',
    "}",
    "",
    "IMPORTANT RULES:",
    "- For dates: Convert ANY format (DD/MM/YYYY, DD-Mon-YYYY, DD Month YYYY) to YYYY-MM-DD",
    "- For amounts: Convert Indian number format (e.g. 52,72,60,899 or Rs. 1,00,000.50) to plain numbers",
    "- For policyType: Detect from context — motor/vehicle/car→motor, health/mediclaim→health, etc.",
    "- For paymentFrequency: Default to 'annual' if the document mentions yearly/annual or if not specified",
    "- Extract the FULL raw text in the rawText field — every word, number, and detail from the document",
    "- Be thorough — look through ALL pages of the document",
  ].join("\n");

  const textOnlyPrompt = [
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
  ].join(" ");

  const prompt = extractionMode === "structured" ? structuredPrompt : textOnlyPrompt;

  const geminiPayload = {
    contents: [
      {
        parts: [
          filePart,
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 8192,
      ...(extractionMode === "structured" ? { responseMimeType: "application/json" } : {}),
    },
  };

  // Try each model in the fallback chain; retry once on quota errors
  let geminiRes: Response | null = null;
  let lastErrText = "";

  outer: for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      geminiRes = await fetch(`${GEMINI_BASE(model)}?key=${geminiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiPayload),
      });

      if (geminiRes.ok) break outer;

      lastErrText = await geminiRes.text();
      console.warn(`[Gemini] model=${model} attempt=${attempt + 1} status=${geminiRes.status}`);

      if (isQuotaError(geminiRes.status, lastErrText)) {
        if (attempt === 0) {
          // Wait a moment then retry the same model once
          await sleep(2000);
          continue;
        }
        // Both attempts failed with quota error — try next model
        break;
      }

      // Non-quota error — don't retry this model
      break;
    }
  }

  if (!geminiRes || !geminiRes.ok) {
    console.error("[Gemini API error]", geminiRes?.status, lastErrText);

    // Try to extract human-readable Gemini error message
    let friendlyDetail = lastErrText;
    try {
      const errJson = JSON.parse(lastErrText);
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

  // In structured mode, parse the JSON and return structured + raw text
  if (extractionMode === "structured") {
    try {
      // Clean potential markdown code fences Gemini may still include
      const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const structured = JSON.parse(cleaned);
      return NextResponse.json({ text: structured.rawText || text, structured });
    } catch (parseErr) {
      console.warn("[Gemini] Failed to parse structured JSON, returning raw text", parseErr);
      return NextResponse.json({ text });
    }
  }

  return NextResponse.json({ text });
}
