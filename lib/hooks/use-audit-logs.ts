import useSWR, { mutate } from "swr";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { AuditAction } from "@/lib/types";

export function useAuditLogs() {
  return useSWR("audit-logs-recent", () => auditLogService.getRecent(200));
}

export function useAuditLogsByUser(userId?: string) {
  return useSWR(
    userId ? `audit-logs-user-${userId}` : null,
    () => auditLogService.getByUser(userId!)
  );
}

export function useAuditLogsByAction(action?: AuditAction) {
  return useSWR(
    action ? `audit-logs-action-${action}` : null,
    () => auditLogService.getByAction(action!)
  );
}

export function useAuditLogsByModule(module?: string) {
  return useSWR(
    module ? `audit-logs-module-${module}` : null,
    () => auditLogService.getByModule(module!)
  );
}

export function useAuditStats() {
  return useSWR("audit-logs-stats", () => auditLogService.getStats());
}

export function invalidateAuditLogs() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("audit-logs"),
    undefined,
    { revalidate: true }
  );
}
