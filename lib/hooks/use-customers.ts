import useSWR, { mutate } from "swr";
import { customerService } from "@/lib/firebase/services/customer.service";
import { Customer } from "@/lib/types";
import { QueryFilter } from "@/lib/firebase/services/base.service";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Fetch all customers (with optional filters)
 */
export function useCustomers(filters?: QueryFilter[]) {
  const { user } = useAuth();
  const key = filters
    ? `customers-${JSON.stringify(filters)}`
    : "customers-all";

  return useSWR<Customer[]>(user ? key : null, () =>
    customerService.getAll(filters, "name", "asc")
  , {
    revalidateOnFocus: false,
    refreshInterval: 30000,
  });
}

/**
 * SWR hook: Fetch a single customer by ID
 */
export function useCustomer(id: string | null) {
  return useSWR<Customer | null>(
    id ? `customer-${id}` : null,
    () => (id ? customerService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

/**
 * SWR hook: Fetch a customer by their 4-digit UID
 */
export function useCustomerByUID(uid: string | null) {
  return useSWR<Customer | null>(
    uid ? `customer-uid-${uid}` : null,
    () => (uid ? customerService.getByUID(uid) : null),
    { revalidateOnFocus: false }
  );
}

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
