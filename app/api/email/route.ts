/**
 * POST /api/email
 * ─────────────────────────────────────────────────────────────────────────────
 * Server-side email dispatch via nodemailer.
 * Admin / manager / system usage only.
 *
 * Body:
 * {
 *   to: string | string[]
 *   template: "welcome" | "password_reset" | "policy_expiry" | "renewal_reminder" | "custom"
 *
 *   // For `custom` template or subject override:
 *   subject?: string
 *   html?: string
 *   text?: string
 *
 *   // Template variables (merged into template):
 *   vars?: Record<string, string>
 * }
 *
 * Env vars required:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError, authError } from "@/lib/api/auth-middleware";
import nodemailer from "nodemailer";

// ── Template library ─────────────────────────────────────────────────────────

type TemplateVars = Record<string, string>;

interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

function renderTemplate(name: string, vars: TemplateVars): EmailTemplate | null {
  const get = (k: string) => vars[k] ?? `{${k}}`;

  switch (name) {
    case "welcome":
      return {
        subject: `Welcome to BPAF Insurance, ${get("name")}!`,
        html: `<p>Dear ${get("name")},</p><p>Welcome to BPAF Insurance. Your account has been created successfully.</p><p>Email: <strong>${get("email")}</strong><br>Temporary password: <strong>${get("password")}</strong></p><p>Please change your password upon first login.</p>`,
        text: `Welcome ${get("name")}. Your BPAF Insurance account is ready.\nEmail: ${get("email")}\nTemporary password: ${get("password")}`,
      };

    case "password_reset":
      return {
        subject: "BPAF Insurance – Password Reset",
        html: `<p>Dear ${get("name")},</p><p>A password reset was requested for your account.</p><p>Click the link below to reset your password (valid for 1 hour):</p><p><a href="${get("reset_link")}">${get("reset_link")}</a></p><p>If you didn't request this, please ignore this email.</p>`,
        text: `Password reset link (valid 1 hour):\n${get("reset_link")}`,
      };

    case "policy_expiry":
      return {
        subject: `BPAF – Policy ${get("policy_number")} Expiring Soon`,
        html: `<p>Dear ${get("customer_name")},</p><p>Your insurance policy <strong>${get("policy_number")}</strong> (${get("policy_type")}) is expiring on <strong>${get("expiry_date")}</strong>.</p><p>Please contact us to renew before the expiry date to avoid a lapse in coverage.</p>`,
        text: `Your policy ${get("policy_number")} expires on ${get("expiry_date")}. Please contact us to renew.`,
      };

    case "renewal_reminder":
      return {
        subject: `BPAF – Renewal Reminder for Policy ${get("policy_number")}`,
        html: `<p>Dear ${get("customer_name")},</p><p>This is a reminder that your policy <strong>${get("policy_number")}</strong> is due for renewal.</p><p>Next due date: <strong>${get("due_date")}</strong></p><p>Amount due: <strong>₹${get("amount")}</strong></p><p>Please arrange payment at your earliest convenience.</p>`,
        text: `Renewal reminder: Policy ${get("policy_number")} is due on ${get("due_date")} for ₹${get("amount")}.`,
      };

    default:
      return null;
  }
}

// ── Lazy transporter ─────────────────────────────────────────────────────────

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
}

// ── POST ──────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const caller = await requireAuth(req, ["admin", "manager"]);
  if (isAuthError(caller)) return authError(caller);

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return NextResponse.json({ error: "SMTP not configured." }, { status: 503 });
  }

  let body: {
    to: string | string[];
    template?: string;
    subject?: string;
    html?: string;
    text?: string;
    vars?: TemplateVars;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.to) {
    return NextResponse.json({ error: "Missing `to` field" }, { status: 422 });
  }

  let subject = body.subject ?? "(no subject)";
  let html    = body.html   ?? "";
  let text    = body.text   ?? "";

  if (body.template && body.template !== "custom") {
    const tmpl = renderTemplate(body.template, body.vars ?? {});
    if (!tmpl) {
      return NextResponse.json({ error: `Unknown template: ${body.template}` }, { status: 400 });
    }
    subject = body.subject ?? tmpl.subject;
    html    = tmpl.html;
    text    = tmpl.text;
  }

  if (!html && !text) {
    return NextResponse.json(
      { error: "Provide either `template`, `html`, or `text` in the body." },
      { status: 422 }
    );
  }

  const info = await getTransporter().sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: Array.isArray(body.to) ? body.to.join(", ") : body.to,
    subject,
    html: html || undefined,
    text: text || undefined,
  });

  return NextResponse.json({ messageId: info.messageId, accepted: info.accepted });
}
