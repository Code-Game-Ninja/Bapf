import { Timestamp } from "firebase/firestore";
import { BaseFirestoreService } from "./base.service";
import { EarlyCheckoutRequest, EarlyCheckoutStatus } from "@/lib/types";
import { attendanceService } from "./attendance.service";
import { notificationService } from "./notification.service";

/**
 * EarlyCheckoutService — manages early checkout requests.
 * Employees submit requests; admin/manager approves or rejects.
 * On approval, the system performs the checkout automatically.
 */
class EarlyCheckoutService extends BaseFirestoreService<EarlyCheckoutRequest> {
  constructor() {
    super("early_checkout_requests");
  }

  /**
   * Submit an early checkout request
   */
  async submitRequest(data: {
    user_id: string;
    user_name: string;
    attendance_id: string;
    date: string;
    reason: string;
  }): Promise<string> {
    // Check for existing pending request for this user today
    const existing = await this.getPendingByUserAndDate(data.user_id, data.date);
    if (existing) {
      throw new Error("You already have a pending early checkout request for today");
    }

    return this.create({
      ...data,
      status: "pending" as EarlyCheckoutStatus,
    } as Omit<EarlyCheckoutRequest, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Approve a request — performs checkout automatically
   */
  async approve(
    requestId: string,
    reviewerName: string
  ): Promise<void> {
    const request = await this.getById(requestId);
    if (!request) throw new Error("Request not found");
    if (request.status !== "pending") throw new Error("Request already reviewed");

    // Update request status
    await this.update(requestId, {
      status: "approved" as EarlyCheckoutStatus,
      reviewed_by: reviewerName,
      reviewed_at: Timestamp.now(),
    } as Partial<EarlyCheckoutRequest>);

    // Perform the actual checkout
    try {
      await attendanceService.checkOut(request.user_id);
    } catch {
      // If checkout fails (already checked out, etc.), still mark approved
    }

    // Notify the employee
    await notificationService.send({
      user_id: request.user_id,
      title: "Early Checkout Approved",
      message: `Your early checkout request for ${request.date} has been approved by ${reviewerName}.`,
      type: "attendance",
      link: "/dashboard/attendance",
    }).catch(() => {});
  }

  /**
   * Reject a request
   */
  async reject(
    requestId: string,
    reviewerName: string,
    reviewNote?: string
  ): Promise<void> {
    const request = await this.getById(requestId);
    if (!request) throw new Error("Request not found");
    if (request.status !== "pending") throw new Error("Request already reviewed");

    const updateData: Record<string, unknown> = {
      status: "rejected" as EarlyCheckoutStatus,
      reviewed_by: reviewerName,
      reviewed_at: Timestamp.now(),
    };
    if (reviewNote) updateData.review_note = reviewNote;

    await this.update(requestId, updateData as Partial<EarlyCheckoutRequest>);

    // Notify the employee
    await notificationService.send({
      user_id: request.user_id,
      title: "Early Checkout Rejected",
      message: `Your early checkout request for ${request.date} was rejected by ${reviewerName}.${reviewNote ? ` Reason: ${reviewNote}` : ""}`,
      type: "attendance",
      link: "/dashboard/attendance",
    }).catch(() => {});
  }

  // ---- Read ----

  /** Get pending request for a user on a specific date */
  async getPendingByUserAndDate(
    userId: string,
    dateStr: string
  ): Promise<EarlyCheckoutRequest | null> {
    const results = await this.getAll([
      { field: "user_id", operator: "==", value: userId },
      { field: "date", operator: "==", value: dateStr },
      { field: "status", operator: "==", value: "pending" },
    ]);
    return results[0] || null;
  }

  /** Get all pending requests (admin view) */
  async getPendingRequests(): Promise<EarlyCheckoutRequest[]> {
    return this.getAll(
      [{ field: "status", operator: "==", value: "pending" }],
      "createdAt",
      "desc"
    );
  }

  /** Get all requests for a specific date */
  async getByDate(dateStr: string): Promise<EarlyCheckoutRequest[]> {
    return this.getAll(
      [{ field: "date", operator: "==", value: dateStr }],
      "createdAt",
      "desc"
    );
  }

  /** Get requests by user */
  async getByUser(userId: string): Promise<EarlyCheckoutRequest[]> {
    return this.getAll(
      [{ field: "user_id", operator: "==", value: userId }],
      "createdAt",
      "desc"
    );
  }
}

export const earlyCheckoutService = new EarlyCheckoutService();
