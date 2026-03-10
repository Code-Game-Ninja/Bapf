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
  query,
  where,
  orderBy,
  limit,
  getCountFromServer,
  serverTimestamp,
  Timestamp,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Customer } from "@/lib/types";
import type { ExtractedPolicyData } from "@/lib/helpers/pdf-extractor";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

const COL = "customers";

// ── Helpers ──────────────────────────────────────────────────────

function padded(n: number) {
  return String(n).padStart(4, "0");
}

/** Counter doc for atomic UID generation */
const COUNTER_DOC = doc(db, "counters", "customers");

/**
 * Atomically increments the customer counter and returns the next UID.
 * Uses a Firestore transaction to prevent duplicate UIDs under concurrent creates.
 * On first use (no counter doc), initialises from actual customer count.
 */
async function nextCustomerUID(): Promise<string> {
  const newCount = await runTransaction(db, async (txn) => {
    const counterSnap = await txn.get(COUNTER_DOC);
    let current: number;
    if (counterSnap.exists()) {
      current = counterSnap.data().count as number;
    } else {
      // First run: seed counter from existing collection size
      const countSnap = await getCountFromServer(collection(db, COL));
      current = countSnap.data().count;
    }
    const next = current + 1;
    txn.set(COUNTER_DOC, { count: next }, { merge: true });
    return next;
  });
  return `C-${padded(newCount)}`;
}

/**
 * Atomically reserves `count` UIDs in a single transaction.
 * Returns an array of UID strings in order (e.g. ["C-0042", "C-0043", ...]).
 */
async function bulkNextCustomerUIDs(count: number): Promise<string[]> {
  // If counter doc doesn't exist yet, seed it outside the transaction
  // (getCountFromServer is not allowed inside a Firestore transaction)
  const counterSnap = await getDoc(COUNTER_DOC);
  if (!counterSnap.exists()) {
    const countSnap = await getCountFromServer(collection(db, COL));
    const current = countSnap.data().count;
    await setDoc(COUNTER_DOC, { count: current }, { merge: true });
  }

  const startIndex = await runTransaction(db, async (txn) => {
    const snap = await txn.get(COUNTER_DOC);
    const current = (snap.data()?.count as number) ?? 0;
    const next = current + count;
    txn.set(COUNTER_DOC, { count: next }, { merge: true });
    return current + 1; // First UID index
  });
  return Array.from({ length: count }, (_, i) => `C-${padded(startIndex + i)}`);
}

