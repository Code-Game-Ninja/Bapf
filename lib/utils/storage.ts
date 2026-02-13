/**
 * Firebase Storage Upload Utility
 *
 * Handles file uploads to Firebase Storage with:
 * - MIME type validation
 * - Progress tracking
 * - Download URL retrieval
 */

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  UploadTaskSnapshot,
} from "firebase/storage";
import { storage } from "@/lib/firebase/config";

export type UploadProgressCallback = (progress: number) => void;

export interface UploadResult {
  url: string;
  path: string;
  fileName: string;
}

const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  image: ["image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff", "image/gif"],
  csv: ["text/csv", "application/vnd.ms-excel"],
  document: [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/bmp",
    "image/tiff",
    "image/gif",
  ],
};

const DEFAULT_MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB default

// Allow dynamic override from admin settings
let _maxFileSizeOverride: number | null = null;

/**
 * Set the max file size limit (in MB). Called from admin settings.
 */
export function setMaxFileSizeMB(mb: number) {
  _maxFileSizeOverride = mb * 1024 * 1024;
}

/**
 * Get the current max file size limit in bytes.
 */
export function getMaxFileSize(): number {
  return _maxFileSizeOverride ?? DEFAULT_MAX_FILE_SIZE;
}

/**
 * Upload a policy document (PDF or image) to Firebase Storage
 */
export async function uploadPolicyDocument(
  file: File,
  policyId: string,
  onProgress?: UploadProgressCallback
): Promise<UploadResult> {
  return uploadFile(file, `policies/${policyId}`, "document", onProgress);
}

/**
 * @deprecated Use uploadPolicyDocument instead. Kept for backward compatibility.
 */
export async function uploadPolicyPdf(
  file: File,
  policyId: string,
  onProgress?: UploadProgressCallback
): Promise<UploadResult> {
  return uploadPolicyDocument(file, policyId, onProgress);
}

/**
 * Upload a document to Firebase Storage
 */
export async function uploadDocument(
  file: File,
  folder: string,
  onProgress?: UploadProgressCallback
): Promise<UploadResult> {
  const allowed = [...(ALLOWED_MIME_TYPES.pdf || []), ...(ALLOWED_MIME_TYPES.image || [])];
  return uploadFileRaw(file, folder, allowed, onProgress);
}

/**
 * Generic file upload with MIME validation
 */
export async function uploadFile(
  file: File,
  storagePath: string,
  type: keyof typeof ALLOWED_MIME_TYPES,
  onProgress?: UploadProgressCallback
): Promise<UploadResult> {
  const allowedTypes = ALLOWED_MIME_TYPES[type];
  if (!allowedTypes) {
    throw new Error(`Unknown file type category: ${type}`);
  }
  return uploadFileRaw(file, storagePath, allowedTypes, onProgress);
}

async function uploadFileRaw(
  file: File,
  storagePath: string,
  allowedMimeTypes: string[],
  onProgress?: UploadProgressCallback
): Promise<UploadResult> {
  // Validate MIME type
  if (!allowedMimeTypes.includes(file.type)) {
    throw new Error(
      `Invalid file type "${file.type}". Allowed: ${allowedMimeTypes.join(", ")}`
    );
  }

  // Validate size
  const maxSize = getMaxFileSize();
  if (file.size > maxSize) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `File too large (${sizeMB}MB). Maximum allowed: ${maxSize / (1024 * 1024)}MB`
    );
  }

  // Generate unique filename
  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = `${storagePath}/${timestamp}_${safeName}`;

  const storageRef = ref(storage, fullPath);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
  });

  return new Promise<UploadResult>((resolve, reject) => {
    uploadTask.on(
      "state_changed",
      (snapshot: UploadTaskSnapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress?.(Math.round(progress));
      },
      (error) => {
        reject(new Error(`Upload failed: ${error.message}`));
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve({
            url,
            path: fullPath,
            fileName: safeName,
          });
        } catch (err) {
          reject(new Error("Failed to get download URL"));
        }
      }
    );
  });
}

/**
 * Delete a file from Firebase Storage by path
 */
export async function deleteStorageFile(path: string): Promise<void> {
  const storageRef = ref(storage, path);
  await deleteObject(storageRef);
}
