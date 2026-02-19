/**
 * Firestore Customer Service
 * Replaces lib/mock/services.ts customerService
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  getCountFromServer,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Customer } from "@/lib/types";
import type { ExtractedPolicyData } from "@/lib/utils/pdf-extractor";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

const COL = "customers";

// ── Helpers ──────────────────────────────────────────────────────

function padded(n: number) {
  return String(n).padStart(4, "0");
}

async function nextCustomerUID(): Promise<string> {
  const snap = await getCountFromServer(collection(db, COL));
  return `C-${padded(snap.data().count + 1)}`;
}

// ── CRUD ─────────────────────────────────────────────────────────

export async function getCustomer(id: string): Promise<Customer | null> {
  const snap = await getDoc(doc(db, COL, id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Customer;
}

export async function createCustomer(
  data: Omit<Customer, "id" | "uid" | "createdAt" | "updatedAt">,
  createdBy: string
): Promise<Customer> {
  const uid = await nextCustomerUID();
  const payload = stripUndefined({
    ...data,
    uid,
    created_by: createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const ref = await addDoc(collection(db, COL), payload);
  return { id: ref.id, ...payload } as unknown as Customer;
}

export async function updateCustomer(
  id: string,
  data: Partial<Customer>
): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({
    ...data,
    updatedAt: serverTimestamp(),
  }));
}

export async function deleteCustomer(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

// ── Search ────────────────────────────────────────────────────────

/**
 * Prefix search on `name` field (case-sensitive in Firestore).
 * Also searches by exact phone match.
 */
export async function searchCustomers(queryStr: string): Promise<Customer[]> {
  const results: Customer[] = [];
  const seen = new Set<string>();

  // Exact phone match
  if (/^\d{7,10}$/.test(queryStr)) {
    const phoneSnap = await getDocs(
      query(collection(db, COL), where("phone", "==", queryStr), limit(10))
    );
    phoneSnap.docs.forEach((d) => {
      if (!seen.has(d.id)) {
        results.push({ id: d.id, ...d.data() } as Customer);
        seen.add(d.id);
      }
    });
  }

  // Prefix name search (case-sensitive)
  const end = queryStr + "\uf8ff";
  const nameSnap = await getDocs(
    query(
      collection(db, COL),
      where("name", ">=", queryStr),
      where("name", "<=", end),
      orderBy("name"),
      limit(20)
    )
  );
  nameSnap.docs.forEach((d) => {
    if (!seen.has(d.id)) {
      results.push({ id: d.id, ...d.data() } as Customer);
      seen.add(d.id);
    }
  });

  return results;
}

// ── Count ─────────────────────────────────────────────────────────

export async function getCustomerCount(): Promise<number> {
  const snap = await getCountFromServer(collection(db, COL));
  return snap.data().count;
}

// ── Auto-create from PDF extraction ──────────────────────────────

export async function createCustomerFromExtraction(
  data: ExtractedPolicyData,
  createdBy: string
): Promise<{ customer: Customer; isNew: boolean }> {
  // Check for existing customer by phone
  if (data.customerPhone) {
    const existing = await getDocs(
      query(
        collection(db, COL),
        where("phone", "==", data.customerPhone),
        limit(1)
      )
    );
    if (!existing.empty) {
      const d = existing.docs[0];
      return {
        customer: { id: d.id, ...d.data() } as Customer,
        isNew: false,
      };
    }
  }

  // Check for existing customer by email
  if (data.customerEmail) {
    const existing = await getDocs(
      query(
        collection(db, COL),
        where("email", "==", data.customerEmail),
        limit(1)
      )
    );
    if (!existing.empty) {
      const d = existing.docs[0];
      return {
        customer: { id: d.id, ...d.data() } as Customer,
        isNew: false,
      };
    }
  }

  // Create new customer from extracted data
  const uid = await nextCustomerUID();
  const payload = {
    uid,
    name: data.customerName || "Unknown Customer",
    email: data.customerEmail || "",
    phone: data.customerPhone || "",
    address: data.customerAddress || "",
    city: data.customerCity || "",
    state: data.customerState || "",
    pincode: data.customerPincode || "",
    created_by: createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, COL), stripUndefined(payload));
  return {
    customer: { id: ref.id, ...payload } as unknown as Customer,
    isNew: true,
  };
}

// ── Backward-compatible wrapper ───────────────────────────────────

export const customerService = {
  getAll: async (
    _filters?: unknown[],
    _sortField?: string,
    _sortDir?: string
  ): Promise<Customer[]> => {
    const snap = await getDocs(collection(db, COL));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
  },
  getById: (id: string) => getCustomer(id),
  create: (data: Omit<Customer, "id" | "uid" | "createdAt" | "updatedAt"> & { created_by?: string }, createdBy?: string) =>
    createCustomer(data, createdBy ?? data.created_by ?? ""),
  update: (id: string, data: Partial<Customer>) => updateCustomer(id, data),
  delete: (id: string) => deleteCustomer(id),
  searchByNameOrPhone: (q: string) => searchCustomers(q),
  count: () => getCustomerCount(),
  getNextUid: () => nextCustomerUID(),
  createCustomer: (data: Partial<Customer> & { name: string; phone: string; created_by?: string }, createdBy?: string) =>
    createCustomer(
      data as Omit<Customer, "id" | "uid" | "createdAt" | "updatedAt">,
      createdBy ?? data.created_by ?? ""
    ),
  createCustomerFromExtraction: (data: {
    customerName: string | null;
    customerPhone: string | null;
    customerEmail: string | null;
    customerAddress: string | null;
    customerCity?: string | null;
    customerState?: string | null;
    customerPincode?: string | null;
  }, createdBy: string) =>
    createCustomerFromExtraction(data as Parameters<typeof createCustomerFromExtraction>[0], createdBy),
  findMatchingCustomers: async (name: string, phone: string, email: string): Promise<Customer[]> => {
    const byPhone = await getDocs(query(collection(db, COL), where("phone", "==", phone), limit(5)));
    if (!byPhone.empty) return byPhone.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
    if (email) {
      const byEmail = await getDocs(query(collection(db, COL), where("email", "==", email), limit(5)));
      if (!byEmail.empty) return byEmail.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
    }
    return searchCustomers(name);
  },
  phoneExists: async (phone: string, excludeId?: string): Promise<boolean> => {
    const snap = await getDocs(query(collection(db, COL), where("phone", "==", phone), limit(2)));
    return snap.docs.some((d) => d.id !== excludeId);
  },
  emailExists: async (email: string, excludeId?: string): Promise<boolean> => {
    const snap = await getDocs(query(collection(db, COL), where("email", "==", email), limit(2)));
    return snap.docs.some((d) => d.id !== excludeId);
  },
};
