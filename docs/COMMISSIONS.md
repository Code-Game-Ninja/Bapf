# Commissions Module — Complete Documentation

## Real-Life Purpose — Why Commissions Exist

### How Insurance Commissions Work in Real Life

When an insurance agency sells a policy to a customer, the **insurer (insurance company)** pays the **agency** a commission as a reward for bringing in the business. The agency then passes a portion of that money to the **agent** (the person who actually sold the policy).

This is the primary way most insurance agents earn their income — not a fixed salary, but commission on every policy they close.

**Example:**
> Agent sells a Motor insurance policy with a ₹20,000 premium.
> The rule says: Motor policies earn **10% commission**.
> Commission = ₹20,000 × 10% = **₹2,000 earned by the agent**.

Different policy types pay different rates because of risk and complexity:
- **Life / Health** policies often pay higher percentages (long-term relationship value)
- **Motor** policies pay moderate rates (high volume, lower margin)
- **Marine / Fire / Liability** may pay flat fees or vary by insurer

### What This System Does in Real Life

This module is the **financial backbone** of the agency's internal operations. Here is the real-world workflow it supports:

#### Step 1 — Policy Sold
An agent creates a policy in the system for a customer. The policy has a `premium_amount` and `policy_type` (Motor, Health, Life, etc.).

#### Step 2 — Commission Calculated
The manager or admin clicks **"Calculate All"** on the Commissions page. The system looks at all active policies and matches them against the **Commission Rules** configured in the Rules tab. For every match, it creates a commission record with status `pending`.

> Example rule match: Policy type = `health`, premium = ₹15,000, rule says `12%` → commission of ₹1,800 is created and assigned to the agent who owns the policy.

#### Step 3 — Review & Approval
The manager reviews pending commissions in the list. They verify the amount is correct and click **Approve**. This changes status from `pending → approved`, signalling that the commission is verified and ready for payment.

#### Step 4 — Payment Made
Once accounting processes the actual bank transfer to the agent, the admin marks the commission as **Paid** (`approved → paid`). This is the final state — the commission is now closed.

#### Step 5 — Agent's Earnings Overview
Agents can see their own commission summaries (via `getUserCommissionSummary`). Managers use the stats cards at the top of the page to monitor how much is owed across the whole team.

---

### Why Rules Matter

Without rules, someone has to manually calculate every commission. With rules:
- Every policy type has a pre-defined rate
- Premium tiers let you pay **different rates for large vs small policies**
- Insurer-specific rules let you apply different rates when selling for different companies
- Toggling a rule off temporarily excludes it from the next "Calculate All" run without deleting it

> Example of tiered rules for Motor:
> - Premium ₹1,000–₹10,000 → 8%
> - Premium ₹10,001–₹50,000 → 10%
> - Premium ₹50,001+ → 12%

This way the agency can incentivise agents to sell higher-value policies.

---

### Real-Life Users of This Module

| Role | How They Use It |
|---|---|
| **Admin** | Configures commission rules, approves commissions, marks payments, deletes errors, exports for accounting |
| **Manager** | Reviews pending commissions, approves them, monitors team earnings via stats cards |
| **Agent (Employee)** | Does NOT have access to this page — they see their own summary elsewhere |

---

## Overview (Technical)

The Commissions module tracks agent commissions earned from insurance policies. It is a **restricted module** — only `admin` and `manager` roles can access it. Employees hitting `/dashboard/commissions` are shown a "Admin or Manager access required" screen.

---

## Routes

| Route | File | Description |
|---|---|---|
| `/dashboard/commissions` | `app/dashboard/commissions/page.tsx` | Main dashboard — list + rules |
| `/dashboard/commissions/[id]` | `app/dashboard/commissions/[id]/page.tsx` | Detail view for a single commission |

---

## Firestore Collections

| Collection | Description |
|---|---|
| `commissions` | Individual commission records |
| `commission_rules` | Rules that define how commissions are calculated |

---

## Data Models

### Commission

