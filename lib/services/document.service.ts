/**
 * Firestore Document Service
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Document } from "@/lib/types";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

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
    const docData = {
      file_path: "",
      file_url: "",
      file_name: isFile ? (_file as File).name : "",
      uploaded_by: "",
      document_type: "other",
      ...(data ?? (!isFile ? (_file as Partial<Omit<Document, "id" | "createdAt" | "updatedAt">>) : {})),
    } as Omit<Document, "id" | "createdAt" | "updatedAt">;
    return createDocument(docData);
  },
  deleteWithFile: async (id: string, _fileUrl?: string): Promise<void> => {
    // Firebase Storage deletion would go here for _fileUrl
    await deleteDocument(id);
  },
};
