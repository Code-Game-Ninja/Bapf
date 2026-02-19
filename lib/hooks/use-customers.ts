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

  return useFirestoreCollection<Customer>(
    user ? key : null,
    "customers",
    filters,
    "name",
    "asc"
  );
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
