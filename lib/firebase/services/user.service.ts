import { BaseFirestoreService } from "./base.service";
import { User } from "@/lib/types";

/**
 * User service — manages user profiles in Firestore.
 * Firebase Auth UIDs are stored as the document ID.
 */
class UserService extends BaseFirestoreService<User> {
  constructor() {
    super("users");
  }

  /**
   * Get user by Firebase Auth UID (document ID = UID)
   */
  async getByUid(uid: string): Promise<User | null> {
    return this.getById(uid);
  }

  /**
   * Get all users by role
   */
  async getByRole(role: string): Promise<User[]> {
    return this.getAll([{ field: "role", operator: "==", value: role }]);
  }

  /**
   * Get all active users
   */
  async getActiveUsers(): Promise<User[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: "active" }],
      "name",
      "asc"
    );
  }

  /**
   * Get users by branch
   */
  async getByBranch(branchId: string): Promise<User[]> {
    return this.getAll([{ field: "branch_id", operator: "==", value: branchId }]);
  }

  /**
   * Check if email is already associated with a user
   */
  async emailExists(email: string): Promise<boolean> {
    const users = await this.getAll([{ field: "email", operator: "==", value: email }]);
    return users.length > 0;
  }

  /**
   * Update last login timestamp
   */
  async updateLastLogin(userId: string): Promise<void> {
    const { Timestamp } = await import("firebase/firestore");
    await this.update(userId, { lastLoginAt: Timestamp.now() } as Partial<User>);
  }

  /**
   * Activate / deactivate a user
   */
  async setStatus(userId: string, status: "active" | "inactive"): Promise<void> {
    await this.update(userId, { status } as Partial<User>);
  }
}

export const userService = new UserService();
