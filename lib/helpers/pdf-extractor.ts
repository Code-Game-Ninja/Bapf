/**
 * Policy Data Extractor — Google Gemini AI + Indian Insurer Intelligence
 *
 * Uses Google Gemini API to extract text from ANY file type:
 * - PDFs (digital & scanned, all pages)
 * - Images (JPG, PNG, WEBP, BMP, TIFF, GIF, HEIC)
 * - Photos of physical documents
 * - Plain text / CSV files
 *
 * Then applies pattern matching for Indian insurers to extract structured data.
 *
 * Supported Insurers:
 * - Bajaj Allianz, ICICI Lombard, HDFC Ergo, TATA AIG, LIC
 * - New India Assurance, Star Health, SBI General, Reliance General
 * - United India, Oriental Insurance, National Insurance, and more
 *
 * Features:
 * - Gemini AI multimodal OCR for any document type
 * - Indian number format parsing (e.g., 52,72,60,899)
 * - Multiple date format support (DD/MM/YYYY, DD-Mon-YYYY, etc.)
 * - Confidence scoring
 */

import { auth } from "@/lib/firebase/client";

// Supported MIME types for Gemini-based extraction
export const SUPPORTED_EXTRACT_TYPES = [
  // Documents
  "application/pdf",
  // Images — all formats Gemini supports
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/tiff",
  "image/gif",
  "image/heic",
  "image/heif",
  // Plain text
  "text/plain",
  "text/csv",
];

export function isSupportedFileType(mimeType: string): boolean {
  return SUPPORTED_EXTRACT_TYPES.includes(mimeType);
}

// ---- Types ----

export interface ExtractedPolicyData {
  policyNumber: string | null;
  policyType: string | null;
  premium: number | null;
  startDate: string | null; // ISO string
  endDate: string | null; // ISO string
  insurerName: string | null;
  sumInsured: number | null;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  customerAddress: string | null;
  customerCity: string | null;
  customerState: string | null;
  customerPincode: string | null;
  paymentFrequency: string | null;
  confidence: number; // 0-1
  rawText: string;
}

// ---- Insurer Patterns ----

const INSURER_PATTERNS: Record<string, RegExp[]> = {
  "Bajaj Allianz": [/bajaj\s*allianz/i, /bajaj\s*general\s*insurance/i, /bajaj\s*general/i],
  "ICICI Lombard": [/icici\s*lombard/i],
  "HDFC Ergo": [/hdfc\s*ergo/i],
  "TATA AIG": [/tata\s*aig/i],
  "LIC": [/life\s*insurance\s*corporation/i, /\blic\b/i],
  "New India Assurance": [/new\s*india\s*assurance/i, /\bniacl\b/i, /nia\.\d+@newindia/i],
  "Star Health": [/star\s*health/i, /star\s*allied/i],
  "SBI General": [/sbi\s*general/i],
  "Reliance General": [/reliance\s*general/i],
  "United India": [/united\s*india\s*insurance/i],
  "Oriental Insurance": [/oriental\s*insurance/i],
  "National Insurance": [/national\s*insurance/i],
  "Cholamandalam MS": [/cholamandalam/i, /chola\s*ms/i],
  "Royal Sundaram": [/royal\s*sundaram/i],
  "Care Health": [/care\s*health/i],
  "Niva Bupa": [/niva\s*bupa/i, /max\s*bupa/i],
  "Universal Sompo": [/universal\s*sompo/i, /\busgi\b/i],
  "Go Digit": [/go\s*digit/i, /digit\s*general\s*insurance/i, /\bgodigit\b/i],
  "Acko": [/acko\s*general/i, /\backo\b/i],
  "Kotak General": [/kotak\s*general/i, /kotak\s*mahindra\s*general/i],
  "Future Generali": [/future\s*generali/i],
  "Manipal Cigna": [/manipal\s*cigna/i],
  "Shriram General": [/shriram\s*general/i, /shriram\s*gi/i],
  "Magma HDI": [/magma\s*hdi/i, /magma\s*general/i],
  "Liberty General": [/liberty\s*general/i, /liberty\s*insurance/i],
  "IFFCO Tokio": [/iffco\s*tokio/i],
};