```ts
interface Commission extends BaseDocument {
  policy_id: string;         // FK → Policy
  policy_number?: string;    // Denormalized for display
  user_id: string;           // FK → User (the agent)
  user_name?: string;        // Denormalized for display
  amount: number;            // Commission amount in ₹
  status: CommissionStatus;  // "pending" | "approved" | "paid"
  paid_date?: Timestamp;     // Set when status = "paid"
  rule_id?: string;          // FK → CommissionRule (if auto-calculated)
}
```

### CommissionRule

```ts
interface CommissionRule extends BaseDocument {
  policy_type: PolicyType;               // "motor" | "health" | "life" | "fire" | "marine" | "liability" | "travel" | "other"
  commission_type: "percentage" | "flat"; // How the value is applied
  value: number;                          // e.g. 10 for 10%, or 500 for ₹500 flat
  min_premium?: number;                   // Tier: only applies if premium >= this
  max_premium?: number;                   // Tier: only applies if premium <= this
  insurer_name?: string;                  // Optional: applies only to a specific insurer
  isActive: boolean;                       // Whether rule is currently used in calculations
}
```

---

## Commission Statuses

There are **3 valid statuses** (defined in `lib/validations/commission.ts`):

| Status | Color | Meaning |
|---|---|---|
| `pending` | `#EEAE9D` (salmon) | Commission created, waiting for approval |
| `approved` | `#60a5fa` (blue) | Approved by admin/manager, not yet paid |
| `paid` | `#4ade80` (green) | Payment has been made to the agent |

> **Note:** The status can only move forward: `pending → approved → paid`. You cannot set a commission back to `pending` from the UI. The `rejected` type exists in the TypeScript union but is not exposed in the current UI.

---

## Status Lifecycle

```
Created (pending)
     │
     ▼
  Approved  ◄── Quick Action "Approve" button  (admin/manager)
     │
     ▼
    Paid     ◄── Quick Action "Mark Paid" button  (admin/manager)
```

Actions that cause a status change are **all logged to `audit_logs`** automatically.

---

## Page Layout — `/dashboard/commissions`

### Stats Cards (top row)

Four cards appear at the top showing a live summary:

| Card | Data Source |
|---|---|
| **Pending** | Count + total ₹ of all `pending` commissions |
| **Approved** | Count + total ₹ of all `approved` commissions |
| **Paid** | Count + total ₹ of all `paid` commissions |
| **Total** | Sum of all three counts + grand total ₹ |

Data is fetched via `useCommissionStats()` → `commissionService.getStats()`, which does a **full collection scan** of `commissions` in Firestore.

### Tabs

The page has two tabs:

#### Tab 1: Commissions

Shows a paginated, filterable table of all commission records.

**Filters:**
- **Search box** — filters by policy number or agent name (client-side, case-insensitive)
- **Status dropdown** — filters at the Firestore query level (`where("status", "==", ...)`); "All Statuses" removes the filter

**Table columns (desktop):**
| Column | Notes |
|---|---|
| Policy # | Monospace font; links to policy context |
| Agent | `user_name` denormalized field |
| Amount | Formatted as ₹ currency |
| Status | `CommissionStatusBadge` component |
| Actions | Quick action buttons + View + Delete (admin only) |

**Mobile view:** Collapses to cards showing policy number, status badge, agent name, amount, and quick action buttons.

**Pagination:** 20 records per page, with Previous/Next controls.

#### Tab 2: Rules

Shows a table of all commission rules. Rules control how "Calculate All" auto-generates commissions.

**Table columns:**
| Column | Notes |
|---|---|
| Policy Type | Motor, Health, Life, etc. |
| Type | `%` badge or `₹` badge |
| Value | `10%` or `₹500.00` formatted |
| Premium Range | Min–Max, or "Any" if not set |
| Insurer | Insurer name or "All" |
| Active | Toggle switch (admin/manager only) |
| Actions | Edit button + Delete button |

---

## Header Action Buttons

### Export (Commissions tab only)

Exports the **currently filtered** commission list as a CSV file (`commissions.csv`).

Columns exported: `Policy #`, `Agent`, `Amount (₹)`, `Status`.

