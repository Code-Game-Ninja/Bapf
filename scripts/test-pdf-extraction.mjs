#!/usr/bin/env node

/**
 * Test script for PDF/Image extraction via Google Cloud Vision API.
 *
 * Usage:
 *   node scripts/test-pdf-extraction.mjs <path-to-file>
 *
 * Expects NEXT_PUBLIC_GOOGLE_VISION_API_KEY in .env.local or environment.
 *
 * Supported file types: PDF, JPEG, PNG, WEBP, BMP, TIFF, GIF
 */

import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

// Load env from .env.local
const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const VISION_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_VISION_API_KEY;
if (!VISION_API_KEY) {
  console.error("❌ NEXT_PUBLIC_GOOGLE_VISION_API_KEY is not set.");
  console.error("   Set it in .env.local or pass as environment variable.");
  process.exit(1);
}

const VISION_API_URL = `https://vision.googleapis.com/v1/images:annotate?key=${VISION_API_KEY}`;

// --- MIME type detection ---
const EXT_TO_MIME = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".tiff": "image/tiff",
  ".tif": "image/tiff",
  ".gif": "image/gif",
};

// --- Indian number parser ---
function parseIndianNumber(str) {
  if (!str) return null;
  const cleaned = str.replace(/[₹,\s]/g, "").trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

// --- Date parser ---
function parseDate(dateStr) {
  if (!dateStr) return null;
  const cleaned = dateStr.trim();

  const monthMap = {
    jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
    jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
  };

  // DD/MM/YYYY or DD-MM-YYYY
  let m = cleaned.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;

  // DD-Mon-YYYY or DD Mon YYYY
  m = cleaned.match(/(\d{1,2})[/\-.\s]([A-Za-z]{3})[/\-.\s](\d{4})/);
  if (m) {
    const mon = monthMap[m[2].toLowerCase().slice(0, 3)];
    if (mon) return `${m[3]}-${mon}-${m[1].padStart(2, "0")}`;
  }

  // YYYY-MM-DD
  m = cleaned.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;

  return null;
}

// --- Indian insurer patterns ---
const INSURER_PATTERNS = [
  { pattern: /bajaj\s*allianz/i, name: "Bajaj Allianz" },
  { pattern: /icici\s*lombard/i, name: "ICICI Lombard" },
  { pattern: /hdfc\s*ergo/i, name: "HDFC Ergo" },
  { pattern: /tata\s*aig/i, name: "TATA AIG" },
  { pattern: /\blic\b/i, name: "LIC" },
  { pattern: /new\s*india\s*assurance/i, name: "New India Assurance" },
  { pattern: /star\s*health/i, name: "Star Health" },
  { pattern: /sbi\s*general/i, name: "SBI General" },
  { pattern: /reliance\s*general/i, name: "Reliance General" },
  { pattern: /united\s*india/i, name: "United India" },
  { pattern: /oriental\s*insurance/i, name: "Oriental Insurance" },
  { pattern: /national\s*insurance/i, name: "National Insurance" },
  { pattern: /cholamandalam/i, name: "Cholamandalam" },
  { pattern: /kotak\s*(mahindra)?\s*general/i, name: "Kotak General" },
  { pattern: /max\s*bupa|niva\s*bupa/i, name: "Niva Bupa" },
  { pattern: /aditya\s*birla/i, name: "Aditya Birla" },
];

// --- Policy type detection ---
const POLICY_TYPE_PATTERNS = [
  { pattern: /motor|vehicle|car|two.?wheeler|bike|automobile/i, type: "motor" },
  { pattern: /health|medical|mediclaim|hospitaliz/i, type: "health" },
  { pattern: /life|term|endowment|ulip/i, type: "life" },
  { pattern: /fire|property/i, type: "fire" },
  { pattern: /marine|cargo|hull/i, type: "marine" },
  { pattern: /travel/i, type: "travel" },
  { pattern: /liability|professional|d&o/i, type: "liability" },
];

// --- Extract text via Google Cloud Vision ---
async function extractText(filePath) {
  const ext = filePath.slice(filePath.lastIndexOf(".")).toLowerCase();
  const mime = EXT_TO_MIME[ext];
  if (!mime) {
    console.error(`❌ Unsupported file type: ${ext}`);
    console.error(`   Supported: ${Object.keys(EXT_TO_MIME).join(", ")}`);
    process.exit(1);
  }

  console.log(`📄 File: ${filePath}`);
  console.log(`📝 MIME: ${mime}`);
  console.log(`🔍 Calling Google Cloud Vision API...\n`);

  const fileBuffer = readFileSync(filePath);
  const base64 = fileBuffer.toString("base64");

  const body = {
    requests: [
      {
        image: { content: base64 },
        features: [{ type: "TEXT_DETECTION", maxResults: 1 }],
      },
    ],
  };

  const response = await fetch(VISION_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    console.error(`❌ Vision API error (${response.status}):`, err);
    process.exit(1);
  }

  const data = await response.json();
  const annotation = data.responses?.[0]?.fullTextAnnotation;

  if (!annotation?.text) {
    console.warn("⚠️  Vision API returned no text. The file may be empty or unsupported.");
    return "";
  }

  return annotation.text;
}

// --- Extract structured policy data from text ---
function extractPolicyData(text) {
  const result = {
    policy_number: null,
    insurer_name: null,
    policy_type: null,
    customer_name: null,
    premium_amount: null,
    start_date: null,
    end_date: null,
    sum_insured: null,
    vehicle_number: null,
    confidence: 0,
  };

  let matchCount = 0;

  // Policy number
  const policyPatterns = [
    /policy\s*(?:no|number|#)[:\s]*([A-Z0-9\-/]+)/i,
    /certificate\s*(?:no|number)[:\s]*([A-Z0-9\-/]+)/i,
    /\b([A-Z]{2,5}[/-]\d{4,}[/-]?\d{0,12})\b/,
  ];
  for (const pat of policyPatterns) {
    const m = text.match(pat);
    if (m) {
      result.policy_number = m[1].trim();
      matchCount++;
      break;
    }
  }

  // Insurer
  for (const { pattern, name } of INSURER_PATTERNS) {
    if (pattern.test(text)) {
      result.insurer_name = name;
      matchCount++;
      break;
    }
  }

  // Policy type
  for (const { pattern, type } of POLICY_TYPE_PATTERNS) {
    if (pattern.test(text)) {
      result.policy_type = type;
      matchCount++;
      break;
    }
  }

  // Customer name
  const namePatterns = [
    /(?:insured|proposer|customer|policyholder|name)\s*[:\-]\s*([A-Z][a-zA-Z\s.]{2,40})/i,
    /(?:mr|mrs|ms|dr)\.\s*([A-Z][a-zA-Z\s]{2,30})/i,
  ];
  for (const pat of namePatterns) {
    const m = text.match(pat);
    if (m) {
      result.customer_name = m[1].trim();
      matchCount++;
      break;
    }
  }

  // Premium amount
  const premiumPatterns = [
    /(?:total|net|gross)\s*premium[:\s]*(?:₹|rs\.?|inr)\s*([\d,.\s]+)/i,
    /premium\s*(?:amount)?[:\s]*(?:₹|rs\.?|inr)\s*([\d,.\s]+)/i,
    /(?:₹|rs\.?|inr)\s*([\d,.\s]+)\s*(?:total|premium)/i,
  ];
  for (const pat of premiumPatterns) {
    const m = text.match(pat);
    if (m) {
      const num = parseIndianNumber(m[1]);
      if (num && num > 0) {
        result.premium_amount = num;
        matchCount++;
        break;
      }
    }
  }

  // Sum insured
  const sumPatterns = [
    /sum\s*(?:insured|assured)[:\s]*(?:₹|rs\.?|inr)\s*([\d,.\s]+)/i,
    /cover(?:age)?\s*(?:amount)?[:\s]*(?:₹|rs\.?|inr)\s*([\d,.\s]+)/i,
  ];
  for (const pat of sumPatterns) {
    const m = text.match(pat);
    if (m) {
      const num = parseIndianNumber(m[1]);
      if (num && num > 0) {
        result.sum_insured = num;
        matchCount++;
        break;
      }
    }
  }

  // Dates (start/end)
  const datePatterns = [
    { re: /(?:risk\s*)?(?:start|inception|commencement|from)\s*(?:date)?[:\s]*([\d/\-.A-Za-z\s]+?)(?:\n|$|to)/i, field: "start_date" },
    { re: /(?:risk\s*)?(?:end|expiry|expiration|to)\s*(?:date)?[:\s]*([\d/\-.A-Za-z\s]+?)(?:\n|$)/i, field: "end_date" },
    { re: /period[:\s]*([\d/\-.A-Za-z]+)\s*to\s*([\d/\-.A-Za-z]+)/i, fields: ["start_date", "end_date"] },
  ];
  for (const dp of datePatterns) {
    if (dp.fields) {
      const m = text.match(dp.re);
      if (m) {
        const s = parseDate(m[1]);
        const e = parseDate(m[2]);
        if (s) { result.start_date = s; matchCount++; }
        if (e) { result.end_date = e; matchCount++; }
      }
    } else {
      const m = text.match(dp.re);
      if (m) {
        const d = parseDate(m[1]);
        if (d) { result[dp.field] = d; matchCount++; }
      }
    }
  }

  // Vehicle number
  const vehMatch = text.match(/\b([A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4})\b/);
  if (vehMatch) {
    result.vehicle_number = vehMatch[1].replace(/\s+/g, " ").trim();
    matchCount++;
  }

  // Confidence (out of 100, based on how many fields matched)
  const totalFields = 9; // all extractable fields
  result.confidence = Math.round((matchCount / totalFields) * 100);

  return result;
}

// --- Main ---
async function main() {
  const filePath = process.argv[2];

  if (!filePath) {
    console.log("🧪 BPAF PDF/Image Extraction Test Script");
    console.log("=========================================");
    console.log("");
    console.log("Usage: node scripts/test-pdf-extraction.mjs <path-to-file>");
    console.log("");
    console.log("Supported file types:");
    console.log("  PDF  (.pdf)");
    console.log("  JPEG (.jpg, .jpeg)");
    console.log("  PNG  (.png)");
    console.log("  WEBP (.webp)");
    console.log("  BMP  (.bmp)");
    console.log("  TIFF (.tiff, .tif)");
    console.log("  GIF  (.gif)");
    console.log("");
    console.log("Example:");
    console.log("  node scripts/test-pdf-extraction.mjs ./test-policy.pdf");
    process.exit(0);
  }

  const absPath = resolve(filePath);
  if (!existsSync(absPath)) {
    console.error(`❌ File not found: ${absPath}`);
    process.exit(1);
  }

  console.log("🧪 BPAF PDF/Image Extraction Test");
  console.log("==================================\n");

  // Step 1: Extract text
  const rawText = await extractText(absPath);
  if (!rawText) {
    console.log("No text extracted. Exiting.");
    process.exit(0);
  }

  console.log("--- RAW TEXT (first 1000 chars) ---");
  console.log(rawText.slice(0, 1000));
  if (rawText.length > 1000) console.log(`\n... (${rawText.length} total characters)`);
  console.log("--- END RAW TEXT ---\n");

  // Step 2: Extract structured data
  const data = extractPolicyData(rawText);

  console.log("📋 EXTRACTED POLICY DATA:");
  console.log("─".repeat(40));
  console.log(`  Policy Number  : ${data.policy_number || "—"}`);
  console.log(`  Insurer        : ${data.insurer_name || "—"}`);
  console.log(`  Policy Type    : ${data.policy_type || "—"}`);
  console.log(`  Customer Name  : ${data.customer_name || "—"}`);
  console.log(`  Premium Amount : ${data.premium_amount ? `₹${data.premium_amount.toLocaleString("en-IN")}` : "—"}`);
  console.log(`  Sum Insured    : ${data.sum_insured ? `₹${data.sum_insured.toLocaleString("en-IN")}` : "—"}`);
  console.log(`  Start Date     : ${data.start_date || "—"}`);
  console.log(`  End Date       : ${data.end_date || "—"}`);
  console.log(`  Vehicle Number : ${data.vehicle_number || "—"}`);
  console.log(`  Confidence     : ${data.confidence}%`);
  console.log("─".repeat(40));

  if (data.confidence >= 70) {
    console.log("\n✅ High confidence extraction");
  } else if (data.confidence >= 40) {
    console.log("\n⚠️  Medium confidence — some fields may need manual review");
  } else {
    console.log("\n❌ Low confidence — most fields could not be extracted");
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