const POLICY_TYPE_PATTERNS: Record<string, RegExp[]> = {
  motor: [
    /motor\s*(?:insurance|policy|vehicle)/i, /motor\s*(?:own\s*damage|od)/i,
    /vehicle\s+insurance/i, /vehicle\s+policy/i,
    /car\s*(?:insurance|package|policy)/i,
    /two\s*wheeler/i, /automobile\s*(?:insurance|policy)/i, /comprehensive.*motor/i,
    /goods\s*carrying/i, /passenger\s*carrying/i, /commercial\s*vehicle/i,
    /private\s*car\s*(?:package|policy)/i, /auto\s*secure/i,
    /\btp\s*premium/i, /\bod\s*premium/i,
  ],
  health: [/health\s*(?:insurance|policy)/i, /mediclaim/i, /medical\s*(?:insurance|policy)/i, /hospitali[sz]ation\s*(?:insurance|policy)/i, /critical\s*illness/i],
  life: [/life\s*insurance/i, /term\s*plan/i, /endowment/i, /ulip/i, /whole\s*life/i],
  fire: [
    /(?:standard\s*)?fire\s*(?:insurance|policy)/i, /property\s*(?:insurance|policy)/i, /building\s*insurance/i,
    /fire\s*(?:&|and)\s*(?:special\s*)?perils?/i, /shopkeeper\s*(?:insurance|policy)/i, /dwelling\s*(?:insurance|policy)/i,
    /sookshma\s*udyam/i, /flexi\s*sookshma/i, /bharat\s*flexi/i,
    /fire\s*products?\s*[-–]?\s*exclusions?/i,
  ],
  marine: [/marine/i, /cargo/i, /hull/i, /inland\s*transit/i],
  liability: [/(?:general|public|product|employers?)\s*liability\s*(?:insurance|policy)/i, /professional\s*indemnity/i, /directors.*officers/i, /d&o\s*(?:insurance|policy)/i, /workmen\s*compensation\s*(?:insurance|policy)/i],
  travel: [/travel\s*(?:insurance|policy)/i, /overseas\s*(?:mediclaim|insurance|travel)/i, /trip\s*insurance/i],
  engineering: [
    /contractors?\s*all\s*risks?\s*(?:insurance|policy)?/i,
    /erection\s*all\s*risks?/i, /machinery\s*(?:breakdown|insurance)\s*(?:policy)?/i,
    /boiler\s*(?:insurance|policy)/i, /electronic\s*equipment\s*(?:insurance|policy)/i,
  ],
};

// ---- Number Parsing ----

/**
 * Parse Indian comma-format numbers: 52,72,60,899 → 527260899
 * Also handles: 1,00,000 → 100000, Rs. 5,000.50 → 5000.50
 */
export function parseIndianNumber(str: string): number | null {
  if (!str) return null;

  // Remove currency symbols, "Rs.", "INR", spaces
  let cleaned = str
    .replace(/[₹$]/g, "")
    .replace(/rs\.?\s*/gi, "")
    .replace(/inr\s*/gi, "")
    .replace(/\s/g, "")
    .trim();

  if (!cleaned) return null;

  // Check if has decimal
  const decimalMatch = cleaned.match(/^([\d,]+)\.(\d{1,2})$/);
  if (decimalMatch) {
    const intPart = decimalMatch[1].replace(/,/g, "");
    const decPart = decimalMatch[2];
    const result = parseFloat(`${intPart}.${decPart}`);
    return isNaN(result) ? null : result;
  }

  // Remove all commas and parse
  cleaned = cleaned.replace(/,/g, "");
  const result = parseFloat(cleaned);
  return isNaN(result) ? null : result;
}

/**
 * Parse various Indian date formats:
 * - DD/MM/YYYY, DD-MM-YYYY
 * - DD/Mon/YYYY, DD-Mon-YYYY (e.g., 15-Jan-2026)
 * - YYYY-MM-DD (ISO)
 * - DD Month YYYY (e.g., 15 January 2026)
 *
 * Returns ISO date string (YYYY-MM-DD) or null
 */
export function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;
  const s = dateStr.trim();

  const months: Record<string, number> = {
    jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2,
    apr: 3, april: 3, may: 4, jun: 5, june: 5,
    jul: 6, july: 6, aug: 7, august: 7, sep: 8, september: 8,
    oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
  };

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const date = new Date(+y, +m - 1, +d);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split("T")[0];
    }
  }

  // DD-Mon-YYYY or DD/Mon/YYYY
  const dMonY = s.match(/^(\d{1,2})[\/\-\s](\w{3,9})[\/\-\s,](\d{4})$/);
  if (dMonY) {
    const [, d, mon, y] = dMonY;
    const monthIdx = months[mon.toLowerCase()];
    if (monthIdx !== undefined) {
      const date = new Date(+y, monthIdx, +d);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split("T")[0];
      }
    }
  }

  // DD-Mon-YY (2-digit year) e.g. "31-Dec-25" → 2025-12-31
  const dMonYY = s.match(/^(\d{1,2})[\/\-\s](\w{3,9})[\/\-\s,](\d{2})$/);
  if (dMonYY) {
    const [, d, mon, yy] = dMonYY;
    const monthIdx = months[mon.toLowerCase()];
    if (monthIdx !== undefined) {
      const fullYear = +yy >= 50 ? 1900 + +yy : 2000 + +yy;
      const date = new Date(fullYear, monthIdx, +d);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split("T")[0];
      }
    }
  }

  // YYYY-MM-DD (ISO)
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const date = new Date(s);
    if (!isNaN(date.getTime())) return s;
  }

  // DD Month YYYY
  const dFullMonY = s.match(/^(\d{1,2})\s+(\w+)\s+(\d{4})$/);
  if (dFullMonY) {
    const [, d, mon, y] = dFullMonY;
    const monthIdx = months[mon.toLowerCase()];
    if (monthIdx !== undefined) {
      const date = new Date(+y, monthIdx, +d);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split("T")[0];
      }
    }
  }

  return null;
}

// ---- Core Extraction ----

/**
 * Convert a File to base64-encoded string
 */
