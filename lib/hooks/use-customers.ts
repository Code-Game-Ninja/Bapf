import useSWR, { mutate } from "swr";
import { customerService } from "@/lib/firebase/services/customer.service";
import { Customer } from "@/lib/types";
import { QueryFilter } from "@/lib/firebase/services/base.service";
import { useAuth } from "@/lib/context/auth-context";
import {
  useFirestoreCollection,
  useFirestoreDoc,
  QueryFilter as RTFilter,
} from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: all customers (with optional filters)
 */
export function useCustomers(filters?: QueryFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `customers-${JSON.stringify(filters)}`
    : "customers-all";

  return useFirestoreCollection<Customer>(
    user ? key : null,
    "customers",
    filters as RTFilter[] | undefined,
    "name",
    "asc"
  );
}

/**
 * Real-time: single customer by ID
 */
export function useCustomer(id: string | null) {
  return useFirestoreDoc<Customer>(
    id ? `customer-${id}` : null,
    "customers",
    id
  );
}

/**
 * Real-time: customer by their 4-digit UID
 */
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

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Search customers
 */
export function useCustomerSearch(query: string) {
  return useSWR<Customer[]>(
    query.length >= 2 ? `customer-search-${query}` : null,
    () => customerService.searchByNameOrPhone(query),
    {
      revalidateOnFocus: false,
      dedupingInterval: 300,
    }
  );
}

/**
 * SWR hook: Customer count
 */
export function useCustomerCount() {
  const { user } = useAuth();
  return useSWR<number>(user ? "customer-count" : null, () => customerService.count(), {
    refreshInterval: 60000,
  });
}

/**
 * Invalidate all customer-related SWR caches
 */
export function invalidateCustomers() {
  mutate((key) => typeof key === "string" && key.startsWith("customer"), undefined, {
    revalidate: true,
  });
}
