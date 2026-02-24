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
import { protect } from "@/lib/api/protect";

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

/**
 * Attempt to repair truncated JSON from Gemini.
 * Handles: unterminated strings, missing closing braces/brackets,
 * trailing commas, and partial key-value pairs.
 */
function repairJSON(raw: string): string {
  let s = raw.trim();

  // Strip markdown code fences
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (!s) return "{}";

  // Track if we're inside a string
  let inString = false;
  let escaped = false;
  const stack: string[] = [];

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === "{" || ch === "[") {
        stack.push(ch);
      } else if (ch === "}" || ch === "]") {
        stack.pop();
      }
    }
  }

  // If we're still inside a string, close it
  if (inString) {
    s += '"';
  }

  // Remove trailing commas before we close brackets
  s = s.replace(/,\s*$/, "");

  // Close any remaining open braces/brackets
  while (stack.length > 0) {
    const open = stack.pop();
    // Remove trailing comma/colon right before the closing bracket
    s = s.replace(/[,:]\s*$/, "");
    s += open === "{" ? "}" : "]";
  }

  return s;
}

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
  // Rate limit: 5 req/min — this proxies to a paid Gemini API
  const blocked = protect(req, { maxRequests: 5, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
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
    // ── SSRF protection: validate URL before fetching ──
    try {
      const parsed = new URL(body.imageUrl);
      if (parsed.protocol !== "https:") {
        return NextResponse.json(
          { error: "Only HTTPS URLs are allowed for imageUrl." },
          { status: 400 }
        );
      }
      // Block private/reserved IPs
      const host = parsed.hostname;
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        host.startsWith("172.") && (() => {
          const second = parseInt(host.split(".")[1], 10);
          return second >= 16 && second <= 31;
        })() ||
        host === "[::1]" ||
        host.endsWith(".local") ||
        host.endsWith(".internal")
      ) {
        return NextResponse.json(
          { error: "Private/internal URLs are not allowed." },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid imageUrl — must be a valid HTTPS URL." },
        { status: 400 }
      );
    }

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
    "You are an expert Indian insurance document parser specializing in ALL Indian insurers including New India Assurance, Bajaj Allianz, ICICI Lombard, HDFC Ergo, TATA AIG, LIC, Star Health, SBI General, United India, Oriental, National, Cholamandalam, Royal Sundaram, Care Health, Niva Bupa, Reliance General, Universal Sompo, Go Digit, Acko, Kotak General, Future Generali, Manipal Cigna, Shriram General, Magma HDI, Liberty General, IFFCO Tokio, etc.",
    "",
    "Extract ALL data from this insurance policy/certificate document and return it as a JSON object.",
    "Return ONLY a valid JSON object with no markdown, no code fences, no commentary.",
    "",
    "Required JSON schema (use null for any field you truly cannot find):",
    "{",
    '  "policyNumber": "string — the policy number, certificate number, cover note number, or proposal number EXACTLY as printed. Look for labels like: Policy No, Certificate No, Cover Note No, Policy Schedule No, Reference No, Certificate of Insurance No, Policy Ref No. Common formats: long numeric strings (42020031230100000123), OG-dash format (OG-24-2201-1834-00000123), slash-separated (P/141100/01/2024/000123, AVO/M/GCV/1234), D-prefix (D-12345-12345-1234567), zero-padded 16-digit (0000123456789012), spaced groups (1601 1234 1234 0000 1234)",',
    '  "policyType": "string — one of: motor, health, life, fire, marine, liability, travel, engineering. Detect from context: Motor/Vehicle/Car/Bike/Two Wheeler/Commercial Vehicle/Goods Carrying/Passenger Carrying/Private Car/Auto Secure→motor, Health/Mediclaim/Medical/Hospitalisation→health, Life/Term/Endowment/ULIP→life, Fire/Property/Dwelling/Building/Shopkeeper/Sookshma Udyam/Bharat Flexi→fire, Marine/Cargo/Hull/Transit→marine, Liability/PI/D&O/WC/Workmen→liability, Travel/Overseas→travel, Contractors All Risks/CAR/Erection All Risks/Machinery Breakdown→engineering",',
    '  "premium": "number — the TOTAL/GROSS/FINAL premium amount as a plain number (no commas). For motor policies look for: Total Premium, Gross Premium, Final Premium, Net Premium, Total Amount, Total Policy Premium, Total Premium Collected, Total Payable (in Rs), or the sum that includes OD+TP+PA+taxes. Do NOT return OD premium or TP premium alone — return the TOTAL. For other policies: Total Premium Payable, Premium Amount, Total premium (including GST). If multiple premium values exist, pick the LARGEST one (which is usually the total inclusive of GST/taxes). NOTE: The ₹ symbol may appear corrupted as â‚¹ in text extraction — treat both as rupee indicator",',
    '  "startDate": "YYYY-MM-DD — policy start/inception/commencement/risk commencement date. Look for: Period of Insurance FROM, Risk Start Date, Date of Commencement, Policy Start Date, Cover From, Effective Date, Period of cover From, FROM 00:00:00 OF. Convert ANY format (DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD-Mon-YYYY, DD-Mon-YY, YYYY-MM-DD, DD Month YYYY) to YYYY-MM-DD",',
    '  "endDate": "YYYY-MM-DD — policy end/expiry/maturity date. Look for: Period of Insurance TO, Risk End Date, Expiry Date, Policy End Date, Cover To, Valid Until, Policy expires on, midnight of. For motor policies also check: Cover Note valid till. Convert ANY format to YYYY-MM-DD",',
    '  "insurerName": "string — full insurance company name (e.g. The New India Assurance Co. Ltd., Bajaj Allianz General Insurance Co. Ltd., Universal Sompo General Insurance Co. Ltd., Go Digit General Insurance Ltd., TATA AIG General Insurance Company Limited, SBI General Insurance Company Limited)",',
    '  "sumInsured": "number — the sum insured, IDV (Insured Declared Value), total cover amount, or sum assured as a plain number (no commas). For MOTOR policies: look for IDV, Insured Declared Value, Vehicle IDV, Total IDV, or Vehicle Value. For HEALTH: Sum Insured, Cover Amount. For FIRE/PROPERTY: Total Sum Insured. For ENGINEERING: Sum Insured, Contract Value. Pick the MAIN cover amount, not sub-limits. NOTE: Indian number format uses commas differently (e.g. 12,50,000 = 1250000)",',
    '  "customerName": "string — the insured person/company/proposer FULL NAME. Remove prefixes like Mr./Mrs./Ms./M/s./Shri/Smt. Look for: Name of Insured, Policyholder Name, Proposer Name, Insured Name, Insured\'s Name, Name & Address of Insured, just \'Name\' label. IMPORTANT: Return the ACTUAL NAME value, NOT the label/heading. If the document shows \'Name: John Doe\', return \'John Doe\' NOT \'Name\'. For company policies look for M/s prefix names",',
    '  "customerPhone": "string — 10-digit Indian mobile number of the CUSTOMER (not the agent/broker/insurer). Look for: Mobile, Phone, Contact No, Cell. NOTE: Phone numbers may be partially masked (e.g. 94******86, xxxxxxxx7646, XXXXXX3337, 77**86**66) — return the masked number as-is if no unmasked version exists. If the number is fully masked (all stars/x), return null",',
    '  "customerEmail": "string — email address of the CUSTOMER/INSURED person. IMPORTANT: Do NOT return the insurer/company email (e.g. @newindia.co.in, @bajajallianz.co.in, @icicilombard.com, @hdfcergo.com, @tataaig.com, @tataaig.co.in, @starhealth.in, @sbiinsurance.com, @sbigeneral.in, @universalsompo.com, @godigit.com, @digit.in, @aborig.in). Only return the customer\'s personal/business email. If only the insurer email is visible, return null. NOTE: Email may be partially masked (e.g. sup***@gmail.com) — return masked version as-is",',
    '  "customerAddress": "string — full street/postal address of the insured. Look for: Address, Communication Address, Correspondence Address, Registered Address, Address of Insured. Remove prefixes like U/C (Under Care of). May include pincode embedded with city (e.g. DEHRADUN-248001)",',
    '  "customerCity": "string — city/town/district name. Extract from address if not a separate field. Common in format: CITY, STATE, PINCODE or CITY-PINCODE",',
    '  "customerState": "string — Indian state/UT name (full name, e.g. Uttar Pradesh, not UP; Maharashtra, not MH; Uttarakhand, not UK)",',
    '  "customerPincode": "string — 6-digit Indian pincode. May be embedded in city/address (e.g. DEHRADUN-248001). Extract just the 6-digit code",',
    '  "paymentFrequency": "string — one of: annual, semi-annual, quarterly, monthly, single. Default to \'annual\' for motor (usually 1-year policies). Look for: Mode of Payment, Premium Frequency, Payment Mode",',
    '  "rawText": "string — complete extracted raw text from ALL pages of the document preserving layout and structure. Include EVERY word, number, date, and reference visible in the document"',
    "}",
    "",
    "CRITICAL RULES:",
    "- Read EVERY PAGE of the document thoroughly before responding",
    "- For dates: Convert ANY format (DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/Mon/YYYY, DD-Mon-YYYY, DD-Mon-YY, DD Month YYYY, YYYY-MM-DD) to YYYY-MM-DD. For 2-digit years: assume 2000s (e.g. 31-Dec-25 → 2025-12-31)",
    "- For amounts: Convert Indian number format (e.g. 52,72,60,899 or ₹1,00,000.50 or â‚¹50,000 or Rs.50000/- or `50,000) to plain numbers without commas. The â‚¹ character is a corrupted ₹ (rupee sign)",
    "- Return the ACTUAL VALUES from the document, never return field labels/headings as values",
    "- If the document is a motor policy, the IDV is the sum insured",
    "- If premium has multiple components (OD Premium + TP Premium + PA Cover + GST/Tax), return the GRAND TOTAL",
    "- For period of insurance shown as a range (e.g. '15/01/2026 to 14/01/2027' or 'FROM 00:00:00 OF 15/01/2026 TO midnight of 14/01/2027'), split into startDate and endDate",
    "- Look in policy schedules, cover note tables, and ALL sections of the document",
    "- If a field appears in a table/grid layout, read the corresponding VALUE cell not the HEADER cell",
    "- For IDV/sum insured in motor policies: if there is a table with vehicle-wise IDV values plus a Total IDV row, use the Total IDV",
    "- The rawText field MUST contain the full OCR text — every character from the document",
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
      maxOutputTokens: 65536,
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
    // 1st attempt — clean & parse directly
    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    try {
      const structured = JSON.parse(cleaned);
      return NextResponse.json({ text: structured.rawText || text, structured });
    } catch {
      // 2nd attempt — repair truncated JSON and retry
      try {
        const repaired = repairJSON(text);
        const structured = JSON.parse(repaired);
        console.warn("[Gemini] Parsed structured JSON after repair (response was truncated)");
        return NextResponse.json({ text: structured.rawText || text, structured });
      } catch (repairErr) {
        console.warn("[Gemini] Failed to parse structured JSON even after repair, returning raw text", repairErr);
        return NextResponse.json({ text });
      }
    }
  }

  return NextResponse.json({ text });
}