async function fileToBase64(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Extract raw text from ANY supported file using Google Cloud Vision API.
 * Supports PDFs (all pages), images (JPEG, PNG, WEBP, BMP, TIFF, GIF).
 *
 * For PDFs: uses DOCUMENT_TEXT_DETECTION with inputConfig
 * For Images: uses DOCUMENT_TEXT_DETECTION with image content
 */
export async function extractTextFromFile(file: File): Promise<string> {
  const { text } = await callVisionApi(file, "text");
  return text;
}

/**
 * Call the /api/vision endpoint with the given mode.
 * Returns { text, structured? } depending on mode.
 */
async function callVisionApi(
  file: File,
  mode: "text" | "structured"
): Promise<{ text: string; structured?: Record<string, unknown> }> {
  if (!isSupportedFileType(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}. Supported: PDF, JPEG, PNG, WEBP, BMP, TIFF, GIF`);
  }

  // Get a fresh Firebase ID token (force-refresh to avoid 401 on expired tokens)
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Unauthorized — you must be signed in to extract document data.");
  }
  const idToken = await currentUser.getIdToken(/* forceRefresh */ true);

  const base64Content = await fileToBase64(file);

  const response = await fetch("/api/vision", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      base64: base64Content,
      mimeType: file.type,
      mode,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    // Include the actual Gemini error detail so the user sees the real reason
    const detail = errorData?.detail ? ` (${errorData.detail})` : "";
    const msg = (errorData?.error ?? response.statusText) + detail;
    throw new Error(msg);
  }

  const data = await response.json();
  return { text: data.text || "", structured: data.structured };
}

/**
 * Extract structured policy data from ANY supported file.
 * Main exported function — replaces extractPolicyDataFromPdf.
 *
 * Strategy:
 * 1. Ask Gemini for structured JSON extraction (high accuracy)
 * 2. Fall back to raw-text + regex if structured extraction fails
 *
 * @param file - PDF or image file
 * @returns Structured policy data with confidence score
 */
export async function extractPolicyDataFromFile(
  file: File
): Promise<ExtractedPolicyData> {
  // ── Try structured (AI JSON) extraction first ──
  try {
    const { text: rawText, structured } = await callVisionApi(file, "structured");

    if (structured) {
      const s = structured as Record<string, unknown>;
      const result = buildFromStructured(s, rawText);
      // If AI got at least 4 fields, trust it and return directly
      const filledFields = Object.entries(result)
        .filter(([k, v]) => k !== "confidence" && k !== "rawText" && v !== null && v !== 0)
        .length;
      if (filledFields >= 4) {
        return result;
      }
      // Otherwise, enhance with regex fallback on the raw text
      return enhanceWithRegex(result, rawText);
    }

    // structured was null — API returned text only, run full regex pipeline
    return regexExtract(rawText);
  } catch {
    // If structured call fails entirely, try text-only mode + regex
    const rawText = await extractTextFromFile(file);
    return regexExtract(rawText);
  }
}

/**
 * Build ExtractedPolicyData from Gemini's structured JSON output.
 */
function buildFromStructured(
  s: Record<string, unknown>,
  rawText: string
): ExtractedPolicyData {
  const str = (v: unknown): string | null =>
    typeof v === "string" && v.trim() ? v.trim() : null;
  const num = (v: unknown): number | null => {
    if (typeof v === "number" && v > 0) return v;
    if (typeof v === "string") return parseIndianNumber(v);
    return null;
  };

  // Normalize policyType to our allowed values
  const rawType = str(s.policyType)?.toLowerCase() || null;
  const validTypes = ["motor", "health", "life", "fire", "marine", "liability", "travel", "engineering"];
  const policyType = rawType && validTypes.includes(rawType) ? rawType : null;

  // Normalize paymentFrequency
  const rawFreq = str(s.paymentFrequency)?.toLowerCase() || null;
  const validFreqs = ["annual", "semi-annual", "quarterly", "monthly", "single"];
  const paymentFrequency = rawFreq && validFreqs.includes(rawFreq) ? rawFreq : null;

  // Count non-null fields for confidence
  const fields = [
    str(s.policyNumber), policyType, num(s.premium), str(s.startDate),
    str(s.endDate), str(s.insurerName), num(s.sumInsured), str(s.customerName),
  ];
  const filled = fields.filter(Boolean).length;
  const confidence = Math.min(Math.round((filled / fields.length) * 100) / 100, 1);

  return {
    policyNumber: str(s.policyNumber),
    policyType,
    premium: num(s.premium),
    startDate: str(s.startDate),
    endDate: str(s.endDate),
    insurerName: str(s.insurerName),
    sumInsured: num(s.sumInsured),
    customerName: str(s.customerName),
    customerPhone: str(s.customerPhone),
    customerEmail: str(s.customerEmail) ? str(s.customerEmail)!.toLowerCase() : null,
    customerAddress: str(s.customerAddress),
    customerCity: str(s.customerCity),
    customerState: str(s.customerState),
    customerPincode: str(s.customerPincode),
    paymentFrequency,
    confidence,
    rawText: typeof s.rawText === "string" ? s.rawText : rawText,
  };
}

/**
 * Fill in missing fields in a partially-populated result using regex on rawText.
 */
function enhanceWithRegex(
  partial: ExtractedPolicyData,
  rawText: string
): ExtractedPolicyData {
  const regexResult = regexExtract(rawText);

  // For each field, keep the AI value if available, otherwise use regex
  return {
    policyNumber: partial.policyNumber || regexResult.policyNumber,
    policyType: partial.policyType || regexResult.policyType,
    premium: partial.premium || regexResult.premium,
    startDate: partial.startDate || regexResult.startDate,
    endDate: partial.endDate || regexResult.endDate,
    insurerName: partial.insurerName || regexResult.insurerName,
    sumInsured: partial.sumInsured || regexResult.sumInsured,
    customerName: partial.customerName || regexResult.customerName,
    customerPhone: partial.customerPhone || regexResult.customerPhone,
    customerEmail: partial.customerEmail || regexResult.customerEmail,
    customerAddress: partial.customerAddress || regexResult.customerAddress,
    customerCity: partial.customerCity || regexResult.customerCity,
    customerState: partial.customerState || regexResult.customerState,
    customerPincode: partial.customerPincode || regexResult.customerPincode,
    paymentFrequency: partial.paymentFrequency || regexResult.paymentFrequency,
    // Recalculate confidence based on how many fields are filled
    confidence: calcConfidence({
      ...partial,
      policyNumber: partial.policyNumber || regexResult.policyNumber,
      policyType: partial.policyType || regexResult.policyType,
      premium: partial.premium || regexResult.premium,
      startDate: partial.startDate || regexResult.startDate,
      endDate: partial.endDate || regexResult.endDate,
      insurerName: partial.insurerName || regexResult.insurerName,
      customerName: partial.customerName || regexResult.customerName,
    }),
    rawText: partial.rawText || rawText,
  };
}

/** Calculate confidence from how many key fields are filled */
function calcConfidence(d: Partial<ExtractedPolicyData>): number {
  const keyFields = [
    d.policyNumber, d.policyType, d.premium, d.startDate,
    d.endDate, d.insurerName, d.sumInsured, d.customerName,
  ];
  const filled = keyFields.filter(v => v !== null && v !== undefined && v !== 0).length;
  return Math.round((filled / keyFields.length) * 100) / 100;
}

/**
 * Original regex-based extraction from raw text (fallback).
 */
function regexExtract(rawText: string): ExtractedPolicyData {
  const text = rawText;
  let confidence = 0;
  let confidenceFactors = 0;

  // ---- Insurer Detection ----
  // Prioritize insurer found in the first ~2000 chars (document header),
  // because later sections may reference other insurers (previous policy, reinsurer, etc.)
  let insurerName: string | null = null;
  const headerText = text.substring(0, 2000);
  // First pass: search header only
  for (const [insurer, patterns] of Object.entries(INSURER_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(headerText)) {
        insurerName = insurer;
        confidence += 0.15;
        break;
      }
    }
    if (insurerName) break;
  }
  // Second pass: full text (fallback if not found in header)
  if (!insurerName) {
    for (const [insurer, patterns] of Object.entries(INSURER_PATTERNS)) {
      for (const pattern of patterns) {
        if (pattern.test(text)) {
          insurerName = insurer;
          confidence += 0.15;
          break;
        }
      }
      if (insurerName) break;
    }
  }
  confidenceFactors++;

  // ---- Policy Type Detection ----
  // Check specific types (engineering, fire) BEFORE generic ones (motor)
  // since motor keywords (e.g. "vehicle") appear in fire/engineering policies too
  let policyType: string | null = null;
  const typeCheckOrder = ["engineering", "fire", "marine", "motor", "liability", "life", "health", "travel"];
  for (const type of typeCheckOrder) {
    const patterns = POLICY_TYPE_PATTERNS[type];
    if (!patterns) continue;
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        policyType = type;
        confidence += 0.1;
        break;
      }
    }
    if (policyType) break;
  }
  confidenceFactors++;

  // ---- Policy Number Extraction ----
  let policyNumber: string | null = null;
  const policyNumPatterns = [
    // Standard label: "Policy No. : AVO/2315/20053671" or "Policy Number: 42010011258700000070"
    /policy\s*(?:no|number|#)\s*[:\-.]?\s*([A-Z0-9\-\/\.]{6,30})/i,
    // Certificate number
    /certificate\s*(?:no|number)\s*[:\-.]?\s*([A-Z0-9\-\/\.]{6,30})/i,
    // Cover note
    /cover\s*note\s*(?:no|number)\s*[:\-.]?\s*([A-Z0-9\-\/\.]{6,30})/i,
    // Proposal number
    /proposal\s*(?:no|number)\s*[:\-.]?\s*([A-Z0-9\-\/\.]{6,30})/i,
    // "Policy Number:" or "PolicyNumber:" (no space - PDF extraction artifact from Bajaj)
    /policy\s*number\s*[:\-]\s*([A-Z0-9\-\/\.\s]{6,30})/i,
    // Format: OG-26-1302-1801-00002652 (Bajaj dash format)
    /\b(OG[\-]\d{2}[\-]\d{4}[\-]\d{4}[\-]\d{8,11})\b/,
    // Format: AVO/2315/20053671 (Universal Sompo slash format)
    /\b([A-Z]{2,4}\/\d{4,5}\/\d{8,12})\b/,
    // New India Assurance format: long numeric (18-22 digits)
    /(?:policy\s*(?:no|number)\s*[:\-.]?\s*)(\d{18,22})/i,
    // SBI General zero-padded format: 0000000042196392 (16 digits)
    /(?:policy\s*(?:no|number)\s*[:\-.]?\s*)(0{5,}\d{8,12})/i,
    // Go Digit format: D246453460 (starts with D/letter + digits)
    /(?:policy\s*(?:no|number)\s*[:\-.]?\s*)([A-Z]\d{8,12})/i,
    // TATA AIG spaced format: 6301284018 02 00
    /(?:policy\s*(?:no|number)\s*[:\-.]?\s*)(\d{10}\s+\d{2}\s+\d{2})/i,
    // Format: P/NNNNNN/NN/NNNN/NNNNNN
    /(P\/\d{4,8}\/\d{2}\/\d{4}\/\d{4,10})/i,
    // Format with slashes: XX-YY-ZZZZ-WWWW-VVVVVVVV
    /([A-Z]{2,4}[\-\/]\d{2,4}[\-\/]\d{4,10}[\-\/]?\d{0,8})/,
    // Generic: "policy/certificate" then alphanumeric 8+ chars
    /(?:policy|certificate|ref)\s*(?:no\.?|number|#)?\s*[:\-.]?\s*([A-Z]\d{7,20})/i,
    // Bare long numeric on its own line (NIA policy numbers)
    /\b(\d{18,22})\b/,
  ];
  for (const pattern of policyNumPatterns) {
    const match = text.match(pattern);
    if (match) {
      const candidate = match[1].trim();
      // Policy number must contain at least one digit and not be a common word
      if (/\d/.test(candidate) && !/^(insured|period|name|address|date|premium|the|of|from|to)$/i.test(candidate)) {
        policyNumber = candidate;
        confidence += 0.15;
        break;
      }
    }
  }
  confidenceFactors++;

  // ---- Premium Amount ----
  let premium: number | null = null;
  const premiumPatterns = [
    // Total/gross/final premium (most specific — try first)
    /(?:total|gross|final|grand\s*total)\s*premium\s*(?:payable|amount|including\s*(?:gst|tax)|collected)?\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total Policy Premium" (TATA AIG / Universal Sompo)
    /total\s*policy\s*premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total Premium Collected" (SBI General)
    /total\s*premium\s*collected\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total Payable in Rs" (New India Motor)
    /total\s*payable\s*(?:in\s*rs|amount)?\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Final Premium ( Rupees ... )" (Bajaj - has amount in parentheses after)
    /final\s*premium\s*[:\-]?\s*(?:\(\s*rupees[^)]*\))?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total premium including GST:" (New India Fire)
    /total\s*premium\s*including\s*(?:gst|tax)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Net premium
    /net\s*premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Premium payable / amount
    /premium\s*(?:amount|payable)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Total amount / total payable (common in motor schedules)
    /total\s*(?:amount|payable)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Package premium (motor)
    /package\s*premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total (`): 6,844" (New India backtick-rupee format)
    /total\s*\([`₹]\)\s*[:\-]?\s*([\d,]+(?:\.\d{1,2})?)/i,
    // Amount with Rs./₹ immediately after "premium"
    /premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*)([\d,]+(?:\.\d{1,2})?)/i,
    // Premium followed by /- (Indian format: Rs.5000/-)
    /premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)\s*\/-/i,
    // "an amount of Rs. 53221" (SBI receipt text)
    /amount\s*of\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*)([\d,]+(?:\.\d{1,2})?)/i,
    // Base premium (Bajaj CAR format: "Base Premium 4,28,399")
    /base\s*premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Total Net Premium Payable (Excluding GST):INR 428399"
    /premium\s*payable\s*[\s\S]{0,40}?(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)([\d,]+(?:\.\d{1,2})?)/i,
    // General premium catch-all
    /premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const pattern of premiumPatterns) {
    const match = text.match(pattern);
    if (match) {
      premium = parseIndianNumber(match[1]);
      if (premium && premium > 0) {
        confidence += 0.15;
        break;
      }
    }
  }
  confidenceFactors++;

  // ---- Sum Insured ----
  let sumInsured: number | null = null;
  const siPatterns = [
    /sum\s*(?:insured|assured)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // IDV (motor-specific — Insured Declared Value)
    /(?:idv|insured\s*declared\s*value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Total IDV (SBI General, TATA AIG)
    /total\s*(?:idv|value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Vehicle value / market value
    /(?:vehicle\s*value|market\s*value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Cover amount
    /cover\s*(?:amount|value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Total SI / TSI
    /(?:total\s*(?:si|sum\s*insured)|tsi)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // Risk amount
    /risk\s*(?:amount|value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    // "Sum Insured (Rs)" label in Bajaj CAR format
    /sum\s*insured\s*\(rs\)\s*[:\-]?\s*([\d,]+(?:\.\d{1,2})?)/i,
    // "Insured\u2019s Declared Value: 1215000" (TATA AIG explicit, handles smart quotes)
    /insured(?:[\u2018\u2019's])?\s*declared\s*value\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|â‚¹\s*|inr\s*|`\s*)?([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const pattern of siPatterns) {
    const match = text.match(pattern);
    if (match) {
      sumInsured = parseIndianNumber(match[1]);
      // Validate: sum insured should be reasonable (> 1000, < 1 trillion)
      if (sumInsured && sumInsured > 0 && sumInsured < 1e12) break;
      sumInsured = null; // Reset if garbage value
    }
  }

  // ---- Dates ----
  let startDate: string | null = null;
  let endDate: string | null = null;

  const datePatterns = [
    // "Period of Insurance: from DD/MM/YYYY to DD/MM/YYYY" (handles "Midnight of:" and "To:" with colon)
    /period\s*(?:of\s*)?insurance\s*[:\-]?\s*(?:from\s*[:\-]?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hours?)?)?\s*(?:to\s*[:\-]?|[-–]|upto|midnight\s*(?:of|on)?\s*[:\-]?)\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "Period of cover DD/MM/YYYY HH:MM:SS AM to DD/MM/YYYY HH:MM:SS PM" (NIA motor)
    /period\s*of\s*cover\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?)?\s*(?:to\s*[:\-]?|[-–])\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "Policy Period: DD/MM/YYYY to DD/MM/YYYY"
    /policy\s*period\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hours?)?)?\s*(?:to\s*[:\-]?|[-–]|upto)\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "Cover Period: DD/MM/YYYY to DD/MM/YYYY"
    /cover\s*(?:period|from)\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hours?)?)?\s*(?:to\s*[:\-]?|[-–]|upto|midnight\s*(?:of|on)?\s*[:\-]?)\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "Period of Policy" with From/To on separate or same line (Go Digit)
    /period\s*of\s*policy\s*[\s\S]{0,100}?(?:from\s*[:\-]?\s*)(\d{1,2}[\-\/]\w{3,9}[\-\/]\d{4})\s*[\s\S]{0,50}?(?:to\s*[:\-]?\s*)(\d{1,2}[\-\/]\w{3,9}[\-\/]\d{4})/i,
    // "Risk Start: DD/MM/YYYY Risk End: DD/MM/YYYY"  (may be on separate lines)
    /risk\s*(?:start|commencement)\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "From: DD-Mon-YYYY To: DD-Mon-YYYY" (Bajaj format: 18-JAN-2026)
    /from\s*[:\-]?\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})\s*(?:\d{1,2}:\d{2}\s*\(?\s*(?:hrs?|hours?)?\s*\)?)?\s*(?:to\s*[:\-]?\s*)(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})/i,
    // "FROM 00:00:00 OF DD/MM/YYYY TO MIDNIGHT OF DD/MM/YYYY" (Universal Sompo) / "From :DD/MM/YYYY" (SBI)
    /from\s*[:\-]?\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:of)?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hours?)?)?\s*(?:to\s*[:\-]?\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "DD/MM/YYYY to DD/MM/YYYY" (bare date range without label)
    /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hours?)?)?\s*(?:to\s*[:\-]?|[-–]|upto)\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // "Commencement Date: DD/MM/YYYY" / "Start Date: ..."
    /(?:start|commencement|inception|effective)\s*date\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    // Date with month name: "Period: 15-Jan-2026 to 14-Jan-2027"
    /(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})\s*(?:to\s*[:\-]?|[-–]|upto|till)\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})/i,
    // YYYY-MM-DD date range (Go Digit table format)
    /(\d{4}-\d{2}-\d{2})\s*(?:to|[-–])\s*(\d{4}-\d{2}-\d{2})/i,
  ];

  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      if (match[1]) startDate = parseDate(match[1]);
      if (match[2]) endDate = parseDate(match[2]);
      if (startDate) {
        confidence += 0.1;
        break;
      }
    }
  }

  // Try separate end date pattern if not found
  if (!endDate) {
    const endPatterns = [
      /(?:expiry|end|maturity|valid\s*(?:up\s*to|till|until))\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
      /(?:expiry|end|maturity)\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})/i,
      /(?:risk\s*end|cover\s*(?:end|to|till))\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
      // "Policy Expiry Date: Midnight on 17-JAN-2027" (Bajaj)
      /policy\s*expiry\s*(?:date)?\s*[:\-]?\s*(?:midnight\s*(?:of|on)?\s*[:\-]?\s*)?(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{2,4})/i,
    ];
    for (const pattern of endPatterns) {
      const match = text.match(pattern);
      if (match) {
        endDate = parseDate(match[1]);
        if (endDate) break;
      }
    }
  }

  // Try separate start date if not found yet
  if (!startDate) {
    const startPatterns = [
      /(?:risk\s*start|cover\s*(?:start|from)|date\s*of\s*(?:commencement|inception))\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
      /(?:w\.?e\.?f\.?|with\s*effect\s*from)\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
      // "Policy Inception Date: From 00:01 O' Clock on 18-JAN-2026" (Bajaj)
      /policy\s*inception\s*date\s*[:\-]?\s*(?:from\s*)?(?:\d{1,2}:\d{2}\s*(?:o['']?\s*clock\s*)?(?:on)?\s*)?(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{2,4})/i,
      // "Inception Date: DD/MM/YYYY"
      /inception\s*date\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i,
    ];
    for (const pattern of startPatterns) {
      const match = text.match(pattern);
      if (match) {
        startDate = parseDate(match[1]);
        if (startDate) break;
      }
    }
  }
  confidenceFactors++;

  // ---- Customer Name ----
  let customerName: string | null = null;
  const namePatterns = [
    // "Insured Name: BABA ANANDESHWAR PLASTICS" or "Insured Name\nBABA..."
    /insured(?:'s)?\s*name\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "Proposer Name: SUPER HOUSE LTD" (Bajaj transcript)
    /proposer\s*(?:'s\s*)?name\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "Name of Insured: ..." or "Name & Address of Insured: ..."
    /name\s*(?:of|&)?\s*(?:the\s*)?(?:insured|policyholder|proposer|owner|assured|customer)\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "Name & Address of the Insured: RAJESH KUMAR" (common NIA format)
    /name\s*(?:&|and)\s*address\s*(?:of)?\s*(?:the\s*)?(?:insured|owner|policyholder)\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "NameandAddressofInsured:" (no spaces — PDF artifact from Bajaj Certificate)
    /nameandaddressof(?:the)?insured\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // Just "Name" followed by a person (Go Digit format)
    /(?:^|\n)\s*Name\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.]{2,50})/m,
    // "Assured/Member/Owner/Customer Name: ..."
    /(?:assured|member|owner|customer)\s*(?:'s\s*)?name\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "Insured: Mr. RAJESH KUMAR" (no explicit 'name' keyword)
    /(?:insured|proposer|policyholder)\s*[:\-]\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Za-z\s\.&\(\)]{2,60})/i,
    // "Dear SHRI BALAJI AND COMPANY" (welcome letter opening)
    /dear\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?|shri|smt\.?)?\s*([A-Z][A-Z\s\.&\(\)]{2,60})/i,
  ];
  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match) {
      let name = match[1].trim().replace(/\s+/g, " ");
      // Clean trailing noise: remove words that are clearly labels/sections, not name parts
      name = name
        .replace(/\s*(?:Customer\s*ID|Vehicle\s*Registration|Insured\s*Address|Customer|Policy|Address|Phone|Contact|Mobile|Email|GSTIN|PAN|Business\s*or\s*Profession|Business|Date|Period|Provided\s*that|Cover\s*Description|Registration\s*No|Vehicle|IDPOC|POC|Occupation|Profession)[\s\S]*$/i, '')
        .trim();
      // Also truncate at common sentence-ending patterns
      name = name.replace(/\s+(?:E|A|The|Is|Of|At|In|On|No|For|By|And|Or|To)\s*$/i, '').trim();
      if (name.length > 2 && !/^(insured|name|address|details|the|of|mr|mrs|ms)$/i.test(name)) {
        customerName = name;
        confidence += 0.1;
        break;
      }
    }
  }
  confidenceFactors++;

  // ---- Customer Phone ----
  let customerPhone: string | null = null;
  const phonePatterns = [
    // Full 10-digit phone with optional +91 prefix
    /(?:mobile|phone|contact|cell)\s*(?:no\.?|number)?\s*[:\-]?\s*\+?91[\-\s]?(\d{10})/i,
    /(?:mob|tel|ph)\s*[:\-]?\s*\+?91[\-\s]?(\d{10})/i,
    // Partially masked phones: 94******86, xxxxxxxx7646, ******1220, XXXXXX3337, 77**86**66
    /(?:mobile|phone|contact|cell|mob|tel|ph)\s*(?:no\.?|number)?\s*[:\-]?\s*\+?91[\-\s]?([\dxX\*]{10,12})/i,
    // Standalone 10-digit number near phone label (broader match)
    /(?:mobile|phone|mob)\s*[:\-]?\s*([6-9]\d{9})/i,
  ];
  for (const pattern of phonePatterns) {
    const match = text.match(pattern);
    if (match) {
      let phone = match[1].trim();
      // If phone is fully masked (all * or x), skip it
      if (/^[\*xX]+$/.test(phone)) continue;
      // Keep partially masked phones as-is (they still identify the customer)
      customerPhone = phone;
      break;
    }
  }

  // ---- Customer Email ----
  let customerEmail: string | null = null;
  // Known insurer email domains to exclude
  const INSURER_EMAIL_DOMAINS = [
    'newindia.co.in', 'niacl.com',
    'bajajallianz.co.in', 'bajajallianz.com',
    'icicilombard.com', 'icaborig.in',
    'hdfcergo.com', 'hdfcsec.com',
    'tataaig.com', 'tataaig.co.in',
    'starhealth.in', 'starhealthinsurance.com',
    'sbiinsurance.com', 'sbilife.co.in', 'sbigeneral.in',
    'orientalinsurance.co.in', 'oicl.com',
    'uiic.co.in',
    'nationalinsurance.nic.in', 'nicl.co.in',
    'royalsundaram.in', 'rsagroup.com',
    'godigit.com', 'digit.in',
    'reliancegeneral.co.in',
    'aborig.in',
    'cholams.murugappa.com', 'cholainsurance.com',
    'careinsurance.com',
    'manipalcigna.com',
    'acaborig.in',
    'futuregenerali.in',
    'aborig.com',
    'maxbupa.com', 'nivabupa.com',
    'kotakgi.com',
    'magma.co.in',
    'libertyinsurance.in',
    'shriramgi.com',
    'universalsompo.com',
    'itgi.co.in',
    'aborig.co.in',
  ];
  // Find all emails and pick the first one that is NOT an insurer domain
  const allEmails = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [];
  for (const email of allEmails) {
    const lowerEmail = email.toLowerCase();
    const domain = lowerEmail.split('@')[1];
    const isInsurerEmail = INSURER_EMAIL_DOMAINS.some(
      (d) => domain === d || domain.endsWith('.' + d)
    );
    if (!isInsurerEmail) {
      customerEmail = lowerEmail;
      break;
    }
  }

  // ---- Customer Address ----
  let customerAddress: string | null = null;
  const addrPatterns = [
    // "Communication Address: ..." / "Address: ..."
    /(?:communication\s*)?address\s*[:\-]?\s*(.{10,200}?)(?:\n|pin\s*code|pin\s*:\s*\d|email|mobile|phone|$)/i,
    // "Residence / Correspondence Address: ..."
    /(?:residence|correspondence|mailing|permanent|registered)\s*(?:\/\s*\w+)?\s*address\s*[:\-]?\s*(.{10,200}?)(?:\n|pin\s*code|pin\s*:\s*\d|email|mobile|phone|$)/i,
    // "Name & Address of the Insured: NAME\n<address>" (NIA/Bajaj format - capture after name line)
    /name\s*(?:&|and)\s*address\s*(?:of)?\s*(?:the\s*)?insured\s*[:\-]?\s*\S+[^\n]*\n\s*(.{10,200}?)(?:\n\s*\n|pin\s*code|$)/i,
    // "Address of Insured: ..." / "Insured Address: ..."
    /(?:insured|proposer)\s*(?:'s)?\s*address\s*[:\-]?\s*(.{10,200}?)(?:\n|pin\s*code|pin\s*:\s*\d|email|mobile|phone|$)/i,
    // "Address " on its own line (Go Digit, Universal Sompo)
    /(?:^|\n)\s*Address\s*[:\-]?\s*(.{10,200}?)(?:\n|pin\s*code|pin\s*:\s*\d|email|mobile|phone|$)/m,
    // "NameandAddressofInsured:" (no-space PDF artifact) — capture multi-line after name
    /nameandaddressof(?:the)?insured\s*[:\-]?\s*\S+[^\n]*\n\s*(.{10,200}?)(?:\n\s*\n|pin\s*code|$)/i,
  ];
  for (const pattern of addrPatterns) {
    const match = text.match(pattern);
    if (match) {
      customerAddress = match[1].trim().replace(/\s+/g, " ");
      // Remove leading "U/C" or "C/O" prefix common in Indian addresses
      customerAddress = customerAddress.replace(/^(?:U\/C|C\/O|S\/O|D\/O|W\/O)\s*/i, '');
      // Remove trailing punctuation or common non-address text
      customerAddress = customerAddress.replace(/[,\s]+$/g, '');
      break;
    }
  }

  // ---- Customer City ----
  let customerCity: string | null = null;
  const cityPatterns = [
    /(?:city|town|district)\s*[:\-]?\s*([A-Z][a-zA-Z\s]{2,30})/i,
    /(?:place|location|locality)\s*[:\-]?\s*([A-Z][a-zA-Z\s]{2,30})/i,
    // Try to extract city from address (common format: "..., CITY, STATE, PINCODE")
    /,\s*([A-Z][a-zA-Z\s]{2,25})\s*,\s*(?:Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Delhi|Chandigarh|Puducherry|Jammu and Kashmir|Ladakh)/i,
    // RTO/registration city pattern (common in motor policies)
    /(?:rto|registration)\s*(?:location|office|city)\s*[:\-]?\s*([A-Z][a-zA-Z\s]{2,30})/i,
  ];
  for (const pattern of cityPatterns) {
    const match = text.match(pattern);
    if (match) {
      customerCity = match[1].trim().replace(/\s+/g, " ");
      break;
    }
  }

  // ---- Customer State ----
  let customerState: string | null = null;
  const INDIAN_STATES_LIST = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
    "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
    "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
    "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh", "Delhi",
    "Dadra and Nagar Haveli and Daman and Diu",
    "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
  ];
  for (const state of INDIAN_STATES_LIST) {
    if (text.toLowerCase().includes(state.toLowerCase())) {
      customerState = state;
      break;
    }
  }

  // ---- Customer Pincode ----
  let customerPincode: string | null = null;
  const pincodePatterns = [
    /(?:pin\s*code|pincode|pin|postal\s*code|zip)\s*[:\-]?\s*(\d{6})/i,
    /\b(\d{6})\b/,
  ];
  for (const pattern of pincodePatterns) {
    const match = text.match(pattern);
    if (match) {
      const pin = match[1];
      // Validate Indian pincode range (1xxxxx - 8xxxxx)
      if (+pin[0] >= 1 && +pin[0] <= 8) {
        customerPincode = pin;
        break;
      }
    }
  }

  // ---- Payment Frequency ----
  let paymentFrequency: string | null = null;
  const freqPatterns: Record<string, RegExp[]> = {
    annual: [/annual\s*premium/i, /yearly\s*premium/i, /per\s*annum/i],
    "semi-annual": [/semi[\-\s]annual/i, /half[\-\s]yearly/i, /bi[\-\s]annual/i],
    quarterly: [/quarterly/i, /every\s*3\s*months/i, /per\s*quarter/i],
    monthly: [/monthly\s*premium/i, /per\s*month/i, /monthly\s*installment/i],
    single: [/single\s*premium/i, /one[\-\s]time/i, /lump\s*sum/i],
  };
  for (const [freq, patterns] of Object.entries(freqPatterns)) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        paymentFrequency = freq;
        break;
      }
    }
    if (paymentFrequency) break;
  }

  // ---- Final confidence ----
  const maxConfidence = confidenceFactors * 0.15;
  const normalizedConfidence = Math.min(confidence / Math.max(maxConfidence, 0.01), 1);

  return {
    policyNumber,
    policyType,
    premium,
    startDate,
    endDate,
    insurerName,
    sumInsured,
    customerName,
    customerPhone,
    customerEmail,
    customerAddress,
    customerCity,
    customerState,
    customerPincode,
    paymentFrequency,
    confidence: Math.round(normalizedConfidence * 100) / 100,
    rawText,
  };
}

/**
 * @deprecated Use extractPolicyDataFromFile instead.
 * Kept for backward compatibility.
 */
export const extractPolicyDataFromPdf = extractPolicyDataFromFile;

/**
 * @deprecated Use extractTextFromFile instead.
 * Kept for backward compatibility.
 */
export const extractTextFromPdf = extractTextFromFile;