export interface BulkCustomerRow {
  name: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface BulkImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

/**
 * Bulk-create customers from validated rows.
 * Skips rows whose phone/email already exist in Firestore.
 * Uses Firestore `writeBatch` in chunks of 500 for performance.
 */
export async function bulkCreateCustomers(
  rows: BulkCustomerRow[],
  createdBy: string
): Promise<BulkImportResult> {
  const result: BulkImportResult = { created: 0, skipped: 0, errors: [] };

  // Deduplicate rows within file by phone
  const seenPhones = new Set<string>();
  const validRows: (BulkCustomerRow & { _rowIndex: number })[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (seenPhones.has(r.phone)) {
      result.errors.push({ row: i + 1, reason: `Duplicate phone in file: ${r.phone}` });
      result.skipped++;
      continue;
    }
    seenPhones.add(r.phone);
    validRows.push({ ...r, _rowIndex: i + 1 });
  }

  // Check existing phones in Firestore (batch in groups of 10 for `in` operator)
  const existingPhones = new Set<string>();
  const phoneChunks: string[][] = [];
  for (let i = 0; i < validRows.length; i += 10) {
    phoneChunks.push(validRows.slice(i, i + 10).map((r) => r.phone));
  }
  for (const chunk of phoneChunks) {
    const snap = await getDocs(
      query(collection(db, COL), where("phone", "in", chunk))
    );
    snap.docs.forEach((d) => existingPhones.add((d.data() as { phone: string }).phone));
  }

  const toCreate = validRows.filter((r) => {
    if (existingPhones.has(r.phone)) {
      result.errors.push({ row: r._rowIndex, reason: `Phone already exists: ${r.phone}` });
      result.skipped++;
      return false;
    }
    return true;
  });

  if (toCreate.length === 0) return result;

  // Reserve UIDs atomically
  const uids = await bulkNextCustomerUIDs(toCreate.length);

  // Write in batches of 500
  for (let i = 0; i < toCreate.length; i += 500) {
    const chunk = toCreate.slice(i, i + 500);
    const batch = writeBatch(db);
    chunk.forEach((row, idx) => {
      const ref = doc(collection(db, COL));
      batch.set(ref, stripUndefined({
        uid: uids[i + idx],
        name: row.name,
        email: row.email.toLowerCase().trim(),
        phone: row.phone.trim(),
        address: row.address || "",
        city: row.city || "",
        state: row.state || "",
        pincode: row.pincode || "",
        status: "active",
        created_by: createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    });
    await batch.commit();
    result.created += chunk.length;
  }

  return result;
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
    status: "active",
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

export async function deleteCustomer(id: string, deletedBy?: string): Promise<void> {
  // Soft delete: mark as inactive, keep data
  await updateDoc(doc(db, COL, id), stripUndefined({
    status: "inactive",
    deletedAt: serverTimestamp(),
    deleted_by: deletedBy || "",
    updatedAt: serverTimestamp(),
  }));
}

/**
 * Soft-delete a customer AND cascade to all related data:
 * - Cancel all active policies belonging to this customer
 * - Soft-cancel related premiums (mark as "cancelled")
 * - Mark related commissions as "rejected"
 * - Mark related renewals as "lost"
 * - Delete related documents (with Storage cleanup)
 */
export async function deleteCustomerWithCascade(
  id: string,
  deletedBy?: string
): Promise<{
  cancelledPolicies: number;
  cancelledPremiums: number;
  rejectedCommissions: number;
  lostRenewals: number;
  deletedDocuments: number;
}> {
  const counts = {
    cancelledPolicies: 0,
    cancelledPremiums: 0,
    rejectedCommissions: 0,
    lostRenewals: 0,
    deletedDocuments: 0,
  };

  // 1. Find all policies for this customer
  const policySnap = await getDocs(
    query(collection(db, "policies"), where("customer_id", "==", id))
  );
  const policyIds = policySnap.docs.map((d) => d.id);

  // 2. Cancel all policies (set status to "cancelled")
  if (policySnap.docs.length > 0) {
    for (let i = 0; i < policySnap.docs.length; i += 500) {
      const chunk = policySnap.docs.slice(i, i + 500);
      const batch = writeBatch(db);
      chunk.forEach((d) => {
        batch.update(d.ref, {
          status: "cancelled",
          cancelled_reason: "Customer deactivated",
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    counts.cancelledPolicies = policySnap.docs.length;
  }

  // 3. For each policy, cascade to premiums, commissions, renewals
  for (const policyId of policyIds) {
    // Cancel pending premiums
    const premiumSnap = await getDocs(
      query(collection(db, "premiums"), where("policy_id", "==", policyId), where("status", "==", "pending"))
    );
    if (!premiumSnap.empty) {
      for (let i = 0; i < premiumSnap.docs.length; i += 500) {
        const chunk = premiumSnap.docs.slice(i, i + 500);
        const batch = writeBatch(db);
        chunk.forEach((d) => batch.update(d.ref, { status: "cancelled", updatedAt: serverTimestamp() }));
        await batch.commit();
      }
      counts.cancelledPremiums += premiumSnap.docs.length;
    }

    // Reject pending commissions
    const commSnap = await getDocs(
      query(collection(db, "commissions"), where("policy_id", "==", policyId), where("status", "==", "pending"))
    );
    if (!commSnap.empty) {
      for (let i = 0; i < commSnap.docs.length; i += 500) {
        const chunk = commSnap.docs.slice(i, i + 500);
        const batch = writeBatch(db);
        chunk.forEach((d) => batch.update(d.ref, { status: "rejected", updatedAt: serverTimestamp() }));
        await batch.commit();
      }
      counts.rejectedCommissions += commSnap.docs.length;
    }

    // Mark due/contacted renewals as lost
    const renewalSnap = await getDocs(
      query(collection(db, "renewals"), where("policy_id", "==", policyId), where("status", "in", ["due", "contacted"]))
    );
    if (!renewalSnap.empty) {
      for (let i = 0; i < renewalSnap.docs.length; i += 500) {
        const chunk = renewalSnap.docs.slice(i, i + 500);
        const batch = writeBatch(db);
        chunk.forEach((d) => batch.update(d.ref, { status: "lost", updatedAt: serverTimestamp() }));
        await batch.commit();
      }
      counts.lostRenewals += renewalSnap.docs.length;
    }
  }

  // 4. Delete documents linked to this customer (with Storage cleanup)
  const docSnap = await getDocs(
    query(collection(db, "documents"), where("customer_id", "==", id))
  );
  if (!docSnap.empty) {
    for (const d of docSnap.docs) {
      const fileUrl = d.data().file_url as string | undefined;
      if (fileUrl) {
        try {
          const { getStorage, ref, deleteObject } = await import("firebase/storage");
          const storage = getStorage();
          let storagePath = fileUrl;
          if (fileUrl.includes("firebasestorage.googleapis.com") || fileUrl.includes("/o/")) {
            const match = fileUrl.match(/\/o\/([^?]+)/);
            if (match) storagePath = decodeURIComponent(match[1]);
          }
          await deleteObject(ref(storage, storagePath));
        } catch {
          // best-effort
        }
      }
    }
    for (let i = 0; i < docSnap.docs.length; i += 500) {
      const chunk = docSnap.docs.slice(i, i + 500);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    counts.deletedDocuments = docSnap.docs.length;
  }

  // 5. Finally soft-delete the customer itself
  await updateDoc(doc(db, COL, id), stripUndefined({
    status: "inactive",
    deletedAt: serverTimestamp(),
    deleted_by: deletedBy || "",
    updatedAt: serverTimestamp(),
  }));

  return counts;
}

// ── Search ────────────────────────────────────────────────────────

/**
 * Prefix search on `name` field (case-sensitive in Firestore).
 * Also searches by exact phone match.
 */
export async function searchCustomers(queryStr: string): Promise<Customer[]> {
  const results: Customer[] = [];
  const seenDocIds = new Set<string>();
  const seenUIDs = new Set<string>();

  const addIfUnique = (d: { id: string; data: () => Record<string, unknown> }) => {
    if (seenDocIds.has(d.id)) return;
    const customer = { id: d.id, ...d.data() } as Customer;
    // Skip inactive (soft-deleted) customers
    if (customer.status === "inactive") return;
    // Deduplicate by UID — keep the first occurrence
    if (customer.uid && seenUIDs.has(customer.uid)) return;
    seenDocIds.add(d.id);
    if (customer.uid) seenUIDs.add(customer.uid);
    results.push(customer);
  };

  // Exact phone match
  if (/^\d{7,10}$/.test(queryStr)) {
    const phoneSnap = await getDocs(
      query(collection(db, COL), where("phone", "==", queryStr), limit(10))
    );
    phoneSnap.docs.forEach(addIfUnique);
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
  nameSnap.docs.forEach(addIfUnique);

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
    status: "active",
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
    // Fetch all customers and filter client-side to include legacy docs with no status field
    const allSnap = await getDocs(collection(db, COL));
    const results = allSnap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Customer))
      .filter((c) => !c.status || c.status === "active");
    return results;
  },
  getById: (id: string) => getCustomer(id),
  create: (data: Omit<Customer, "id" | "uid" | "createdAt" | "updatedAt"> & { created_by?: string }, createdBy?: string) =>
    createCustomer(data, createdBy ?? data.created_by ?? ""),
  update: (id: string, data: Partial<Customer>) => updateCustomer(id, data),
  delete: (id: string, deletedBy?: string) => deleteCustomer(id, deletedBy),
  deleteWithCascade: (id: string, deletedBy?: string) => deleteCustomerWithCascade(id, deletedBy),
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
    if (phone) {
      const byPhone = await getDocs(query(collection(db, COL), where("phone", "==", phone), limit(5)));
      if (!byPhone.empty) return byPhone.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
    }
    if (email) {
      const byEmail = await getDocs(query(collection(db, COL), where("email", "==", email), limit(5)));
      if (!byEmail.empty) return byEmail.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
    }
    if (name) {
      return searchCustomers(name);
    }
    return [];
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
