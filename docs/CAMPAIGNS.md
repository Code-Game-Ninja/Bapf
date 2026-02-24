# Campaigns Feature — How It Works

## Overview

The **Campaigns** module lets Admins and Managers create marketing campaigns (e.g. "Summer Health Insurance Drive"), track how much budget was spent, see how many policies were generated from that campaign, and measure **ROI** (Return on Investment).

---

## What You See on the Page

| UI Element | What It Shows |
|---|---|
| **Total Campaigns** | Count of all campaigns in the system |
| **Total Budget** | Sum of budget (₹) across all campaigns |
| **Premium Generated** | Sum of premium collected from policies linked to campaigns |
| **Overall ROI** | `((Premium Generated − Total Budget) / Total Budget) × 100` — if budget is ₹100 and premium is ₹0, ROI = −100% |
| **Search bar** | Filter campaigns by name or channel (case-insensitive) |
| **Status filter** | Filter by Draft / Active / Completed |
| **Channel filter** | Filter by Email / SMS / WhatsApp / Social Media / Print / Other |
| **Data Table** | Lists each campaign with Name, Channel, Status, Budget, Linked Policies, ROI, and Actions |
| **Export button** | Downloads filtered campaigns as CSV/Excel |
| **New Campaign button** | Opens form to create a new campaign |

---

## Campaign Data Model

Each campaign is stored in the Firestore `campaigns` collection with these fields:

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Auto-generated document ID |
| `name` | `string` | Campaign name (min 2 characters) |
| `channel` | `string` | Marketing channel used |
| `budget` | `number` | Campaign budget in ₹ (must be ≥ 0) |
| `status` | `string` | `"draft"` / `"active"` / `"completed"` |
| `start_date` | `Timestamp` | Optional start date |
| `end_date` | `Timestamp` | Optional end date |
| `created_by` | `string` | User ID of the creator |
| `linked_policies_count` | `number` | Number of policies linked to this campaign |
| `total_premium_generated` | `number` | Total premium from linked policies |
| `roi` | `number` | `((premium − budget) / budget) × 100` |
| `createdAt` | `Timestamp` | Auto-set on creation |
| `updatedAt` | `Timestamp` | Auto-set on every update |

### Available Channels

| Value | Label |
|---|---|
| `email` | Email |
| `sms` | SMS |
| `whatsapp` | WhatsApp |
| `social` | Social Media |
| `print` | Print |
| `other` | Other |

### Available Statuses

| Value | Label | Badge Color |
|---|---|---|
| `draft` | Draft | Gray |
| `active` | Active | Green |
| `completed` | Completed | Blue |

---

## How It Connects — Full Architecture

```
┌────────────────────────────────────┐
│        Admin / Manager User        │
└──────────────┬─────────────────────┘
               │ (browser)
               ▼
┌────────────────────────────────────┐
│  app/dashboard/campaigns/page.tsx  │  ← Page UI (table, stats, dialogs)
│  (Client Component)               │
└──────┬─────────────┬──────────────┘
       │             │
       ▼             ▼
┌──────────────┐  ┌─────────────────────┐
│ lib/hooks/   │  │ lib/validations/    │
│ use-campaigns│  │ campaign.ts         │
│ .ts          │  │ (Zod schema +       │
│ (SWR +       │  │  channel/status     │
│  Firestore   │  │  config)            │
│  realtime)   │  └─────────────────────┘
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────┐
│ lib/services/campaign.service.ts │  ← CRUD operations
│  • create(data)                  │
│  • update(id, data)              │
│  • delete(id)                    │
│  • getById(id)                   │
│  • getStats()                    │
└──────────────┬───────────────────┘
               │
               ▼
┌──────────────────────────────────┐
│     Firestore: "campaigns"       │  ← Database
│  (secured by firestore.rules)    │
└──────────────────────────────────┘
               ▲
               │ (campaign_id field)
┌──────────────┴───────────────────┐
│     Firestore: "policies"        │  ← Policies can link to a campaign
│  policy.campaign_id → campaign   │
└──────────────────────────────────┘
```

---

## Key Files

| File | Purpose |
|---|---|
| `app/dashboard/campaigns/page.tsx` | Full page UI — table, stats cards, create/edit dialog, delete confirmation |
| `app/dashboard/campaigns/loading.tsx` | Skeleton loading UI shown while data loads |
| `lib/services/campaign.service.ts` | Firestore CRUD — create, read, update, delete, stats |
| `lib/hooks/use-campaigns.ts` | SWR hooks with real-time Firestore listeners |
| `lib/validations/campaign.ts` | Zod validation schema + channel/status config |
| `lib/types/index.ts` | `Campaign` TypeScript interface |
| `lib/permissions.ts` | Role-based access control |
| `firestore.rules` | Server-side security rules |
| `firestore.indexes.json` | Composite indexes for campaign queries |