### Calculate All (Commissions tab, admin/manager only)

Calls `commissionService.bulkCalculate(userId, userName)`.

> **Important:** The current `bulkCalculate` implementation is a **stub** — it always returns `{ created: 0, skipped: 0, noRule: 0 }`. This is a placeholder for the real bulk calculation logic that would scan active policies against commission rules and generate new commission records.

The function is designed to:
1. Look up all active `commission_rules` with `isActive: true`
2. Match them against policies (by `policy_type`, `insurer`, premium range)
3. Create new `commissions` docs for matches, skipping duplicates
4. Return a summary: `created`, `skipped`, `noRule` counts

A success toast shows the result. The action is logged to `audit_logs`.

### Add Rule (Rules tab, admin/manager only)

Opens `CommissionRuleFormDialog` in create mode.

---

## Actions Per Commission Row

### Quick Actions (inline buttons)

Shown only when the commission is NOT `paid` and the user is admin/manager:

| Button | Visible when | Action |
|---|---|---|
| **Approve** | status = `pending` | Calls `commissionService.approve(id)` → sets status to `approved` |
| **Mark Paid** | status = `pending` or `approved` | Calls `commissionService.markPaid(id)` → sets status to `paid` |

Both are logged to `audit_logs`.

### View (Eye icon)

Opens `CommissionStatusDialog` — a modal where admin/manager can change the status using a dropdown. The same forward-only rule applies: cannot move back to `pending`.

### Delete (Trash icon, admin only)

Confirms via `AlertDialog`, then calls `commissionService.delete(id)`. Logged to `audit_logs`.

---

## Commission Detail Page — `/dashboard/commissions/[id]`

A full-page view of a single commission. Accessible by navigating directly to the URL.

**Displays:**
- Commission status badge
- Policy number + link to policy details
- Agent name
- Commission amount
- Creation date
- Rule ID (if auto-calculated)
- Linked policy details (fetched separately via `policyService`)

**Inline status update:** Admin/manager can change status directly on this page with a `Select` and Save button.

**Role guard:** Employees see a "Admin or Manager access required" screen.

---

## Commission Rules — How They Work

Rules define the formula used when calculating commissions.

### Rule Fields

| Field | Description |
|---|---|
| `policy_type` | Which type of policy this rule applies to |
| `commission_type` | `percentage` = multiply premium × (value/100); `flat` = fixed ₹ amount |
| `value` | The percentage (e.g. 10 for 10%) or flat amount (e.g. 500 for ₹500) |
| `min_premium` | Optional lower bound — rule only applies if policy premium ≥ this |
| `max_premium` | Optional upper bound — rule only applies if policy premium ≤ this |
| `insurer_name` | Optional — if set, rule only applies to policies from this insurer |
| `isActive` | Toggle: inactive rules are ignored by Calculate All |

### Example

A rule with:
- `policy_type: "motor"`, `commission_type: "percentage"`, `value: 10`, `min_premium: 5000`, `max_premium: 50000`

Would generate a commission of `premium × 10%` for any Motor policy with a premium between ₹5,000 and ₹50,000.

### Rule Management

| Action | Who | How |
|---|---|---|
| Create rule | Admin / Manager | "Add Rule" button on Rules tab → `CommissionRuleFormDialog` |
| Edit rule | Admin / Manager | "Edit" button per row → same form in edit mode |
| Enable / Disable rule | Admin / Manager | Toggle switch on the row |
| Delete rule | Admin / Manager | "Delete" button per row → `AlertDialog` confirmation |

All changes are logged to `audit_logs`.

---

## Data Access & Real-Time Updates

The module uses **direct Firestore SDK** — there are no API routes (`/api/commissions`) for this module.

