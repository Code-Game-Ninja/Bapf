/**
 * Firestore User Service
 * Manages user profiles in the `users` collection.
 * Firebase Auth user creation is handled separately via Admin SDK API routes.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  getCountFromServer,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { User, UserRole } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

const COL = "users";

export async function getAllUsers(): Promise<User[]> {
  const snap = await getDocs(query(collection(db, COL), orderBy("name", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as User));
}

export async function getUserById(id: string): Promise<User | null> {
  const snap = await getDoc(doc(db, COL, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as User) : null;
}

export async function getUsersByRole(role: UserRole): Promise<User[]> {
  const snap = await getDocs(
    query(
      collection(db, COL),
      where("role", "==", role),
      where("status", "==", "active"),
      orderBy("name", "asc")
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as User));
}

export async function updateUser(id: string, data: Partial<User>): Promise<void> {
  await updateDoc(doc(db, COL, id), stripUndefined({
    ...data,
    updatedAt: serverTimestamp(),
  }));
}

export async function setUserStatus(
  uid: string,
  status: "active" | "inactive"
): Promise<void> {
  await updateDoc(doc(db, COL, uid), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function getUserCount(): Promise<number> {
  const snap = await getCountFromServer(
    query(collection(db, COL), where("status", "==", "active"))
  );
  return snap.data().count;
}

// Backward-compatible service wrapper
export const userService = {
  getAll: getAllUsers,
  getById: getUserById,
  getByUid: getUserById, // uid == doc id in Firebase
  update: updateUser,
  /**
   * Update a user via the Admin SDK API route (PUT /api/users/[id]).
   * This updates both Firebase Auth (password, displayName, email, disabled)
   * and the Firestore profile in a single call.
   */
  updateViaApi: async (
    userId: string,
    data: Partial<{
      name: string;
      role: "admin" | "manager" | "employee";
      phone: string;
      password: string;
      status: "active" | "inactive";
      email: string;
      branch_id: string;
      bio: string;
    }>
  ): Promise<void> => {
    const { getIdToken } = await import("firebase/auth");
    const { auth } = await import("@/lib/firebase/client");
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Not authenticated");
    const token = await getIdToken(currentUser);

    const res = await fetch(`/api/users/${userId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Request failed" }));
      throw new Error(err.error ?? "Failed to update user");
    }
  },
  delete: async (id: string) => { await deleteDoc(doc(db, COL, id)); },
  count: getUserCount,
  getByRole: getUsersByRole,
  setStatus: setUserStatus,
  /**
   * Creates a full user:
   * - If `data.password` is provided → calls the Admin SDK API route (/api/users) to create
   *   both the Firebase Auth account and the Firestore profile.
   * - Otherwise → writes only the Firestore profile (for manual UID assignment).
   */
  create: async (data: Partial<User> & { name: string; email: string; password?: string }): Promise<User> => {
    if (data.password) {
      // Call the server-side API route (uses Admin SDK)
      const { getIdToken } = await import("firebase/auth");
      const { auth } = await import("@/lib/firebase/client");
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("Not authenticated");
      const token = await getIdToken(currentUser);

      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          password: data.password,
          role: data.role ?? "employee",
          phone: data.phone ?? undefined,
          branch_id: data.branch_id ?? undefined,
          bio: data.bio ?? undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error ?? "Failed to create user");
      }

      const created = await res.json() as { uid: string; email: string; role: string };
      // Return a minimal User object — full profile is readable via userService.getById
      return { id: created.uid, uid: created.uid, name: data.name, email: created.email, role: created.role as User["role"], status: "active" } as User;
    }

    // Fallback: write Firestore profile only (no Auth account)
    const { setDoc } = await import("firebase/firestore");
    const id = (data as { uid?: string }).uid || `uid-${Date.now()}`;
    const payload = { ...data, status: data.status ?? "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await setDoc(doc(db, COL, id), payload);
    return { id, ...payload } as unknown as User;
  },
};

// ── Bulk Import ──────────────────────────────────────────────────────────────

export interface BulkUserRow {
  name: string;
  email: string;
  password: string;
  role: "admin" | "manager" | "employee";
  phone?: string;
}

export interface BulkUserImportResult {
  created: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

/**
 * Bulk-create users by calling POST /api/users for each row.
 * Firebase Auth doesn't support batch creation, so we create sequentially.
 * Skips duplicate emails (within file and Firebase Auth conflicts).
 */
export async function bulkCreateUsers(
  rows: BulkUserRow[],
  onProgress?: (completed: number, total: number) => void
): Promise<BulkUserImportResult> {
  const { getIdToken } = await import("firebase/auth");
  const { auth } = await import("@/lib/firebase/client");
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error("Not authenticated");
  const token = await getIdToken(currentUser);

  const result: BulkUserImportResult = { created: 0, skipped: 0, errors: [] };

  // Deduplicate by email within file
  const seenEmails = new Set<string>();
  const validRows: (BulkUserRow & { _rowIndex: number })[] = [];
  for (let i = 0; i < rows.length; i++) {
    const email = rows[i].email.toLowerCase().trim();
    if (seenEmails.has(email)) {
      result.errors.push({ row: i + 1, reason: `Duplicate email in file: ${email}` });
      result.skipped++;
      continue;
    }
    seenEmails.add(email);
    validRows.push({ ...rows[i], _rowIndex: i + 1 });
  }

  // Create each user via Admin SDK API
  for (let i = 0; i < validRows.length; i++) {
    const row = validRows[i];
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: row.name,
          email: row.email.toLowerCase().trim(),
          password: row.password,
          role: row.role,
          phone: row.phone || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        const reason = err.error || `HTTP ${res.status}`;
        if (res.status === 409) {
          result.errors.push({ row: row._rowIndex, reason: `Email already exists: ${row.email}` });
          result.skipped++;
        } else {
          result.errors.push({ row: row._rowIndex, reason });
          result.skipped++;
        }
      } else {
        result.created++;
      }
    } catch (err) {
      result.errors.push({ row: row._rowIndex, reason: err instanceof Error ? err.message : "Network error" });
      result.skipped++;
    }
    onProgress?.(i + 1, validRows.length);
  }

  return result;
}
