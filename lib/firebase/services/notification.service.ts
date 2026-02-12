import { BaseFirestoreService } from "./base.service";
import { Notification } from "@/lib/types";

/**
 * NotificationService — manages in-app notifications.
 * Each notification belongs to a user and tracks read state.
 */
class NotificationService extends BaseFirestoreService<Notification> {
  constructor() {
    super("notifications");
  }

  /**
   * Get all notifications for a user (newest first)
   */
  async getByUser(userId: string): Promise<Notification[]> {
    return this.getAll(
      [{ field: "user_id", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get unread notifications for a user
   */
  async getUnreadByUser(userId: string): Promise<Notification[]> {
    return this.getAll(
      [
        { field: "user_id", operator: "==", value: userId },
        { field: "read", operator: "==", value: false },
      ],
      "createdAt",
      "desc"
    );
  }

  /**
   * Get unread count for a user
   */
  async getUnreadCount(userId: string): Promise<number> {
    const unread = await this.getUnreadByUser(userId);
    return unread.length;
  }

  /**
   * Mark a single notification as read
   */
  async markAsRead(notificationId: string): Promise<void> {
    await this.update(notificationId, { read: true } as Partial<Notification>);
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string): Promise<void> {
    const unread = await this.getUnreadByUser(userId);
    const promises = unread.map((n) =>
      this.update(n.id, { read: true } as Partial<Notification>)
    );
    await Promise.all(promises);
  }

  /**
   * Send a notification to a user
   */
  async send(data: {
    user_id: string;
    title: string;
    message: string;
    type: Notification["type"];
    link?: string;
  }): Promise<string> {
    return this.create({
      ...data,
      read: false,
    });
  }

  /**
   * Send a notification to multiple users
   */
  async broadcast(
    userIds: string[],
    data: {
      title: string;
      message: string;
      type: Notification["type"];
      link?: string;
    }
  ): Promise<string[]> {
    const promises = userIds.map((uid) =>
      this.send({ user_id: uid, ...data })
    );
    return Promise.all(promises);
  }

  /**
   * Delete all notifications for a user
   */
  async clearAll(userId: string): Promise<void> {
    const all = await this.getByUser(userId);
    const promises = all.map((n) => this.delete(n.id));
    await Promise.all(promises);
  }

  /**
   * Get notifications by type for a user
   */
  async getByType(
    userId: string,
    type: Notification["type"]
  ): Promise<Notification[]> {
    return this.getAll(
      [
        { field: "user_id", operator: "==", value: userId },
        { field: "type", operator: "==", value: type },
      ],
      "createdAt",
      "desc"
    );
  }
}

export const notificationService = new NotificationService();
