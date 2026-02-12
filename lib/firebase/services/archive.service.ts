import { BaseFirestoreService } from "./base.service";
import { Policy } from "@/lib/types";

/**
 * ArchiveService — queries archived/cancelled/expired policies.
 * Uses the main "policies" collection filtered by status.
 */
class ArchiveService extends BaseFirestoreService<Policy> {
  constructor() {
    super("policies");
  }

  /**
   * Get all archived policies
   */
  async getArchived(): Promise<Policy[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: "archived" }],
      "updatedAt",
      "desc"
    );
  }

  /**
   * Get all cancelled policies
   */
  async getCancelled(): Promise<Policy[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: "cancelled" }],
      "updatedAt",
      "desc"
    );
  }

  /**
   * Get all expired policies
   */
  async getExpired(): Promise<Policy[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: "expired" }],
      "updatedAt",
      "desc"
    );
  }

  /**
   * Get all non-active policies (archive view)
   */
  async getAllInactive(): Promise<Policy[]> {
    return this.getAll(
      [{ field: "status", operator: "in", value: ["archived", "cancelled", "expired"] }],
      "updatedAt",
      "desc"
    );
  }

  /**
   * Archive a policy (change status)
   */
  async archivePolicy(policyId: string): Promise<void> {
    await this.update(policyId, { status: "archived" } as Partial<Policy>);
  }

  /**
   * Restore an archived policy to active
   */
  async restorePolicy(policyId: string): Promise<void> {
    await this.update(policyId, { status: "active" } as Partial<Policy>);
  }

  /**
   * Get stats for archive view
   */
  async getStats(): Promise<{
    archived: number;
    cancelled: number;
    expired: number;
    total: number;
  }> {
    const [archived, cancelled, expired] = await Promise.all([
      this.count([{ field: "status", operator: "==", value: "archived" }]),
      this.count([{ field: "status", operator: "==", value: "cancelled" }]),
      this.count([{ field: "status", operator: "==", value: "expired" }]),
    ]);
    return { archived, cancelled, expired, total: archived + cancelled + expired };
  }
}

export const archiveService = new ArchiveService();
