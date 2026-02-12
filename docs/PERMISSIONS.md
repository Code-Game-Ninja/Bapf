# Roles & Permissions — Admin Guide

## Overview

The BPAF Insurance Portal uses **Role-Based Access Control (RBAC)** with three roles.  
Every user is assigned exactly one role in User Management → Edit User.

| Role | Intended For | Access Level |
|------|-------------|--------------|
| **Admin** | Business owners, IT admin | Full access to everything |
| **Manager** | Branch managers, team leads | Most features, no delete, no user/settings management |
| **Employee** | Agents, field staff | Basic data entry and viewing |

---

## Permission Matrix

| Module | Admin | Manager | Employee |
|--------|-------|---------|----------|
| **Dashboard** | View | View | View |
| **Customers** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View, Create |
| **Policies** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View, Create |
| **Renewals** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View only |
| **Premiums** | View, Create, Edit, Delete, Export | View, Export | — No access — |
| **Commissions** | View, Create, Edit, Delete, Export | View, Export | — No access — |
| **Attendance** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View, Create, Edit (own) |
| **Documents** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | View, Create |
| **Notifications** | View, Create, Edit, Delete | View, Edit | View, Edit |
| **Campaigns** | View, Create, Edit, Delete, Export | View, Create, Edit, Export | — No access — |
| **Reports** | View, Export | View, Export | — No access — |
| **Audit Logs** | View, Export | View, Export | — No access — |
| **Archives** | View, Export | View, Export | View only |
| **User Management** | View, Create, Edit, Delete | — No access — | — No access — |
| **Settings** | View, Edit | — No access — | — No access — |
| **Profile** | View, Edit | View, Edit | View, Edit |

---

## What Each Role Can Do

### Admin
- **Full control** over every module — create, read, update, delete, and export.
- **Only role** that can manage users (invite, edit roles, deactivate).
- **Only role** that can access Settings (company info, branches, templates, integrations).
- Can view Audit Logs to monitor all user activity.
- Can delete customers, policies, commissions, and campaigns.
- Can export any data to Excel/CSV.

### Manager
- Can **view and edit** most modules but **cannot delete** records.
- Has **export** access for reporting purposes.
- **Cannot** manage users or access settings — escalate to Admin.
- Can create and edit campaigns, attendance, documents.
- Can view premiums, commissions, reports, and audit logs (read-only or export).
- Ideal for branch managers who handle day-to-day operations.

### Employee
- **Limited access** — primarily data entry and viewing.
- Can **create** customers, policies, attendance records, and documents.
- Can **edit** their own attendance records (e.g., check-out).
- Can **view** renewals, archives, and dashboard (read-only).
- **Cannot** access premiums, commissions, campaigns, reports, audit logs, users, or settings.
- Can edit their own profile and notification preferences.
- Ideal for field agents who collect customer data and upload documents.

---

## Sidebar Navigation by Role

| Menu Item | Admin | Manager | Employee |
|-----------|:-----:|:-------:|:--------:|
| Dashboard | ✅ | ✅ | ✅ |
| Customers | ✅ | ✅ | ✅ |
| Policies (+ Expiry/Weekly) | ✅ | ✅ | ✅ |
| Renewals | ✅ | ✅ | ✅ |
| Premiums | ✅ | ✅ | ❌ |
| Commissions | ✅ | ✅ | ❌ |
| Attendance | ✅ | ✅ | ✅ |
| Documents | ✅ | ✅ | ✅ |
| Notifications | ✅ | ✅ | ✅ |
| Campaigns | ✅ | ✅ | ❌ |
| Reports | ✅ | ✅ | ❌ |
| Audit Logs | ✅ | ✅ | ❌ |
| Archives | ✅ | ✅ | ✅ |
| User Management | ✅ | ❌ | ❌ |
| Settings | ✅ | ❌ | ❌ |

Hidden menu items are also blocked at the API/Firestore level — navigating to a hidden URL returns an unauthorized error.

---

## How Permissions Are Enforced

1. **Client-side** — Sidebar items are filtered based on role. Action buttons (Edit, Delete, Export) are hidden when the role lacks permission.
2. **Server-side** — Firestore Security Rules validate the user's role before every read/write. Even if the UI is bypassed, Firestore rejects unauthorized operations.
3. **API routes** — Server-side routes verify Firebase Auth tokens before processing.

The permission logic lives in `lib/permissions.ts` and is consumed by components via `hasPermission(role, module, action)`.

---

## Changing a User's Role

1. Go to **User Management** (Admin only).
2. Click the user's row → **Edit**.
3. Select new role from the dropdown (Admin / Manager / Employee).
4. Save. The change takes effect on the user's next page load.

---

## Adding a New Module

To add a new module to the RBAC system:

1. Add the module name to the `AppModule` type in `lib/permissions.ts`.
2. Add the allowed actions for each role in the `PERMISSIONS` matrix.
3. Add a sidebar entry in `ALL_MENU_ITEMS` with the appropriate roles.
4. Add Firestore Security Rules for the new collection.
