/**
 * POST /api/email/send-reminder
 * ─────────────────────────────────────────────────────────────────────────────
 * Send a payment / renewal / expiry reminder email to a customer.
 *
 * Allowed roles: admin, manager, employee (employee only for their assigned policies).
 *
 * Body:
 * {
 *   policy_id: string;          // Required — the policy to remind about
 *   renewal_id?: string;        // Optional — if reminding about a specific renewal
 *   type: "policy_expiry" | "payment_due";  // Reminder type
 * }
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { emailService, setEmailCompanyName, setEmailCompanyEmail, setEmailCompanyPhone, setPolicyEmailTemplate, setRenewalEmailTemplate } from "@/lib/services/email.service";
import { protect } from "@/lib/api/protect";

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 10, windowMs: 60_000 });
  if (blocked) return blocked;

  // Allow admin, manager, AND employee
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  // ── Parse body ──
  let body: { policy_id: string; renewal_id?: string; type: "policy_expiry" | "payment_due" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.policy_id) {
    return NextResponse.json({ error: "Missing `policy_id`" }, { status: 422 });
  }

  if (!body.type || !["policy_expiry", "payment_due"].includes(body.type)) {
    return NextResponse.json(
      { error: "Invalid `type`. Must be 'policy_expiry' or 'payment_due'" },
      { status: 422 }
    );
  }

  try {
    // ── Read email settings ──
    const [companySnap, emailEnabledSnap, companyEmailSnap, companyPhoneSnap, policyTplSnap, renewalTplSnap] = await Promise.all([
      adminDb.collection("system_config").doc("company_name").get(),
      adminDb.collection("system_config").doc("email_notifications_enabled").get(),
      adminDb.collection("system_config").doc("company_email").get(),
      adminDb.collection("system_config").doc("company_phone").get(),
      adminDb.collection("system_config").doc("policy_email_template").get(),
      adminDb.collection("system_config").doc("renewal_email_template").get(),
    ]);
    if (companySnap.exists) setEmailCompanyName(String(companySnap.data()!.value));
    if (companyEmailSnap.exists) setEmailCompanyEmail(String(companyEmailSnap.data()!.value));
    if (companyPhoneSnap.exists) setEmailCompanyPhone(String(companyPhoneSnap.data()!.value));
    if (policyTplSnap.exists) setPolicyEmailTemplate(String(policyTplSnap.data()!.value || ""));
    if (renewalTplSnap.exists) setRenewalEmailTemplate(String(renewalTplSnap.data()!.value || ""));
    const emailEnabled = emailEnabledSnap.exists ? emailEnabledSnap.data()!.value !== false : true;
    if (!emailEnabled) {
      return NextResponse.json({ error: "Email notifications are disabled in settings" }, { status: 403 });
    }

    // ── Fetch policy ──
    const policySnap = await adminDb.collection("policies").doc(body.policy_id).get();
    if (!policySnap.exists) {
      return NextResponse.json({ error: "Policy not found" }, { status: 404 });
    }
    const policy = policySnap.data()!;

    // ── Employee permission check: can only remind for their assigned policies ──
    if (caller.role === "employee" && policy.assigned_to !== caller.uid) {
      return NextResponse.json(
        { error: "You can only send reminders for policies assigned to you" },
        { status: 403 }
      );
    }

    // ── Fetch customer ──
    const customerSnap = await adminDb.collection("customers").doc(policy.customer_id).get();
    if (!customerSnap.exists) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    const customer = customerSnap.data()!;

    if (!customer.email) {
      return NextResponse.json({ error: "Customer has no email address" }, { status: 422 });
    }

    // ── Fetch assigned agent info ──
    let agentName = "Your Insurance Agent";
    let agentPhone: string | undefined;
    if (policy.assigned_to) {
      const agentSnap = await adminDb.collection("users").doc(policy.assigned_to).get();
      if (agentSnap.exists) {
        const agent = agentSnap.data()!;
        agentName = agent.name || agentName;
        agentPhone = agent.phone;
      }
    }

    // ── Fetch renewal if provided ──
    let renewalDueDate: string | undefined;
    if (body.renewal_id) {
      const renewalSnap = await adminDb.collection("renewals").doc(body.renewal_id).get();
      if (renewalSnap.exists) {
        const renewal = renewalSnap.data()!;
        if (renewal.due_date) {
          const d = renewal.due_date.toDate
            ? renewal.due_date.toDate()
            : new Date(renewal.due_date);
          renewalDueDate = d.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
        }
      }
    }

    // ── Format dates ──
    const endDate = policy.end_date?.toDate
      ? policy.end_date.toDate()
      : policy.end_date?.seconds
        ? new Date(policy.end_date.seconds * 1000)
        : null;

    const expiryDateStr = endDate
      ? endDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      : "N/A";

    const daysRemaining = endDate
      ? Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : 0;

    // ── Format premium ──
    const premiumAmount = policy.premium_amount
      ? Number(policy.premium_amount).toLocaleString("en-IN")
      : "N/A";

    // ── Send email based on type ──
    let result;

    if (body.type === "policy_expiry") {
      result = await emailService.sendPolicyExpiryReminder(customer.email, {
        customerName: customer.name || "Valued Customer",
        policyNumber: policy.policy_number || "N/A",
        policyType: policy.policy_type || "Insurance",
        expiryDate: expiryDateStr,
        daysRemaining: Math.max(daysRemaining, 0),
        agentName,
        agentPhone,
      });
    } else {
      // payment_due — use the dedicated payment reminder template
      result = await emailService.sendPaymentReminder(customer.email, {
        customerName: customer.name || "Valued Customer",
        policyNumber: policy.policy_number || "N/A",
        policyType: policy.policy_type || "Insurance",
        premiumAmount,
        dueDate: renewalDueDate || expiryDateStr,
        daysOverdue: daysRemaining < 0 ? Math.abs(daysRemaining) : 0,
        agentName,
        agentPhone,
      });
    }

    if (!result.success) {
      return NextResponse.json(
        { error: `Failed to send email: ${result.error}` },
        { status: 500 }
      );
    }

    // ── Audit log ──
    try {
      await adminDb.collection("audit_logs").add({
        user_id: caller.uid,
        user_name: caller.email,
        action: "email_reminder",
        module: body.type === "policy_expiry" ? "policies" : "renewals",
        details: `Sent ${body.type} reminder email to ${customer.email} for policy ${policy.policy_number}`,
        createdAt: new Date(),
      });
    } catch {
      // Non-critical — don't fail the request
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      sentTo: customer.email,
    });
  } catch (err) {
    console.error("[send-reminder] Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