| Hook | Source | Behaviour |
|---|---|---|
| `useCommissions(status?)` | `useFirestoreCollection` | Real-time `onSnapshot` listener on `commissions` collection, optionally filtered by status |
| `useCommissionStats()` | SWR | One-time fetch via `commissionService.getStats()`; cached |
| `useCommissionRules()` | `useFirestoreCollection` | Real-time listener on `commission_rules`, ordered by `policy_type` asc |
| `useCommission(id)` | `useFirestoreDoc` | Real-time listener for a single commission doc |
| `useCommissionsByPolicy(policyId)` | `useFirestoreCollection` | Commissions for a specific policy |
| `useCommissionsByUser(userId)` | `useFirestoreCollection` | Commissions for a specific agent |

`invalidateCommissions()` is called after any write operation to force a SWR stats revalidation and trigger React re-renders.

---

## Role Permissions Summary

| Action | Admin | Manager | Employee |
|---|---|---|---|
| View commissions page | ✅ | ✅ | ❌ |
| View commission detail | ✅ | ✅ | ❌ |
| Approve commission | ✅ | ✅ | ❌ |
| Mark commission paid | ✅ | ✅ | ❌ |
| Delete commission | ✅ | ❌ | ❌ |
| Export commissions | ✅ | ✅ | ❌ |
| Calculate All | ✅ | ✅ | ❌ |
| Create / edit rules | ✅ | ✅ | ❌ |
| Toggle rule active | ✅ | ✅ | ❌ |
| Delete rules | ✅ | ✅ | ❌ |

---

## Audit Logging

Every write operation automatically logs to `audit_logs`:

| Operation | Log action | Entity |
|---|---|---|
| Approve commission | `update` | `commissions` |
| Mark paid | `update` | `commissions` |
| Delete commission | `delete` | `commissions` |
| Bulk calculate | `create` | `commissions` |
| Create rule | `create` | `commissions` |
| Update rule | `update` | `commissions` |
| Toggle rule | `update` | `commissions` |
| Delete rule | `delete` | `commissions` |

Audit logs use `.catch(() => {})` so they never block the main action.

---

## Service Functions Reference

### `commission.service.ts`

| Function | Description |
|---|---|
| `createCommission(data)` | Creates a new commission doc |
| `updateCommission(id, data)` | Partial update of a commission |
| `deleteCommission(id)` | Hard-deletes a commission doc |
| `updateCommissionStatus(id, status)` | Sets status; validates against allowed values |
| `getCommissionStats()` | Full collection scan → returns counts and amounts per status |
| `getUserCommissionSummary(userId)` | Returns per-agent earned/pending totals |
| `getAllCommissionRules()` | Fetches all rules ordered by `policy_type` |
| `createCommissionRule(data)` | Creates a new rule |
| `updateCommissionRule(id, data)` | Updates an existing rule |
| `deleteCommissionRule(id)` | Hard-deletes a rule |
| `getActiveCommissionRulesGrouped()` | Returns active rules grouped by `policy_type` |

Backward-compatible wrapper objects `commissionService` and `commissionRuleService` expose these as named methods (`.approve()`, `.markPaid()`, `.toggleActive()`, etc.).

---

## Key Files

| File | Purpose |
|---|---|
| [app/dashboard/commissions/page.tsx](../app/dashboard/commissions/page.tsx) | Main commissions dashboard (list + rules tabs) |
| [app/dashboard/commissions/[id]/page.tsx](../app/dashboard/commissions/[id]/page.tsx) | Commission detail & inline status update |
| [lib/services/commission.service.ts](../lib/services/commission.service.ts) | All Firestore CRUD — commissions + rules |
| [lib/hooks/use-commissions.ts](../lib/hooks/use-commissions.ts) | SWR + Firestore real-time hooks |
| [lib/types/index.ts](../lib/types/index.ts) | `Commission`, `CommissionRule`, `CommissionStatus` types |
| [lib/validations/commission.ts](../lib/validations/commission.ts) | Zod schemas + `COMMISSION_STATUSES`, `COMMISSION_TYPES` constants |
| [components/commissions/commission-actions.tsx](../components/commissions/commission-actions.tsx) | `CommissionStatusBadge`, `CommissionStatusDialog`, `CommissionQuickActions` |
| [components/commissions/commission-rule-form.tsx](../components/commissions/commission-rule-form.tsx) | `CommissionRuleFormDialog` — create/edit rule form |
