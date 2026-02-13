import useSWR, { mutate } from "swr";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { AuditAction, AuditLog } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: recent audit logs
 */
export function useAuditLogs() {
  const { user } = useAuth();
  return useFirestoreCollection<AuditLog>(
    user ? "audit-logs-recent" : null,
    "audit_logs",
    undefined,
    "createdAt",
    "desc",
    200
  );
}

/**
 * Real-time: audit logs by user
 */
/**
 * Real-time: audit logs by user
 */
export function useAuditLogsByUser(userId?: string) {
  const { user } = useAuth();
  return useFirestoreCollection<AuditLog>(
    user && userId ? `audit-logs-user-${userId}` : null,
    "audit_logs",
    userId ? [{ field: "user_id", operator: "==", value: userId }] : undefined,
    "createdAt",
    "desc",
    200
  );
}

/**
 * Real-time: audit logs by action
 */
export function useAuditLogsByAction(action?: AuditAction) {
  const { user } = useAuth();
  return useFirestoreCollection<AuditLog>(
    user && action ? `audit-logs-action-${action}` : null,
    "audit_logs",
    action ? [{ field: "action", operator: "==", value: action }] : undefined,
    "createdAt",
    "desc",
    200
  );
}

/**
 * Real-time: audit logs by module
 */
export function useAuditLogsByModule(module?: string) {
  const { user } = useAuth();
  return useFirestoreCollection<AuditLog>(
    user && module ? `audit-logs-module-${module}` : null,
    "audit_logs",
    module ? [{ field: "module", operator: "==", value: module }] : undefined,
    "createdAt",
    "desc",
    100
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Audit stats
 */
export function useAuditStats() {
  const { user } = useAuth();
  return useSWR(user ? "audit-logs-stats" : null, () => auditLogService.getStats(), {
    revalidateOnFocus: false,
    refreshInterval: 60000,
  });
}

/**
 * Invalidate all audit-log-related SWR caches
 */
export function invalidateAuditLogs() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("audit-logs"),
    undefined,
    { revalidate: true }
  );
}
