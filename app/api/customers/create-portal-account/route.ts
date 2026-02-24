/**
 * POST /api/customers/create-portal-account
 *
 * After creating a customer in Firestore, call this to:
 * 1. Create a Firebase Auth user (role=customer)
 * 2. Store mapping in `customer_portal_users`
 * 3. Send login credentials via email (Nodemailer)
 *
 * Body: { customerId, name, email, phone? }
 * Auth: Admin or Manager only
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { FieldValue } from "firebase-admin/firestore";
import nodemailer from "nodemailer";
import crypto from "crypto";

// ── Password generator ────────────────────────────────────────────────────────

function generatePassword(length = 10): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$!";
  const all = upper + lower + digits + symbols;

  let password = "";
  password += upper[crypto.randomInt(upper.length)];
  password += lower[crypto.randomInt(lower.length)];
  password += digits[crypto.randomInt(digits.length)];
  password += symbols[crypto.randomInt(symbols.length)];

  for (let i = password.length; i < length; i++) {
    password += all[crypto.randomInt(all.length)];
  }

  return password
    .split("")
    .sort(() => crypto.randomInt(3) - 1)
    .join("");
}

// ── Email sender ──────────────────────────────────────────────────────────────

async function sendCredentialEmail(
  toEmail: string,
  customerName: string,
  password: string,
  portalUrl: string
) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn("[create-portal] SMTP not configured, skipping email. Credentials:", {
      email: toEmail,
      password,
    });
    return null;
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: false,
    auth: { user: smtpUser, pass: smtpPass },
  });

  const from = process.env.SMTP_FROM || "BP & AF Insurance <noreply@bpaf.in>";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
    <tr>
      <td style="background:linear-gradient(135deg,#1e3a5f,#2563eb);padding:32px 24px;text-align:center;">
        <h1 style="margin:0;color:#fff;font-size:22px;letter-spacing:1px;">BP & AF Insurance</h1>
        <p style="margin:6px 0 0;color:#93c5fd;font-size:13px;">Customer Portal</p>
      </td>
    </tr>
    <tr>
      <td style="padding:32px 24px;">
        <h2 style="margin:0 0 16px;color:#1e293b;font-size:18px;">Welcome, ${customerName}!</h2>
        <p style="color:#475569;font-size:14px;line-height:1.6;">
          Your customer portal account has been created. You can now view your policies, track renewals, and download documents online.
        </p>
        <table width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
          <tr><td style="padding:20px;">
            <p style="margin:0 0 12px;font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Your Login Credentials</p>
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding:4px 0;color:#64748b;font-size:14px;width:80px;">Email:</td>
                <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;">${toEmail}</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:#64748b;font-size:14px;">Password:</td>
                <td style="padding:4px 0;color:#0f172a;font-size:14px;font-weight:600;font-family:monospace;letter-spacing:1px;">${password}</td>
              </tr>
            </table>
          </td></tr>
        </table>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="text-align:center;padding:8px 0 24px;">
            <a href="${portalUrl}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:12px 32px;border-radius:8px;font-size:14px;font-weight:600;">Log In to Your Portal</a>
          </td></tr>
        </table>
        <p style="color:#94a3b8;font-size:12px;line-height:1.5;margin:0;">
          For security, please change your password after first login.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fafc;padding:16px 24px;text-align:center;border-top:1px solid #e2e8f0;">
        <p style="margin:0;color:#94a3b8;font-size:11px;">&copy; ${new Date().getFullYear()} BP & AF Insurance Broker Pvt. Ltd.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return transporter.sendMail({
    from,
    to: toEmail,
    subject: "Your BP & AF Insurance Customer Portal Login",
    html,
  });
}

// ── Route Handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Debug: check if token is present
  const authHeader = req.headers.get("authorization") ?? "";
  console.log("[create-portal-account] Auth header present:", !!authHeader, "starts with Bearer:", authHeader.startsWith("Bearer "), "token length:", authHeader.slice(7).length);

  const caller = await requireAuth(req, ["admin", "manager"]);
  if (isAuthError(caller)) {
    console.log("[create-portal-account] Auth failed:", caller);
    return authError(caller);
  }
  console.log("[create-portal-account] Auth success — uid:", caller.uid, "role:", caller.role);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { customerId, name, email, phone } = body as {
    customerId: string;
    name: string;
    email: string;
    phone?: string;
  };

  if (!customerId || !name || !email) {
    return NextResponse.json(
      { error: "Missing required fields: customerId, name, email" },
      { status: 400 }
    );
  }

  try {
    // Check if portal account already exists
    const existingSnap = await adminDb
      .collection("customer_portal_users")
      .where("customer_id", "==", customerId)
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      return NextResponse.json(
        { message: "Portal account already exists", existing: true },
        { status: 200 }
      );
    }

    // Generate password
    const plainPassword = generatePassword(10);

    // Create or update Firebase Auth user
    let firebaseUid: string;
    try {
      const userRecord = await adminAuth.createUser({
        email: email as string,
        password: plainPassword,
        displayName: name as string,
        disabled: false,
      });
      firebaseUid = userRecord.uid;
      await adminAuth.setCustomUserClaims(firebaseUid, { role: "customer" });
    } catch (authErr: unknown) {
      if (
        typeof authErr === "object" &&
        authErr !== null &&
        "code" in authErr &&
        (authErr as { code: string }).code === "auth/email-already-exists"
      ) {
        const existing = await adminAuth.getUserByEmail(email as string);
        firebaseUid = existing.uid;
        await adminAuth.updateUser(firebaseUid, { password: plainPassword });
        await adminAuth.setCustomUserClaims(firebaseUid, { role: "customer" });
      } else {
        throw authErr;
      }
    }

    // Store in Firestore
    await adminDb
      .collection("customer_portal_users")
      .doc(firebaseUid)
      .set({
        customer_id: customerId,
        firebase_uid: firebaseUid,
        name,
        email,
        phone: phone || "",
        is_active: true,
        first_login: false,
        created_at: FieldValue.serverTimestamp(),
        updated_at: FieldValue.serverTimestamp(),
        created_by: caller.uid,
      });

    // Send email
    const portalUrl = process.env.CUSTOMER_PORTAL_URL || "http://localhost:3001";
    let emailSent = false;
    try {
      await sendCredentialEmail(email as string, name as string, plainPassword, portalUrl);
      emailSent = true;
    } catch (emailErr) {
      console.error("[create-portal-account] Email failed:", emailErr);
    }

    return NextResponse.json({
      success: true,
      firebase_uid: firebaseUid,
      email_sent: emailSent,
      portal_email: email,
      portal_password: plainPassword,
      portal_url: portalUrl,
      message: emailSent
        ? `Portal account created & credentials sent to ${email}`
        : `Portal account created but email failed — password: ${plainPassword}`,
    });
  } catch (err) {
    console.error("[create-portal-account] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
