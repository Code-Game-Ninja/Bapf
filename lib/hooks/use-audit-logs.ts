import useSWR, { mutate } from "swr";
import { auditLogService } from "@/lib/services/audit-log.service";
import { AuditLog } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

export function useAuditLogs(limit?: number) {
  const { user } = useAuth();
  return useFirestoreCollection<AuditLog>(
    user ? "audit-logs" : null,
    "audit_logs",
    undefined,
    "createdAt",
    "desc",
    limit
  );
}

export function useAuditLogsByUser(userId: string | null) {
  return useFirestoreCollection<AuditLog>(
    userId ? `audit-logs-user-${userId}` : null,
    "audit_logs",
    userId ? [{ field: "user_id", operator: "==", value: userId }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useAuditLogsByAction(action: string | null) {
  return useFirestoreCollection<AuditLog>(
    action ? `audit-logs-action-${action}` : null,
    "audit_logs",
    action ? [{ field: "action", operator: "==", value: action }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useAuditLogsByModule(module: string | null) {
  return useFirestoreCollection<AuditLog>(
    module ? `audit-logs-module-${module}` : null,
    "audit_logs",
    module ? [{ field: "module", operator: "==", value: module }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useAuditStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "audit-stats" : null,
    () => auditLogService.getStats(),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function invalidateAuditLogs() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("audit-log"),
    undefined,
    { revalidate: true }
  );
}
