import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Document as DocType } from "@/lib/types";
import { uploadDocument, deleteStorageFile } from "@/lib/utils/storage";
import type { UploadProgressCallback } from "@/lib/utils/storage";

// Note: We use "DocType" since "Document" clashes with the DOM global

class DocumentService extends BaseFirestoreService<DocType> {
  constructor() {
    super("documents");
  }

  // ---- Upload & Create ----

  /**
   * Upload a file + create a Firestore document record
   */
  async uploadAndCreate(
    file: File,
    data: {
      policy_id?: string;
      customer_id?: string;
      uploaded_by: string;
      document_type: string;
    },
    onProgress?: UploadProgressCallback
  ): Promise<string> {
    // Determine storage folder
    let folder = "documents/general";
    if (data.policy_id) folder = `documents/policies/${data.policy_id}`;
    else if (data.customer_id) folder = `documents/customers/${data.customer_id}`;

    const result = await uploadDocument(file, folder, onProgress);

    return this.create({
      policy_id: data.policy_id || "",
      customer_id: data.customer_id || "",
      uploaded_by: data.uploaded_by,
      file_path: result.path,
      file_url: result.url,
      document_type: data.document_type,
      file_name: result.fileName,
      file_size: file.size,
    } as Omit<DocType, "id" | "createdAt" | "updatedAt">);
  }

  // ---- Read ----

  /** Get documents for a policy */
  async getByPolicy(policyId: string): Promise<DocType[]> {
    return this.getAll(
      [{ field: "policy_id", operator: "==", value: policyId }],
      "createdAt",
      "desc"
    );
  }

  /** Get documents for a customer */
  async getByCustomer(customerId: string): Promise<DocType[]> {
    return this.getAll(
      [{ field: "customer_id", operator: "==", value: customerId }],
      "createdAt",
      "desc"
    );
  }

  /** Get documents uploaded by a specific user */
  async getByUploader(userId: string): Promise<DocType[]> {
    return this.getAll(
      [{ field: "uploaded_by", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /** Get all documents sorted by most recent */
  async getRecent(limitCount = 50): Promise<DocType[]> {
    return this.getAll([], "createdAt", "desc");
  }

  /** Search documents by type */
  async getByType(docType: string): Promise<DocType[]> {
    return this.getAll(
      [{ field: "document_type", operator: "==", value: docType }],
      "createdAt",
      "desc"
    );
  }

  // ---- Delete ----

  /**
   * Delete a document record AND its storage file
   */
  async deleteWithFile(docId: string): Promise<void> {
    const doc = await this.getById(docId);
    if (!doc) throw new Error("Document not found");

    // Delete from storage
    if (doc.file_path) {
      try {
        await deleteStorageFile(doc.file_path);
      } catch {
        // File may already be deleted from storage, continue
        console.warn(`Storage file not found: ${doc.file_path}`);
      }
    }

    // Delete Firestore record
    await this.delete(docId);
  }

  // ---- Stats ----

  /** Get document stats */
  async getStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    totalSize: number;
  }> {
    const docs = await this.getAll();
    const byType: Record<string, number> = {};
    let totalSize = 0;

    for (const d of docs) {
      byType[d.document_type] = (byType[d.document_type] || 0) + 1;
      totalSize += d.file_size || 0;
    }

    return { total: docs.length, byType, totalSize };
  }
}

export const documentService = new DocumentService();
