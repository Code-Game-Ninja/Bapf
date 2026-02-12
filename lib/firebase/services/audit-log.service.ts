import { BaseFirestoreService } from "./base.service";
import { AuditLog, AuditAction } from "@/lib/types";
import { Timestamp } from "firebase/firestore";

/**
 * Audit Log service — immutable append-only logging.
 * Documents should NEVER be updated or deleted.
 */
class AuditLogService extends BaseFirestoreService<AuditLog> {
  constructor() {
    super("audit_logs");
  }

  /**
   * Log an action (primary method used across the app)
   */
  async logAction(
    userId: string,
    userName: string,
    action: AuditAction,
    module: string,
    details: string,
    ipAddress?: string,
    pdfUploaded?: boolean
  ): Promise<string> {
    return this.create({
      user_id: userId,
      user_name: userName,
      action,
      module,
      details,
      ip_address: ipAddress || "",
      pdfUploaded: pdfUploaded || false,
    } as Omit<AuditLog, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Get logs for a specific user
   */
  async getByUser(userId: string): Promise<AuditLog[]> {
    return this.getAll(
      [{ field: "user_id", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get all logs (newest first)
   */
  async getRecent(maxResults = 200): Promise<AuditLog[]> {
    const result = await this.getPaginated(maxResults, null, [], "createdAt", "desc");
    return result.data;
  }

  /**
   * Get logs by action type
   */
  async getByAction(action: AuditAction): Promise<AuditLog[]> {
    return this.getAll(
      [{ field: "action", operator: "==", value: action }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get logs by module
   */
  async getByModule(module: string): Promise<AuditLog[]> {
    return this.getAll(
      [{ field: "module", operator: "==", value: module }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get logs within a date range
   */
  async getByDateRange(start: Date, end: Date): Promise<AuditLog[]> {
    return this.getAll(
      [
        { field: "createdAt", operator: ">=", value: Timestamp.fromDate(start) },
        { field: "createdAt", operator: "<=", value: Timestamp.fromDate(end) },
      ],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get today's log count
   */
  async getTodayCount(): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.count([
      { field: "createdAt", operator: ">=", value: Timestamp.fromDate(today) },
    ]);
  }

  /**
   * Get audit stats — action counts grouped by action type
   */
  async getStats(): Promise<{
    total: number;
    todayCount: number;
    byAction: Record<string, number>;
    byModule: Record<string, number>;
  }> {
    const [all, todayCount] = await Promise.all([
      this.getRecent(500),
      this.getTodayCount(),
    ]);

    const byAction: Record<string, number> = {};
    const byModule: Record<string, number> = {};

    for (const log of all) {
      byAction[log.action] = (byAction[log.action] || 0) + 1;
      byModule[log.module] = (byModule[log.module] || 0) + 1;
    }

    return { total: all.length, todayCount, byAction, byModule };
  }

  // Override delete to prevent deletion
  async delete(): Promise<void> {
    throw new Error("Audit logs cannot be deleted");
  }

  // Override update to prevent modification
  async update(): Promise<void> {
    throw new Error("Audit logs cannot be modified");
  }
}

export const auditLogService = new AuditLogService();
