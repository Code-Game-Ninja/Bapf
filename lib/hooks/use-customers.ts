import useSWR, { mutate } from "swr";
import { searchCustomers, getCustomerCount } from "@/lib/services/customer.service";
import { Customer } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import {
  useFirestoreCollection,
  useFirestoreDoc,
  QueryFilter as RTFilter,
} from "./use-firestore";

// Same interface: re-export QueryFilter type for consumers
export type { RTFilter as QueryFilter };

// ─── Real-time hooks (mock onSnapshot) ─────────────────────────────

export function useCustomers(filters?: RTFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `customers-${JSON.stringify(filters)}`
    : "customers-all";

  const result = useFirestoreCollection<Customer>(
    user ? key : null,
    "customers",
    filters,
    "name",
    "asc"
  );

  // Filter out soft-deleted (inactive) customers on the client side
  // This handles both new documents with status="inactive" and legacy docs without status field
  const activeData = result.data
    ?.filter((c) => !c.status || c.status === "active")
    // Deduplicate by UID — if two docs share the same UID keep the first
    .filter(((seenUIDs: Set<string>) => (c: Customer) => {
      if (!c.uid) return true;
      if (seenUIDs.has(c.uid)) return false;
      seenUIDs.add(c.uid);
      return true;
    })(new Set<string>()));

  return {
    ...result,
    data: activeData,
  };
}

export function useCustomer(id: string | null) {
  return useFirestoreDoc<Customer>(
    id ? `customer-${id}` : null,
    "customers",
    id
  );
}

export function useCustomerByUID(uid: string | null) {
  const result = useFirestoreCollection<Customer>(
    uid ? `customer-uid-${uid}` : null,
    "customers",
    uid ? [{ field: "uid", operator: "==", value: uid }] : undefined
  );

  return {
    ...result,
    data: result.data?.[0] || null,
  };
}

// ─── SWR hooks ─────────────────────────────────────────────────────

export function useCustomerSearch(query: string) {
  return useSWR<Customer[]>(
    query.length >= 2 ? `customer-search-${query}` : null,
    () => searchCustomers(query),
    { revalidateOnFocus: false, dedupingInterval: 300 }
  );
}

export function useCustomerCount() {
  const { user } = useAuth();
  return useSWR<number>(user ? "customer-count" : null, () => getCustomerCount(), {
    refreshInterval: 60000,
  });
}

export function invalidateCustomers() {
  // Invalidate SWR caches (search, count). Firestore onSnapshot handles the rest automatically.
  mutate((key) => typeof key === "string" && key.startsWith("customer"), undefined, {
    revalidate: true,
  });
}
