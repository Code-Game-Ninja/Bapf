# BP & AF Insurance — Email & Notification System Report

> **Generated:** Phase 24 Update  
> **Project:** BAPF Insurance Management System  
> **Scan Method:** Full codebase semantic analysis + manual file audit

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Email Service Architecture](#email-service-architecture)
3. [Email Templates Inventory](#email-templates-inventory)
4. [API Endpoints](#api-endpoints)
5. [Attendance Email Notification System (NEW)](#attendance-email-notification-system-new)
6. [In-App Notification System](#in-app-notification-system)
7. [Scheduled Cloud Functions](#scheduled-cloud-functions)
8. [Admin Settings Integration](#admin-settings-integration)
9. [UI Trigger Points](#ui-trigger-points)
10. [Permission Matrix](#permission-matrix)
11. [Files Modified / Created](#files-modified--created)
12. [Architecture Diagram](#architecture-diagram)

---

## 1. System Overview

The BAPF system has a **dual notification layer**:

| Layer | Transport | Storage | Trigger |
|-------|-----------|---------|---------|
| **Email** | Nodemailer → Gmail SMTP | None (fire-and-forget) | Manual (UI buttons) + Auto (check-in) |
| **In-App** | Firestore `notifications` collection | Firestore | Manual + Auto + Cloud Functions |

Both layers are used together — every email action also creates a matching in-app notification for audit trail and real-time UI updates.

---

## 2. Email Service Architecture

**File:** `lib/services/email.service.ts`

```
Nodemailer Transporter (Gmail SMTP)
        │
   EmailService class (singleton: emailService)
        │
   ┌────┴────────────────────────────┐
   │  TEMPLATES object               │
   │  ─ welcome                      │
   │  ─ policyExpiryReminder         │
   │  ─ paymentReminder              │
   │  ─ renewalConfirmation          │
   │  ─ commissionPayout             │
   │  ─ passwordReset                │
   │  ─ lateCheckIn          (NEW)   │
   │  ─ absentReminder       (NEW)   │
   │  ─ earlyCheckoutNotice  (NEW)   │
   │  ─ generic                      │
   └─────────────────────────────────┘
        │
   Convenience methods:
   ─ send({ to, subject, html })
   ─ verify()
   ─ sendWelcome()
   ─ sendPolicyExpiryReminder()
   ─ sendPaymentReminder()
   ─ sendRenewalConfirmation()
   ─ sendCommissionPayout()
   ─ sendPasswordReset()
   ─ sendLateCheckIn()           (NEW)
   ─ sendAbsentReminder()        (NEW)
   ─ sendEarlyCheckoutNotice()   (NEW)
   ─ sendGeneric()
   ─ sendBulk()
```

**SMTP Config:**
- Host: `smtp.gmail.com` / Port: `587`
- Auth: `chiragmishra2511@gmail.com` (App Password)
- From: `"BP & AF Insurance" <chiragmishra2511@gmail.com>`
- XSS protection: All template data passed through `esc()` HTML sanitizer

---

## 3. Email Templates Inventory

### Existing Templates (Pre-Phase 24)

| # | Template Key | Purpose | Sent To | Parameters |
|---|---|---|---|---|
| 1 | `welcome` | New user welcome | Employee | `name`, `email`, `tempPassword`, `loginUrl` |
| 2 | `policyExpiryReminder` | Policy about to expire | Customer | `customerName`, `policyNumber`, `policyType`, `expiryDate`, `daysRemaining`, `agentName`, `agentPhone` |
| 3 | `paymentReminder` | Premium payment overdue | Customer | `customerName`, `policyNumber`, `policyType`, `premiumAmount`, `dueDate`, `daysOverdue`, `agentName`, `agentPhone` |
| 4 | `renewalConfirmation` | Renewal processed | Customer | `customerName`, `policyNumber`, `newExpiryDate`, `premiumAmount` |
| 5 | `commissionPayout` | Commission paid | Agent | `agentName`, `amount`, `period`, `policyCount`, `details[]` |
| 6 | `passwordReset` | Password reset link | User | `name`, `resetLink`, `expiresIn` |
| 7 | `generic` | General-purpose | Any | `recipientName`, `title`, `body`, `ctaText?`, `ctaUrl?` |

### New Templates (Phase 24 — Attendance)

| # | Template Key | Purpose | Sent To | Parameters |
|---|---|---|---|---|
| 8 | `lateCheckIn` | Late arrival notice | Employee | `employeeName`, `date`, `checkInTime`, `officeStartTime`, `lateByMinutes` |
| 9 | `absentReminder` | Absent employee nudge | Employee | `employeeName`, `date`, `senderName`, `message?` |
| 10 | `earlyCheckoutNotice` | Early checkout approved | Employee | `employeeName`, `date`, `checkOutTime`, `approvedBy`, `reason` |

### Template Design

All templates share a consistent branded design:
- **Header:** Dark background (`#161616`) with brand name in signature coral (`#EEAE9D`)
- **Body:** Clean white with data tables, color-coded status indicators
- **Footer:** Gray with copyright and auto-notification disclaimer
- **Responsive:** Max-width 600px, inline styles for email client compatibility

---

## 4. API Endpoints

### `POST /api/email/send-reminder`
- **Purpose:** Policy expiry & payment due reminders
- **Auth:** admin, manager, employee (employee: own assigned policies only)
- **Body:** `{ policy_id, renewal_id?, type: "policy_expiry" | "payment_due" }`
- **Returns:** `{ success, messageId, sentTo }`
- **Side effects:** Creates Firestore audit log + in-app notification

### `POST /api/attendance/send-notification` (NEW)
- **Purpose:** Attendance-related email notifications
- **Auth:** admin, manager, employee (employee: only `late_checkin` for self)
- **Body:** `{ type, user_id, message?, attendance_id?, checkout_time?, reason? }`
- **Types:**
  - `late_checkin` — Sends late check-in notice with calculated "late by" minutes
  - `absent_reminder` — Sends absence nudge with optional custom message from sender
  - `early_checkout` — Sends early checkout approval confirmation
- **Returns:** `{ success, messageId, sentTo, notificationType }`
- **Side effects:** Creates Firestore in-app notification (type: `"attendance"`)

### `POST /api/email` (existing)
- **Purpose:** General email sending (used by customer portal account creation)
- **Auth:** admin, manager

---

## 5. Attendance Email Notification System (NEW)

### 5.1 Auto-Trigger: Late Check-In

**Flow:**
```
Employee clicks "Check In"
    → attendanceService.checkIn(userId, userName)
    → Reads system_config: office_start_time + late_threshold_minutes
    → If now > (officeStart + threshold): status = "late"
    → CheckInOutButton detects status === "late"
    → Auto-fires POST /api/attendance/send-notification
      { type: "late_checkin", user_id, attendance_id }
    → Employee receives email with:
        - Date, Office Start Time, Their Check-In Time, Late By (minutes)
    → In-app notification created
    → Toast: "You checked in late — a notification has been sent."
```

**Modified file:** `components/attendance/attendance-actions.tsx`

### 5.2 Manual Trigger: Absent Employee Reminder

**Flow:**
```
Admin/Manager opens Attendance → Team tab
    → Sees employee with status "absent" or "late"
    → Clicks amber Mail (✉) icon in Actions column
    → handleSendAttendanceReminder() fires
    → POST /api/attendance/send-notification
      { type: "absent_reminder" | "late_checkin", user_id, attendance_id }
    → Employee receives email
    → Toast: "Absent reminder sent to {name}"
```

**Modified file:** `app/dashboard/attendance/page.tsx`

### 5.3 Auto-Trigger: Early Checkout Approval

**Flow:**
```
Employee requests early checkout (via EarlyCheckoutDialog)
    → Admin/Manager clicks "Approve" in EarlyCheckoutRequestsPanel
    → handleApprove():
        1. earlyCheckoutService.approve()
        2. attendanceService.checkOut()
        3. In-app notification broadcast
        4. POST /api/attendance/send-notification (NEW)
           { type: "early_checkout", user_id, checkout_time, reason }
    → Employee receives email confirmation with:
        - Date, Checkout Time, Reason, Approved By
```

**Modified file:** `components/attendance/early-checkout.tsx`

---

## 6. In-App Notification System

**Service:** `lib/services/notification.service.ts`

| Method | Purpose |
|--------|---------|
| `create(data)` | Single notification to one user |
| `broadcast(recipientIds, data)` | Batch write to multiple users |
| `markRead(id)` | Mark one as read |
| `markAllRead(userId)` | Mark all as read for a user |
| `getUnreadCount(userId)` | Count badge |
| `getUserNotifications(userId)` | List with pagination |
| `clearAll(userId)` | Delete all for a user |

**Notification Types:** `policy_expiry`, `renewal`, `assignment`, `attendance`, `commission`, `system`

**UI:** Full notifications page at `/dashboard/notifications` with filtering, bulk actions, and real-time bell badge.

---

## 7. Scheduled Cloud Functions

| Function | Schedule | What It Does |
|----------|----------|--------------|
| `generateRenewalReminders` | Daily | Auto-creates renewal records for expiring policies; sends in-app notifications at 30/15/7 days |
| `markExpiredPolicies` | Daily | Marks policies as expired; sends in-app notification to assigned agent |

> **Note:** These Cloud Functions send in-app notifications only (not emails). Email reminders are triggered manually via UI buttons.

---

## 8. Admin Settings Integration

The attendance email system respects all admin-configurable settings:

| Setting Key | Default | Used By |
|---|---|---|
| `office_start_time` | `"09:00"` | Late detection (check-in) + API (email content) |
| `late_threshold_minutes` | `15` | Late detection (check-in) + API (late-by calculation) |
| `office_end_time` | `"18:00"` | Auto-checkout reference |
| `early_checkout_enabled` | `true` | Controls early checkout request button visibility |
| `email_notifications_enabled` | `true` | Global email toggle (future enforcement) |
| `working_days` | `"mon,tue,wed,thu,fri,sat"` | Working day determination |

All settings are managed from **Dashboard → Settings → Attendance** and stored in Firestore `system_config` collection.

---

## 9. UI Trigger Points

### Policies Page (`/dashboard/policies`)
- ✉ **Mail button** on policies expiring within 30 days or already expired
- Sends `policy_expiry` reminder to customer email

### Renewals Page (`/dashboard/renewals`)
- ✉ **Mail button** on each renewal row
- Sends `payment_due` reminder to customer email
- Auto-marks renewal as "contacted"

### Attendance Page (`/dashboard/attendance`) — Team Tab (NEW)
- ✉ **Mail button** on employees with status `"late"` or `"absent"`
- Sends `late_checkin` or `absent_reminder` email to employee

### Check-In Button (Global Header / Attendance Page) (NEW)
- **Auto-trigger** when check-in status is `"late"`
- Fire-and-forget email to the late employee

### Early Checkout Approval Panel (NEW)
- **Auto-trigger** on "Approve" button click
- Sends `early_checkout` approval email to employee

---

## 10. Permission Matrix

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| Send policy/renewal email reminder | ✅ | ✅ | ✅ (own assigned only) |
| Send late check-in notice (manual) | ✅ | ✅ | ❌ |
| Send absent employee reminder | ✅ | ✅ | ❌ |
| Send early checkout approval email | ✅ | ✅ | ❌ |
| Auto late check-in email (self) | ✅ | ✅ | ✅ |
| View attendance team tab | ✅ | ✅ | ❌ |
| Override attendance status | ✅ | ✅ | ❌ |
| Delete attendance record | ✅ | ❌ | ❌ |

---

## 11. Files Modified / Created

### Phase 24 — Attendance Email System

| File | Action | Description |
|------|--------|-------------|
| `lib/services/email.service.ts` | **Modified** | Added 3 email templates (`lateCheckIn`, `absentReminder`, `earlyCheckoutNotice`) and 3 convenience methods (`sendLateCheckIn`, `sendAbsentReminder`, `sendEarlyCheckoutNotice`) |
| `app/api/attendance/send-notification/route.ts` | **Created** | New API endpoint for attendance email notifications. Supports `late_checkin`, `absent_reminder`, `early_checkout` types. Creates in-app notification alongside email. |
| `components/attendance/attendance-actions.tsx` | **Modified** | `CheckInOutButton` now auto-sends late check-in email when status is "late" (fire-and-forget) |
| `app/dashboard/attendance/page.tsx` | **Modified** | Added `Mail` icon, `sendingNotificationId` state, `handleSendAttendanceReminder()` function, and amber Mail button in Team tab for late/absent employees |
| `components/attendance/early-checkout.tsx` | **Modified** | `handleApprove()` now also fires early checkout email notification (fire-and-forget) |

### Phase 23 — Policy/Renewal Email Reminders (Previous)

| File | Action | Description |
|------|--------|-------------|
| `app/api/email/send-reminder/route.ts` | **Created** | API for policy expiry and payment due email reminders |
| `lib/services/email.service.ts` | **Modified** | Added `paymentReminder` template and `sendPaymentReminder` method |
| `app/dashboard/policies/page.tsx` | **Modified** | Added email reminder button for expiring/expired policies |
| `app/dashboard/renewals/page.tsx` | **Modified** | Added email reminder button for pending renewals |

---

## 12. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    BAPF Admin Portal                         │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐  │
│  │ Policies │  │ Renewals │  │Attendance│  │Early Chkout│  │
│  │  Page    │  │  Page    │  │  Page    │  │  Panel     │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────┬──────┘  │
│       │              │              │               │        │
│  [Mail btn]    [Mail btn]    [Mail btn]    [Approve btn]    │
│       │              │          [Auto on         │          │
│       │              │          late check-in]   │          │
│       ▼              ▼              ▼             ▼          │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              API Routes (Server-Side)               │    │
│  │                                                     │    │
│  │  POST /api/email/send-reminder                      │    │
│  │    → policy_expiry | payment_due                    │    │
│  │                                                     │    │
│  │  POST /api/attendance/send-notification   (NEW)     │    │
│  │    → late_checkin | absent_reminder | early_checkout │    │
│  └────────────┬──────────────┬─────────────────────────┘    │
│               │              │                               │
│               ▼              ▼                               │
│  ┌────────────────┐  ┌──────────────────┐                   │
│  │ EmailService   │  │ Firestore        │                   │
│  │ (Nodemailer)   │  │ notifications    │                   │
│  │                │  │ collection       │                   │
│  │ → Gmail SMTP   │  │ → In-app alerts  │                   │
│  │ → Branded HTML │  │ → Bell badge     │                   │
│  └────────────────┘  └──────────────────┘                   │
│                                                              │
│  ┌──────────────────────────────────────────┐               │
│  │ Cloud Functions (Scheduled)              │               │
│  │  → generateRenewalReminders (daily)      │               │
│  │  → markExpiredPolicies (daily)           │               │
│  │  → In-app notifications only             │               │
│  └──────────────────────────────────────────┘               │
└─────────────────────────────────────────────────────────────┘
```

---

## Build Status

✅ **Build passes** — `npx next build` completes with 0 TypeScript errors  
✅ **New route visible:** `/api/attendance/send-notification` in build output  
✅ **All existing routes unaffected**

---

*End of Report*
