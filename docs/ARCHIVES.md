# Archives Module

> **Path:** `/dashboard/archives`
> **Access:** Admin, Manager, Employee

---

## Overview

The **Archives** section is a centralized view for all **non-active policies** in the system. It gathers every policy whose status is **Archived**, **Cancelled**, or **Expired** into one place, allowing users to review, search, filter, and (if authorized) restore them.

---

## What Each Status Means

| Status | Color | Description | How It Happens |
|-----------|----------|-----------------------------------------------------|--------------------------------------------------|
| **Archived** | Grey | A policy manually moved out of the active list by an admin or manager. Used when a policy is no longer relevant but should be retained for record-keeping. | Admin/Manager manually changes the policy status to "archived". |
| **Cancelled** | Red | A policy that has been terminated before its natural end date — for example, due to customer request, non-payment, or fraud. | Admin/Manager manually changes the policy status to "cancelled". A Cloud Function trigger (`onPolicyWrite`) also automatically cancels any pending commissions linked to the policy. |
| **Expired** | Amber | A policy whose `end_date` has passed. It was active but is now past its coverage period. | Automatically set by a **scheduled Cloud Function** (`markExpiredPolicies`) that runs daily at **00:05 IST**. It finds all active policies with `end_date < today` and marks them as expired. A notification is also sent to the assigned user. |

---

## UI Layout

### 1. Header

```
Archives
View archived, cancelled and expired policies          [Export ▼]
```

- **Title:** "Archives"
- **Subtitle:** "View archived, cancelled and expired policies"
- **Export Button:** Exports the currently filtered/visible data as a file (CSV/Excel). The export includes: Policy #, Customer, Type, Insurer, Status, End Date.

### 2. Stats Cards

Four summary cards displayed in a row:

| Card | Icon | Description |
|------|------|-------------|
| **Total Inactive** | `#` | Count of all non-active policies (archived + cancelled + expired) |
| **Archived** | Archive icon | Count of policies with status = `archived` |
| **Cancelled** | X-Circle icon | Count of policies with status = `cancelled` |
| **Expired** | Warning icon | Count of policies with status = `expired` |

These stats refresh automatically every **60 seconds**.

### 3. Tabs

Four filter tabs to switch between different views:

| Tab | What It Shows |
|-----|---------------|
| **All** | Every non-active policy (archived + cancelled + expired) |
| **Archived** | Only policies with status `archived` |
| **Cancelled** | Only policies with status `cancelled` |
| **Expired** | Only policies with status `expired` |

Each tab label shows its count in brackets, e.g., `All (12)`, `Cancelled (3)`.

### 4. Search Bar

A text input that filters the current tab's data by:
- **Policy Number**
- **Customer Name**
- **Policy Type**
- **Insurer Name**

The search is case-insensitive and applies in real-time.

### 5. Policy Table

| Column | Description |
|--------|-------------|
| **Policy #** | The unique policy number (monospace font) |
| **Customer** | Name of the customer |
| **Type** | Policy type shown as a badge (e.g., Motor, Health, Life) |
| **Insurer** | Insurance company name, or "—" if not set |
| **Status** | Color-coded badge: grey for Archived, red for Cancelled, amber for Expired |
| **End Date** | Policy end date formatted as `DD/MM/YYYY` (Indian locale), or "—" if not set |
| **Action** | *(Admin/Manager only)* Restore button — see below |

**Clicking any row** navigates to the full policy detail page at `/dashboard/policies/{id}`.

### 6. Empty State

When no policies match the current tab + search filter:

```
[FileX Icon]
No policies found
```

---

## Actions

### Export

- Available to **Admin** and **Manager** roles.
- Exports the current filtered view (respects active tab + search query).
- Exported fields: Policy #, Customer, Type, Insurer, Status, End Date.
- File name: `archives.csv` / `archives.xlsx`.

### Restore Policy

- Available to **Admin** and **Manager** roles only.
- Appears as a **Restore** button (↺ icon) in the Action column.
- **Only shows for policies with status `archived` or `cancelled`** — expired policies cannot be directly restored from this view.
- Clicking Restore opens a **confirmation dialog**:

  ```
  ┌─────────────────────────────────────┐
  │  Restore Policy                     │
  │                                     │
  │  Are you sure you want to restore   │
  │  this policy to active status?      │
  │                                     │
  │            [Cancel]  [Restore]      │
  └─────────────────────────────────────┘
  ```

- On confirmation, the policy's status is changed back to `active` and:
  - A success toast notification appears: _"Policy restored to active"_
  - An **audit log entry** is recorded with the action details
  - All archive-related data caches are invalidated and refreshed
- On failure, an error toast appears: _"Failed to restore policy"_
- While restoring, the button shows a loading spinner and is disabled.

---

## Permissions by Role