---

## How Each Operation Works

### 1. Creating a Campaign

1. Admin/Manager clicks **"New Campaign"** button
2. A dialog form opens with fields: Name, Channel, Status, Budget, Start Date, End Date
3. Form is validated using Zod schema (name ≥ 2 chars, budget ≥ 0, etc.)
4. On submit → `campaignService.create(payload)` writes to Firestore `campaigns` collection
5. `created_by` is set to the current user's ID
6. `createdAt` and `updatedAt` are set via `serverTimestamp()`
7. An audit log is recorded: `"Created campaign: {name}"`
8. SWR cache is invalidated → table updates in real-time

### 2. Editing a Campaign

1. Admin/Manager clicks the **pencil icon** on a campaign row
2. Same dialog opens, pre-filled with existing values
3. On submit → `campaignService.update(id, payload)` updates the Firestore document
4. `updatedAt` is refreshed
5. Audit log: `"Updated campaign: {name}"`

### 3. Deleting a Campaign

1. **Admin only** — the trash icon only appears for admins
2. Clicking it shows an `AlertDialog` confirmation
3. On confirm → `campaignService.delete(id)` removes the document
4. Audit log: `"Deleted campaign {id}"`

### 4. Searching & Filtering

All filtering happens **client-side** on the already-loaded data:

- **Search**: matches against `name` and `channel` (case-insensitive)
- **Status filter**: exact match on `status` field
- **Channel filter**: exact match on `channel` field
- All three filters combine with AND logic

### 5. Exporting

- The **Export** button exports the currently **filtered** campaign list
- Columns exported: Name, Channel, Status, Budget (₹), Linked Policies, ROI
- Supports CSV/Excel format

### 6. Dashboard Stats Computation

Stats are calculated by `campaignService.getStats()`:

```
Total Campaigns  = count of all campaign documents
Total Budget     = sum of all campaign.budget values
Premium Generated = sum of all campaign.total_premium_generated values
Overall ROI      = ((Premium Generated − Total Budget) / Total Budget) × 100
```

If Total Budget is 0, ROI returns 0 (to avoid division by zero).

Stats auto-refresh every 60 seconds via SWR.

---

## How Campaigns Link to Policies

Policies have an optional `campaign_id` field. When a policy is created through the API (`POST /api/policies`), a `campaign_id` can be attached to it. This links that policy to a specific campaign.

The campaign then tracks:
- **`linked_policies_count`** — how many policies reference this campaign
- **`total_premium_generated`** — sum of premium from those linked policies
- **`roi`** — computed as `((premium − budget) / budget) × 100`

---

## ROI Calculation Explained

**ROI = Return on Investment**

```
ROI (%) = ((Premium Generated − Budget) / Budget) × 100
```

| Scenario | Budget | Premium | ROI | Meaning |
|---|---|---|---|---|
| No policies yet | ₹100 | ₹0 | −100% | Spent ₹100, earned nothing — full loss |
| Break even | ₹100 | ₹100 | 0% | Spent ₹100, earned ₹100 — no profit, no loss |
| Profitable | ₹100 | ₹250 | +150% | Spent ₹100, earned ₹250 — ₹150 profit |
| Very profitable | ₹100 | ₹500 | +400% | Spent ₹100, earned ₹500 — ₹400 profit |

---

## Permissions & Access Control

### Who Can Do What

| Action | Admin | Manager | Employee |
|---|---|---|---|
| View campaigns page | ✅ | ✅ | ❌ |
| Create campaigns | ✅ | ✅ | ❌ |
| Edit campaigns | ✅ | ✅ | ❌ |
| Delete campaigns | ✅ | ❌ | ❌ |
| Export campaigns | ✅ | ✅ | ❌ |

### Security Layers

1. **Sidebar** — "Campaigns" menu item only visible to admin/manager
2. **Page guard** — renders a "Admin or Manager access required" shield for employees
3. **Firestore rules** — `allow write: if isAdminOrManager()` enforced server-side
4. **UI guards** — Delete button only rendered for admin role

---

## Real-Time Updates

The campaigns data uses **Firestore real-time listeners** (`onSnapshot`). This means:

- If another admin creates a campaign, your table updates immediately (no page refresh)
- Stats cards update every 60 seconds automatically
- After any create/edit/delete, SWR cache is invalidated for immediate UI refresh

---

## Audit Logging

All campaign actions are tracked in the audit logs:

| Action | Log Message |
|---|---|
| Create | `"Created campaign: {name}"` |
| Update | `"Updated campaign: {name}"` |
| Delete | `"Deleted campaign {id}"` |

Module: `"campaigns"` — viewable under Dashboard → Audit Logs.
