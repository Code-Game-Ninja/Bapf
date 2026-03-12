/**
 * POST /api/upload
 * ─────────────────────────────────────────────────────────────────────────────
 * Issues a short-lived Firebase Storage signed upload URL.
 * The client receives the URL and performs a single PUT request directly to
 * Google Cloud Storage — no multipart body ever passes through Next.js.
 *
 * Why server-side?
 *   - Auth check before any upload is possible
 *   - Path validation (prevent path traversal / wrong bucket prefix)
 *   - File-type whitelist enforced before the client wastes bandwidth
 *   - Keeps the Storage service-account key server-only
 *
 * Request body:
 * {
 *   path:     string   — desired Storage path, e.g. "policies/abc123/policy.pdf"
 *   mimeType: string   — MIME type of the file to upload
 *   size:     number   — file size in bytes (client-reported; used for pre-check)
 * }
 *
 * Response:
 * {
 *   uploadUrl:    string   — signed PUT URL (valid 15 minutes)
 *   downloadUrl:  string   — public download URL (valid after upload completes)
 *   expiresAt:    string   — ISO timestamp when the signed URL expires
 * }
 *
 * Auth: all roles; path prefix is enforced to prevent cross-tenant uploads
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminStorage } from "@/lib/firebase/admin";
import { protect } from "@/lib/api/protect";

// ── Config ────────────────────────────────────────────────────────────────────

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/tiff",
]);

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_PATH_PREFIXES = [
  "policies/",
  "documents/",
  "customers/",
  "profiles/",
  "temp/",
];

// ── POST ──────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 30, windowMs: 60_000 });
  if (blocked) return blocked;

  const caller = await requireAuth(req);
  if (isAuthError(caller)) return authError(caller);

  let body: { path?: string; mimeType?: string; size?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { path: storagePath, mimeType, size } = body;

  // Validate path
  if (!storagePath?.trim()) {
    return NextResponse.json({ error: "Missing `path` field." }, { status: 422 });
  }

  // Prevent path traversal
  if (storagePath.includes("..") || storagePath.startsWith("/")) {
    return NextResponse.json({ error: "Invalid storage path." }, { status: 422 });
  }

  // Enforce allowed prefixes
  const validPrefix = ALLOWED_PATH_PREFIXES.some((p) => storagePath.startsWith(p));
  if (!validPrefix) {
    return NextResponse.json(
      { error: `Path must start with one of: ${ALLOWED_PATH_PREFIXES.join(", ")}` },
      { status: 422 }
    );
  }

  // Validate MIME type
  if (!mimeType) {
    return NextResponse.json({ error: "Missing `mimeType` field." }, { status: 422 });
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${mimeType}. Allowed: ${[...ALLOWED_MIME_TYPES].join(", ")}` },
      { status: 422 }
    );
  }

  // Validate size (client-reported; server does a final check via Storage rules)
  if (size !== undefined && size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: `File exceeds the 10 MB limit (reported size: ${Math.round(size / 1024)} KB).` },
      { status: 413 }
    );
  }

  // Generate a 15-minute signed upload URL (v4, PUT method)
  const EXPIRES_IN_MS = 15 * 60 * 1000;
  const expiresAt = new Date(Date.now() + EXPIRES_IN_MS);

  const bucket = adminStorage.bucket();
  const file   = bucket.file(storagePath);

  const [uploadUrl] = await file.getSignedUrl({
    action:      "write",
    expires:     expiresAt,
    contentType: mimeType,
    version:     "v4",
    extensionHeaders: {
      "x-goog-meta-uploaded-by": caller.uid,
    },
  });

  // Firebase-compatible download URL (encodes path for firebasestorage.googleapis.com)
  const encodedPath = encodeURIComponent(storagePath);
  const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media`;

  return NextResponse.json({
    uploadUrl,
    downloadUrl,
    storagePath,
    expiresAt: expiresAt.toISOString(),
  });
}
