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
  getCountFromServer,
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
    // Use countFromServer for total (avoids fetching all docs)
    const totalSnap = await getCountFromServer(collection(db, COL));
    const total = totalSnap.data().count;

    // Only fetch today's logs and the most recent 500 for breakdown
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todaySnap = await getDocs(
      query(collection(db, COL), where("createdAt", ">=", today), orderBy("createdAt", "desc"))
    );
    const todayCount = todaySnap.size;

    // Fetch recent 500 for module/action breakdown (capped for performance)
    const recentSnap = await getDocs(
      query(collection(db, COL), orderBy("createdAt", "desc"), limit(500))
    );
    const byModule: Record<string, number> = {};
    const byAction: Record<string, number> = {};
    recentSnap.docs.forEach((d) => {
      const data = d.data();
      if (data.module) byModule[data.module as string] = (byModule[data.module as string] || 0) + 1;
      if (data.action) byAction[data.action as string] = (byAction[data.action as string] || 0) + 1;
    });
    return { total, todayCount, byModule, byAction };
  },
};
