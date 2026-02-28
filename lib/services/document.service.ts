/**
 * Firestore Document Service
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Document } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

const COL = "documents";

export async function createDocument(data: Omit<Document, "id" | "createdAt" | "updatedAt">): Promise<Document> {
  const ref = await addDoc(collection(db, COL), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Document;
}

export async function updateDocument(id: string, data: Partial<Document>): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteDocument(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

export async function getDocumentsByCustomer(customerId: string): Promise<Document[]> {
  const snap = await getDocs(
    query(collection(db, COL), where("customer_id", "==", customerId), orderBy("createdAt", "desc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Document));
}

export async function getDocumentsByPolicy(policyId: string): Promise<Document[]> {
  const snap = await getDocs(
    query(collection(db, COL), where("policy_id", "==", policyId), orderBy("createdAt", "desc"))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Document));
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function makeStoragePath(fileName: string, uploadedBy?: string): string {
  const timestamp = Date.now();
  const owner = uploadedBy?.trim() || "unknown";
  return `documents/${owner}/${timestamp}_${safeFileName(fileName)}`;
}

async function putFileToSignedUrl(
  file: File,
  uploadUrl: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  if (typeof XMLHttpRequest !== "undefined" && onProgress) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve();
          return;
        }
        reject(new Error(`Upload failed with status ${xhr.status}`));
      };
      xhr.onerror = () => reject(new Error("Upload failed due to a network error"));
      xhr.send(file);
    });
    return;
  }

  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type || "application/octet-stream",
    },
    body: file,
  });

  if (!res.ok) {
    throw new Error(`Upload failed with status ${res.status}`);
  }

  onProgress?.(100);
}

export const documentService = {
  create: createDocument,
  update: updateDocument,
  delete: deleteDocument,
  getByCustomer: getDocumentsByCustomer,
  getByPolicy: getDocumentsByPolicy,
  getById: async (id: string): Promise<Document | null> => {
    const { getDoc, doc: _doc } = await import("firebase/firestore");
    const snap = await getDoc(_doc(db, COL, id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Document) : null;
  },
  getStats: async () => {
    const snap = await getDocs(collection(db, COL));
    const docs = snap.docs.map((d) => d.data());
    const total = docs.length;
    const totalSize = docs.reduce((s, d) => s + ((d.file_size as number) || 0), 0);
    const byType: Record<string, number> = {};
    docs.forEach((d) => {
      const t = (d.document_type as string) || "other";
      byType[t] = (byType[t] || 0) + 1;
    });
    return { total, totalSize, byType };
  },
  uploadAndCreate: async (
    _file: File | Partial<Omit<Document, "id" | "createdAt" | "updatedAt">>,
    data?: Partial<Omit<Document, "id" | "createdAt" | "updatedAt">>,
    _onProgress?: (progress: number) => void
  ): Promise<Document> => {
    const isFile = typeof File !== "undefined" && _file instanceof File;
    if (!isFile) {
      const docData = {
        file_path: "",
        file_url: "",
        file_name: "",
        uploaded_by: "",
        document_type: "other",
        ...(data ?? (_file as Partial<Omit<Document, "id" | "createdAt" | "updatedAt">>)),
      } as Omit<Document, "id" | "createdAt" | "updatedAt">;
      return createDocument(docData);
    }

    const file = _file as File;
    const { auth } = await import("@/lib/firebase/client");
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error("Not authenticated");
    }

    const token = await currentUser.getIdToken(true);
    const uploadedBy = data?.uploaded_by || currentUser.uid;
    const storagePath = makeStoragePath(file.name, uploadedBy);

    const uploadInitRes = await fetch("/api/upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        path: storagePath,
        mimeType: file.type,
        size: file.size,
      }),
    });

    if (!uploadInitRes.ok) {
      const err = await uploadInitRes.json().catch(() => ({ error: "Failed to initialize upload" }));
      throw new Error(err.error ?? "Failed to initialize upload");
    }

    const uploadInit = (await uploadInitRes.json()) as {
      uploadUrl: string;
      downloadUrl: string;
      storagePath: string;
    };

    await putFileToSignedUrl(file, uploadInit.uploadUrl, _onProgress);

    const docData = {
      file_path: uploadInit.storagePath,
      file_url: uploadInit.downloadUrl,
      file_name: file.name,
      file_size: file.size,
      uploaded_by: uploadedBy,
      document_type: data?.document_type || "other",
      policy_id: data?.policy_id,
      customer_id: data?.customer_id,
    } as Omit<Document, "id" | "createdAt" | "updatedAt">;

    return createDocument(docData);
  },
  deleteWithFile: async (id: string, _fileUrl?: string): Promise<void> => {
    // Delete the Storage file if a URL or path is available
    if (_fileUrl) {
      try {
        const { getStorage, ref, deleteObject } = await import("firebase/storage");
        const storage = getStorage();
        // If it's a full URL, extract the storage path; otherwise treat as a path
        let storagePath = _fileUrl;
        if (_fileUrl.includes("firebasestorage.googleapis.com") || _fileUrl.includes("/o/")) {
          // Extract path from download URL: decode the path between "/o/" and "?"
          const match = _fileUrl.match(/\/o\/([^?]+)/);
          if (match) storagePath = decodeURIComponent(match[1]);
        }
        const fileRef = ref(storage, storagePath);
        await deleteObject(fileRef);
      } catch (storageErr) {
        // Storage deletion is best-effort — don't block document deletion
        console.warn("Failed to delete storage file:", storageErr);
      }
    }
    await deleteDocument(id);
  },
};
