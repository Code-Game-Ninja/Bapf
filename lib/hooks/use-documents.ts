import useSWR, { mutate } from "swr";
import { documentService } from "@/lib/firebase/services/document.service";
import { Document as DocType } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Get all recent documents
 */
export function useDocuments() {
  const { user } = useAuth();
  return useSWR<DocType[]>(
    user ? "documents-recent" : null,
    () => documentService.getRecent(),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get documents for a policy
 */
export function usePolicyDocuments(policyId: string | null) {
  return useSWR<DocType[]>(
    policyId ? `documents-policy-${policyId}` : null,
    () => (policyId ? documentService.getByPolicy(policyId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get documents for a customer
 */
export function useCustomerDocuments(customerId: string | null) {
  return useSWR<DocType[]>(
    customerId ? `documents-customer-${customerId}` : null,
    () => (customerId ? documentService.getByCustomer(customerId) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get documents by type
 */
export function useDocumentsByType(docType: string | null) {
  return useSWR<DocType[]>(
    docType ? `documents-type-${docType}` : null,
    () => (docType ? documentService.getByType(docType) : []),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get document stats
 */
export function useDocumentStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "documents-stats" : null,
    () => documentService.getStats(),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Get single document by ID
 */
export function useDocument(id: string | null) {
  return useSWR<DocType | null>(
    id ? `document-${id}` : null,
    () => (id ? documentService.getById(id) : null),
    { revalidateOnFocus: false }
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
