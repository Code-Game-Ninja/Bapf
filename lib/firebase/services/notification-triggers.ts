import { notificationService } from "./notification.service";
import { userService } from "./user.service";
import { customerService } from "./customer.service";
import { emailService } from "@/lib/services/email.service";
import { Policy, User } from "@/lib/types";

/**
 * NotificationTriggers — auto-create notifications on key events.
 * Call these from application code when events occur.
 */
class NotificationTriggers {
  // ---- Policy Events ----

  /**
   * Skip notifications for archived/cancelled policies
   */
  private isPolicyInactive(policy: Policy): boolean {
    return policy.status === "archived" || policy.status === "cancelled";
  }

  /**
   * Notify when a policy is about to expire (approaching expiry).
   */
  async onPolicyExpiryApproaching(
    policy: Policy,
    daysRemaining: number
  ): Promise<void> {
    if (this.isPolicyInactive(policy)) return;
    const recipients: string[] = [];

    // Notify the assigned employee
    if (policy.assigned_to) {
      recipients.push(policy.assigned_to);
    }

    // Notify managers in the same branch
    if (policy.branch_id) {
      const managers = await userService.getByRole("manager");
      managers
        .filter((m) => m.branch_id === policy.branch_id && m.status === "active")
        .forEach((m) => recipients.push(m.id));
    }

    const unique = [...new Set(recipients)];
    if (unique.length === 0) return;

    await notificationService.broadcast(unique, {
      title: "Policy Expiry Alert",
      message: `Policy ${policy.policy_number} (${policy.customer_name}) expires in ${daysRemaining} days.`,
      type: "policy_expiry",
      link: `/dashboard/policies/${policy.id}`,
    });

    // Send email to customer if email exists
    if (policy.customer_id) {
      const customer = await customerService.getById(policy.customer_id);
      if (customer?.email) {
        const agent = policy.assigned_to
          ? await userService.getById(policy.assigned_to)
          : null;
        await emailService.sendPolicyExpiryReminder(customer.email, {
          customerName: customer.name || policy.customer_name || "Customer",
          policyNumber: policy.policy_number,
          policyType: policy.policy_type,
          expiryDate: policy.end_date && typeof policy.end_date === "object" && "toDate" in policy.end_date
            ? policy.end_date.toDate().toLocaleDateString("en-IN")
            : String(policy.end_date),
          daysRemaining,
          agentName: agent?.name || "Your Agent",
          agentPhone: agent?.phone,
        });
      }
    }
  }

  /**
   * Notify when a new policy is created and assigned to an employee.
   */
  async onPolicyCreated(policy: Policy, createdByName: string): Promise<void> {
    if (this.isPolicyInactive(policy)) return;
    if (!policy.assigned_to) return;

    await notificationService.send({
      user_id: policy.assigned_to,
      title: "New Policy Assigned",
      message: `${createdByName} assigned policy ${policy.policy_number} (${policy.customer_name}) to you.`,
      type: "assignment",
      link: `/dashboard/policies/${policy.id}`,
    });
  }

  /**
   * Notify when a policy is updated.
   */
  async onPolicyUpdated(
    policy: Policy,
    updatedByName: string
  ): Promise<void> {
    if (this.isPolicyInactive(policy)) return;
    if (!policy.assigned_to) return;

    await notificationService.send({
      user_id: policy.assigned_to,
      title: "Policy Updated",
      message: `${updatedByName} updated policy ${policy.policy_number}.`,
      type: "system",
      link: `/dashboard/policies/${policy.id}`,
    });
  }

  // ---- Renewal Events ----

  /**
   * Notify when a renewal status changes.
   */
  async onRenewalStatusChanged(
    policyId: string,
    policyNumber: string,
    newStatus: string,
    updatedByName: string,
    assignedTo?: string
  ): Promise<void> {
    const recipients: string[] = [];

    // Notify assigned employee
    if (assignedTo) recipients.push(assignedTo);

    // Notify admins
    const admins = await userService.getByRole("admin");
    admins
      .filter((a) => a.status === "active")
      .forEach((a) => recipients.push(a.id));

    const unique = [...new Set(recipients)];
    if (unique.length === 0) return;

    await notificationService.broadcast(unique, {
      title: "Renewal Status Updated",
      message: `Renewal for policy ${policyNumber} changed to "${newStatus}" by ${updatedByName}.`,
      type: "renewal",
      link: `/dashboard/renewals`,
    });
  }

  // ---- Attendance Events ----

  /**
   * Notify manager when an employee is late or absent.
   */
  async onAttendanceIssue(
    employee: User,
    issueType: "late" | "absent",
    date: string
  ): Promise<void> {
    const recipients: string[] = [];

    // Notify managers in the same branch
    if (employee.branch_id) {
      const managers = await userService.getByRole("manager");
      managers
        .filter((m) => m.branch_id === employee.branch_id && m.status === "active")
        .forEach((m) => recipients.push(m.id));
    }

    // Notify admins
    const admins = await userService.getByRole("admin");
    admins
      .filter((a) => a.status === "active")
      .forEach((a) => recipients.push(a.id));

    const unique = [...new Set(recipients)];
    if (unique.length === 0) return;

    const issueText = issueType === "late" ? "checked in late" : "was absent";

    await notificationService.broadcast(unique, {
      title: `Attendance: ${issueType === "late" ? "Late Check-In" : "Absent"}`,
      message: `${employee.name} ${issueText} on ${date}.`,
      type: "attendance",
      link: `/dashboard/attendance`,
    });
  }

  // ---- Commission Events ----

  /**
   * Notify an agent when their commission is paid out.
   */
  async onCommissionPayout(
    userId: string,
    amount: number,
    policyCount: number
  ): Promise<void> {
    await notificationService.send({
      user_id: userId,
      title: "Commission Payout",
      message: `Your commission of ₹${amount.toLocaleString("en-IN")} for ${policyCount} ${policyCount === 1 ? "policy" : "policies"} has been processed.`,
      type: "commission",
      link: `/dashboard/commissions`,
    });

    // Send email to agent
    const user = await userService.getById(userId);
    if (user?.email) {
      await emailService.sendCommissionPayout(user.email, {
        agentName: user.name,
        amount,
        policyCount,
        period: new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      });
    }
  }

  // ---- System Events ----

  /**
   * Notify admins about a system event.
   */
  async notifyAdmins(
    title: string,
    message: string,
    link?: string
  ): Promise<void> {
    const admins = await userService.getByRole("admin");
    const ids = admins
      .filter((a) => a.status === "active")
      .map((a) => a.id);

    if (ids.length === 0) return;

    await notificationService.broadcast(ids, {
      title,
      message,
      type: "system",
      link,
    });
  }
}

export const notificationTriggers = new NotificationTriggers();