| Action | Admin | Manager | Employee |
|------------------------------|:-----:|:-------:|:--------:|
| View archived policies | ✅ | ✅ | ✅ |
| Search & filter | ✅ | ✅ | ✅ |
| Export archives | ✅ | ✅ | ❌ |
| Restore archived/cancelled | ✅ | ✅ | ❌ |
| Click row to view details | ✅ | ✅ | ✅ |

> **Employees** can only view and search — the Restore button and Export button are hidden from them.

---

## How Policies Enter the Archives

| Trigger | Status Set | Mechanism |
|---------|------------|-----------|
| **Admin/Manager cancels a policy** | `cancelled` | Manual status change via policy edit. The `onPolicyWrite` Cloud Function also cancels any pending commissions tied to the policy. |
| **Admin/Manager archives a policy** | `archived` | Manual status change via policy edit. Used for long-term record keeping. |
| **Policy end date passes** | `expired` | Automatic — the `markExpiredPolicies` scheduled function runs daily at 00:05 IST, finds active policies past their end date, and marks them expired. A notification is sent to the assigned user, and an audit log is created. |

---

## How Policies Leave the Archives

| Action | Result |
|--------|--------|
| **Restore** (via Archives page) | Status changes from `archived`/`cancelled` → `active`. Audit log entry is created. |
| **Admin policy edit** | Admin can directly edit a policy's status from the policy detail page. |

---

## Data Flow (Technical)

```
Firestore "policies" collection
  │
  ├── status: "archived" ─┐
  ├── status: "cancelled" ─┼── queried by archiveService
  └── status: "expired"  ─┘
                              │
              ┌───────────────┴───────────────┐
              │   archiveService (Firestore)   │
              │                               │
              │  .getAll()       → All 3 statuses, ordered by updatedAt desc
              │  .getByStatus(s) → Single status filter
              │  .getStats()     → Counts per status
              │  .restorePolicy(id) → Set status back to "active"
              └───────────────┬───────────────┘
                              │
              ┌───────────────┴───────────────┐
              │   SWR Hooks (Client-side)      │
              │                               │
              │  useArchives()        → All inactive policies
              │  useArchivedPolicies() → Only archived
              │  useCancelledPolicies()→ Only cancelled
              │  useExpiredPolicies() → Only expired
              │  useArchiveStats()    → Stats object { total, archived, cancelled, expired }
              │  invalidateArchives() → Revalidate all archive SWR keys
              └───────────────────────────────┘
```

- **Data refresh:** Stats auto-refresh every 60 seconds. Full policy lists refresh on focus or after a restore action.
- **Caching:** All data is cached via SWR with `revalidateOnFocus: false` to avoid excessive Firestore reads.

---

## File Structure

| File | Purpose |
|------|---------|
| `app/dashboard/archives/page.tsx` | Main Archives page component |
| `lib/services/campaign.service.ts` | `archiveService` — Firestore queries for archived policies |
| `lib/hooks/use-campaigns.ts` | SWR hooks: `useArchives`, `useArchivedPolicies`, `useCancelledPolicies`, `useExpiredPolicies`, `useArchiveStats`, `invalidateArchives` |
| `lib/validations/campaign.ts` | `ARCHIVE_STATUSES` config and `getArchiveStatusConfig()` helper |
| `lib/types/index.ts` | `PolicyStatus` type: `"active" \| "expired" \| "cancelled" \| "archived"` |
| `lib/permissions.ts` | Role-based permissions for archives module |
| `functions/src/scheduled/markExpiredPolicies.ts` | Scheduled Cloud Function that auto-expires policies daily |
| `functions/src/triggers/onPolicyWrite.ts` | Trigger that cancels commissions when a policy is cancelled |

---

## FAQ

**Q: Why do I see "No policies found"?**
A: There are no policies with status archived, cancelled, or expired in the system, or your search query doesn't match any results. Try clearing the search field or switching tabs.

**Q: Why can't I see the Restore button?**
A: Only **Admin** and **Manager** roles can restore policies. If you're an Employee, the button is hidden. Also, the Restore button only appears for `archived` and `cancelled` policies — not for `expired` ones.

**Q: Can I restore an expired policy?**
A: Not directly from the Archives page. An Admin can change the policy status from the policy detail/edit page.

**Q: How does a policy become "archived"?**
A: An Admin or Manager manually changes the policy status to "archived" via the policy edit interface. There is no automatic archiving.

**Q: How does a policy become "expired"?**
A: Automatically. A scheduled Cloud Function runs daily at 00:05 IST and marks any active policy whose `end_date` is in the past as expired. It also sends a notification to the assigned user.

**Q: What happens when a policy is cancelled?**
A: Its status becomes "cancelled" and any pending commissions linked to that policy are also automatically cancelled by a Cloud Function trigger.

**Q: Does exporting include all tabs or just the current one?**
A: It exports only the **currently visible** data — i.e., whichever tab is active, filtered by the search query.
