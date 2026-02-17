import useSWR, { mutate } from "swr";
import { documentService } from "@/lib/mock/services";
import { Document } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

export function useDocuments() {
  const { user } = useAuth();
  return useFirestoreCollection<Document>(
    user ? "documents" : null,
    "documents",
    undefined,
    "uploadedAt",
    "desc"
  );
}

export function usePolicyDocuments(policyId: string | null) {
  return useFirestoreCollection<Document>(
    policyId ? `documents-policy-${policyId}` : null,
    "documents",
    policyId ? [{ field: "policyId", operator: "==", value: policyId }] : undefined,
    "uploadedAt",
    "desc"
  );
}

export function useCustomerDocuments(customerId: string | null) {
  return useFirestoreCollection<Document>(
    customerId ? `documents-customer-${customerId}` : null,
    "documents",
    customerId
      ? [{ field: "customerId", operator: "==", value: customerId }]
      : undefined,
    "uploadedAt",
    "desc"
  );
}

export function useDocumentsByType(type: string | null) {
  return useFirestoreCollection<Document>(
    type ? `documents-type-${type}` : null,
    "documents",
    type ? [{ field: "type", operator: "==", value: type }] : undefined,
    "uploadedAt",
    "desc"
  );
}

export function useDocument(id: string | null) {
  return useSWR<Document | null>(
    id ? `document-${id}` : null,
    () => (id ? documentService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

export function useDocumentStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "document-stats" : null,
    () => documentService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function invalidateDocuments() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("document"),
    undefined,
    { revalidate: true }
  );
}
