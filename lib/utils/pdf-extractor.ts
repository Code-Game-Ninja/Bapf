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
  "Bajaj Allianz": [/bajaj\s*allianz/i, /bajaj\s*general/i],
  "ICICI Lombard": [/icici\s*lombard/i],
  "HDFC Ergo": [/hdfc\s*ergo/i],
  "TATA AIG": [/tata\s*aig/i],
  "LIC": [/life\s*insurance\s*corporation/i, /\blic\b/i],
  "New India Assurance": [/new\s*india\s*assurance/i, /\bniacl\b/i],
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
};

const POLICY_TYPE_PATTERNS: Record<string, RegExp[]> = {
  motor: [/motor/i, /vehicle/i, /car\s*insurance/i, /two\s*wheeler/i, /automobile/i, /comprehensive.*motor/i],
  health: [/health/i, /mediclaim/i, /medical/i, /hospitali[sz]ation/i, /critical\s*illness/i],
  life: [/life\s*insurance/i, /term\s*plan/i, /endowment/i, /ulip/i, /whole\s*life/i],
  fire: [/fire/i, /property/i, /building\s*insurance/i, /standard\s*fire/i],
  marine: [/marine/i, /cargo/i, /hull/i, /inland\s*transit/i],
  liability: [/liability/i, /professional\s*indemnity/i, /directors.*officers/i, /d&o/i],
  travel: [/travel/i, /overseas/i, /trip\s*insurance/i],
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
  const validTypes = ["motor", "health", "life", "fire", "marine", "liability", "travel"];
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
  let insurerName: string | null = null;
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
  confidenceFactors++;

  // ---- Policy Type Detection ----
  let policyType: string | null = null;
  for (const [type, patterns] of Object.entries(POLICY_TYPE_PATTERNS)) {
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
    /policy\s*(?:no|number|#)\s*[:\-]?\s*([A-Z0-9\-\/]+)/i,
    /certificate\s*(?:no|number)\s*[:\-]?\s*([A-Z0-9\-\/]+)/i,
    /(?:policy|certificate)\s*[:\-]\s*([A-Z0-9\-\/]{6,25})/i,
    /([A-Z]{2,4}[\-\/]\d{2,4}[\-\/]\d{4,10}[\-\/]?\d{0,6})/,
  ];
  for (const pattern of policyNumPatterns) {
    const match = text.match(pattern);
    if (match) {
      policyNumber = match[1].trim();
      confidence += 0.15;
      break;
    }
  }
  confidenceFactors++;

  // ---- Premium Amount ----
  let premium: number | null = null;
  const premiumPatterns = [
    /(?:total|net|gross)\s*premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    /premium\s*(?:amount|payable)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    /premium\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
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
    /sum\s*(?:insured|assured)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    /(?:idv|insured\s*declared\s*value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
    /cover\s*(?:amount|value)\s*[:\-]?\s*(?:rs\.?\s*|₹\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const pattern of siPatterns) {
    const match = text.match(pattern);
    if (match) {
      sumInsured = parseIndianNumber(match[1]);
      if (sumInsured && sumInsured > 0) break;
    }
  }

  // ---- Dates ----
  let startDate: string | null = null;
  let endDate: string | null = null;

  const datePatterns = [
    // "Period of Insurance: from DD/MM/YYYY to DD/MM/YYYY"
    /period\s*(?:of\s*)?insurance\s*[:\-]?\s*(?:from\s*)?(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s*(?:to|[-–])\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    // "Policy Period: DD/MM/YYYY to DD/MM/YYYY"
    /policy\s*period\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s*(?:to|[-–])\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    // "From: DD-Mon-YYYY To: DD-Mon-YYYY"
    /from\s*[:\-]?\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})\s*to\s*[:\-]?\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})/i,
    // "Commencement Date: ... Expiry Date: ..."
    /(?:start|commencement|inception)\s*date\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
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
      /(?:expiry|end|maturity)\s*date\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
      /(?:expiry|end|maturity)\s*date\s*[:\-]?\s*(\d{1,2}[\/\-\s]\w{3,9}[\/\-\s,]\d{4})/i,
    ];
    for (const pattern of endPatterns) {
      const match = text.match(pattern);
      if (match) {
        endDate = parseDate(match[1]);
        if (endDate) break;
      }
    }
  }
  confidenceFactors++;

  // ---- Customer Name ----
  let customerName: string | null = null;
  const namePatterns = [
    /(?:insured|policyholder|proposer)\s*(?:name)?\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?|m\/s\.?)?\s*([A-Z][a-zA-Z\s]{2,40})/i,
    /name\s*of\s*(?:the\s*)?(?:insured|policyholder|proposer)\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?)?\s*([A-Z][a-zA-Z\s]{2,40})/i,
    /(?:assured|member)\s*name\s*[:\-]?\s*(?:mr\.?|mrs\.?|ms\.?)?\s*([A-Z][a-zA-Z\s]{2,40})/i,
  ];
  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match) {
      customerName = match[1].trim().replace(/\s+/g, " ");
      if (customerName.length > 2) {
        confidence += 0.1;
        break;
      }
    }
  }
  confidenceFactors++;

  // ---- Customer Phone ----
  let customerPhone: string | null = null;
  const phonePatterns = [
    /(?:mobile|phone|contact|cell)\s*(?:no\.?|number)?\s*[:\-]?\s*\+?91?\s*(\d{10})/i,
    /(?:mob|tel|ph)\s*[:\-]?\s*\+?91?\s*(\d{10})/i,
  ];
  for (const pattern of phonePatterns) {
    const match = text.match(pattern);
    if (match) {
      customerPhone = match[1];
      break;
    }
  }

  // ---- Customer Email ----
  let customerEmail: string | null = null;
  const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
  if (emailMatch) {
    customerEmail = emailMatch[0].toLowerCase();
  }

  // ---- Customer Address ----
  let customerAddress: string | null = null;
  const addrPatterns = [
    /(?:address|residence|communication\s*address)\s*[:\-]?\s*(.{10,120}?)(?:\n|pin|$)/i,
  ];
  for (const pattern of addrPatterns) {
    const match = text.match(pattern);
    if (match) {
      customerAddress = match[1].trim().replace(/\s+/g, " ");
      break;
    }
  }

  // ---- Customer City ----
  let customerCity: string | null = null;
  const cityPatterns = [
    /(?:city|town|district)\s*[:\-]?\s*([A-Z][a-zA-Z\s]{2,30})/i,
    /(?:place|location)\s*[:\-]?\s*([A-Z][a-zA-Z\s]{2,30})/i,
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
