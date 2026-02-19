/**
 * Firestore Audit Log Service
 */

import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { AuditAction } from "@/lib/types";

const COL = "audit_logs";

export interface AuditLogPayload {
  action: AuditAction;
  module: string;
  user_id: string;
  user_name: string;
  user_role?: string;
  target_id?: string;
  target_type?: string;
  details?: string;
  ip_address?: string;
  metadata?: Record<string, unknown>;
}

export async function logAudit(payload: AuditLogPayload): Promise<void> {
  await addDoc(collection(db, COL), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getAuditLogsForModule(
  module: string,
  maxResults = 50
): Promise<unknown[]> {
  const snap = await getDocs(
    query(
      collection(db, COL),
      where("module", "==", module),
      orderBy("createdAt", "desc"),
      limit(maxResults)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getAuditLogsByUser(
  userId: string,
  maxResults = 50
): Promise<import("@/lib/types").AuditLog[]> {
  const snap = await getDocs(
    query(
      collection(db, COL),
      where("user_id", "==", userId),
      orderBy("createdAt", "desc"),
      limit(maxResults)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as import("@/lib/types").AuditLog));
}

// Backward-compatible wrapper matching mock pattern
export const auditLogService = {
  async log(payload: AuditLogPayload): Promise<void> {
    return logAudit(payload);
  },
  /** Convenience method: accepts positional args like the mock did */
  async logAction(
    userId: string,
    userName: string,
    action: AuditAction,
    module: string,
    details?: string
  ): Promise<void> {
    return logAudit({ action, module, user_id: userId, user_name: userName, details });
  },
  getByUser: getAuditLogsByUser,
  getStats: async () => {
    const snap = await getDocs(collection(db, COL));
    const logs = snap.docs.map((d) => d.data());
    const today = new Date().toISOString().split("T")[0];
    const todayCount = logs.filter((l) => {
      const ts = l.createdAt;
      if (!ts) return false;
      const d = ts.toDate ? ts.toDate() : new Date(ts);
      return d.toISOString().split("T")[0] === today;
    }).length;
    const byModule: Record<string, number> = {};
    const byAction: Record<string, number> = {};
    logs.forEach((l) => {
      if (l.module) byModule[l.module as string] = (byModule[l.module as string] || 0) + 1;
      if (l.action) byAction[l.action as string] = (byAction[l.action as string] || 0) + 1;
    });
    return { total: logs.length, todayCount, byModule, byAction };
  },
};
