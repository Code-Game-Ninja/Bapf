import useSWR, { mutate } from "swr";
import { documentService } from "@/lib/firebase/services/document.service";
import { Document as DocType } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all recent documents
 */
export function useDocuments() {
  const { user } = useAuth();
  return useFirestoreCollection<DocType>(
    user ? "documents-recent" : null,
    "documents",
    undefined,
    "createdAt",
    "desc",
    200
  );
}

/**
 * Real-time: documents for a policy
 */
/**
 * Real-time: documents for a policy
 */
export function usePolicyDocuments(policyId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<DocType>(
    user && policyId ? `documents-policy-${policyId}` : null,
    "documents",
    policyId ? [{ field: "policyId", operator: "==", value: policyId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: documents for a customer
 */
export function useCustomerDocuments(customerId: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<DocType>(
    user && customerId ? `documents-customer-${customerId}` : null,
    "documents",
    customerId ? [{ field: "customerId", operator: "==", value: customerId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: documents by type
 */
export function useDocumentsByType(docType: string | null) {
  const { user } = useAuth();
  return useFirestoreCollection<DocType>(
    user && docType ? `documents-type-${docType}` : null,
    "documents",
    docType ? [{ field: "type", operator: "==", value: docType }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: single document by ID
 */
export function useDocument(id: string | null) {
  return useFirestoreDoc<DocType>(
    id ? `document-${id}` : null,
    "documents",
    id
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Document stats
 */
export function useDocumentStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "documents-stats" : null,
    () => documentService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

/**
 * Invalidate all document-related SWR caches
 */
export function invalidateDocuments() {
  mutate(
    (key: string) =>
      typeof key === "string" && key.startsWith("document"),
    undefined,
    { revalidate: true }
  );
}
