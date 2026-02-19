/**
 * functions/src/index.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Cloud Functions entry point — exports all scheduled + trigger functions.
 *
 * Scheduled (Cloud Scheduler, Asia/Kolkata):
 *   markOverduePremiums      — 00:00 daily  — pending premiums past due → overdue
 *   markExpiredPolicies      — 00:05 daily  — active policies past end_date → expired
 *   generateRenewalReminders — 08:00 daily  — auto-create renewals + send reminders
 *   autoMarkAbsent           — 11:30 IST Mon–Sat — mark absent if no check-in
 *   weeklyAggregation        — 23:30 IST Sunday — weekly stats per branch
 *   monthlyReport            — 01:00 IST 1st of month — full monthly report
 *
 * Firestore Triggers:
 *   onPolicyWrite     — policies/{policyId}   — auto-create commission on create
 *   onAuditLogCreate  — audit_logs/{logId}    — send in-app notifications
 */

export { markOverduePremiums }      from "./scheduled/markOverduePremiums";
export { markExpiredPolicies }      from "./scheduled/markExpiredPolicies";
export { generateRenewalReminders } from "./scheduled/generateRenewalReminders";
export { autoMarkAbsent }           from "./scheduled/autoMarkAbsent";
export { weeklyAggregation }        from "./scheduled/weeklyAggregation";
export { monthlyReport }            from "./scheduled/monthlyReport";
export { onPolicyWrite }            from "./triggers/onPolicyWrite";
export { onAuditLogCreate }         from "./triggers/onAuditLogCreate";
