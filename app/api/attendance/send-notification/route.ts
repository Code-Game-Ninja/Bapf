/**
 * POST /api/attendance/send-notification
 * ─────────────────────────────────────────────────────────────────────────────
 * Send attendance-related email notifications.
 *
 * Allowed roles: admin, manager
 *
 * Body:
 * {
 *   type:      "late_checkin" | "absent_reminder" | "early_checkout";
 *   user_id:   string;              // Target employee UID
 *   message?:  string;              // Optional custom message (for absent_reminder)
 *   // For late_checkin — extra data auto-fetched from attendance record
 *   attendance_id?: string;
 *   // For early_checkout
 *   checkout_time?: string;
 *   reason?:       string;
 * }
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminDb } from "@/lib/firebase/admin";
import { emailService, setEmailCompanyName, setEmailCompanyEmail, setEmailCompanyPhone } from "@/lib/services/email.service";
import { protect } from "@/lib/api/protect";

const NOTIFICATION_TYPES = ["late_checkin", "absent_reminder", "early_checkout"] as const;
type NotificationType = (typeof NOTIFICATION_TYPES)[number];

interface RequestBody {
  type: NotificationType;
  user_id: string;
  message?: string;
  attendance_id?: string;
  checkout_time?: string;
  reason?: string;
}

export async function POST(req: NextRequest) {
  const blocked = protect(req, { maxRequests: 20, windowMs: 60_000 });
  if (blocked) return blocked;

  // ── Auth: admin, manager, or employee (employee can only self-notify for late_checkin) ──
  const caller = await requireAuth(req, ["admin", "manager", "employee"]);
  if (isAuthError(caller)) return authError(caller);

  // ── Parse body ──
  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.user_id) {
    return NextResponse.json({ error: "Missing `user_id`" }, { status: 422 });
  }

  if (!body.type || !NOTIFICATION_TYPES.includes(body.type)) {
    return NextResponse.json(
      { error: `Invalid \`type\`. Must be one of: ${NOTIFICATION_TYPES.join(", ")}` },
      { status: 422 },
    );
  }

  // Employees can ONLY trigger late_checkin notifications for themselves
  if (caller.role === "employee") {
    if (body.type !== "late_checkin" || body.user_id !== caller.uid) {
      return NextResponse.json(
        { error: "Employees can only trigger late check-in notices for themselves" },
        { status: 403 },
      );
    }
  }

  try {
    // ── Fetch target employee ──
    const userSnap = await adminDb.collection("users").doc(body.user_id).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const targetUser = userSnap.data()!;
    if (!targetUser.email) {
      return NextResponse.json({ error: "User has no email address" }, { status: 422 });
    }

    const employeeName = targetUser.name || targetUser.email;

    // ── Fetch office settings ──
    const [startSnap, thresholdSnap, companySnap, emailEnabledSnap, companyEmailSnap, companyPhoneSnap] = await Promise.all([
      adminDb.collection("system_config").doc("office_start_time").get(),
      adminDb.collection("system_config").doc("late_threshold_minutes").get(),
      adminDb.collection("system_config").doc("company_name").get(),
      adminDb.collection("system_config").doc("email_notifications_enabled").get(),
      adminDb.collection("system_config").doc("company_email").get(),
      adminDb.collection("system_config").doc("company_phone").get(),
    ]);
    const officeStartTime = startSnap.exists ? String(startSnap.data()!.value) : "09:00";
    const lateThreshold = thresholdSnap.exists ? parseInt(String(thresholdSnap.data()!.value), 10) : 15;
    if (companySnap.exists) setEmailCompanyName(String(companySnap.data()!.value));
    if (companyEmailSnap.exists) setEmailCompanyEmail(String(companyEmailSnap.data()!.value));
    if (companyPhoneSnap.exists) setEmailCompanyPhone(String(companyPhoneSnap.data()!.value));
    const emailEnabled = emailEnabledSnap.exists ? emailEnabledSnap.data()!.value !== false : true;
    if (!emailEnabled) {
      return NextResponse.json({ error: "Email notifications are disabled in settings" }, { status: 403 });
    }

    // ── Fetch sender name ──
    const callerSnap = await adminDb.collection("users").doc(caller.uid).get();
    const senderName = callerSnap.exists ? (callerSnap.data()!.name || caller.email) : caller.email;

    const today = new Date();
    const todayStr = today.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    let result: { messageId?: string } | undefined;

    // ── Route by notification type ──
    switch (body.type) {
      case "late_checkin": {
        // Fetch the attendance record to get check-in time
        let checkInTimeStr = "N/A";
        let lateByMinutes = 0;

        if (body.attendance_id) {
          const attSnap = await adminDb.collection("attendance").doc(body.attendance_id).get();
          if (attSnap.exists) {
            const att = attSnap.data()!;
            if (att.check_in) {
              const checkInDate = att.check_in.toDate
                ? att.check_in.toDate()
                : new Date(att.check_in);
              checkInTimeStr = checkInDate.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              });

              // Calculate late-by
              const [startH, startM] = officeStartTime.split(":").map(Number);
              const cutoff = new Date(
                checkInDate.getFullYear(),
                checkInDate.getMonth(),
                checkInDate.getDate(),
                startH,
                startM + lateThreshold,
              );
              lateByMinutes = Math.max(
                0,
                Math.round((checkInDate.getTime() - cutoff.getTime()) / 60000),
              );
            }
          }
        }

        result = await emailService.sendLateCheckIn(targetUser.email, {
          employeeName,
          date: todayStr,
          checkInTime: checkInTimeStr,
          officeStartTime,
          lateByMinutes,
        });
        break;
      }

      case "absent_reminder": {
        result = await emailService.sendAbsentReminder(targetUser.email, {
          employeeName,
          date: todayStr,
          senderName,
          message: body.message,
        });
        break;
      }

      case "early_checkout": {
        result = await emailService.sendEarlyCheckoutNotice(targetUser.email, {
          employeeName,
          date: todayStr,
          checkOutTime: body.checkout_time || "N/A",
          approvedBy: senderName,
          reason: body.reason || "No reason provided",
        });
        break;
      }
    }

    // ── Also create in-app notification ──
    await adminDb.collection("notifications").add({
      user_id: body.user_id,
      title:
        body.type === "late_checkin"
          ? "Late Check-In Notice"
          : body.type === "absent_reminder"
            ? "Attendance Reminder"
            : "Early Checkout Approved",
      message:
        body.type === "late_checkin"
          ? `You were marked late today (${todayStr}).`
          : body.type === "absent_reminder"
            ? `You haven't checked in today. Please check in or inform your manager.`
            : `Your early checkout has been approved.`,
      type: "attendance",
      read: false,
      link: "/dashboard/attendance",
      created_at: new Date(),
    });

    return NextResponse.json({
      success: true,
      messageId: result?.messageId,
      sentTo: targetUser.email,
      notificationType: body.type,
    });
  } catch (err) {
    console.error("[attendance/send-notification] Error:", err);
    return NextResponse.json(
      { error: "Failed to send attendance notification" },
      { status: 500 },
    );
  }
}
