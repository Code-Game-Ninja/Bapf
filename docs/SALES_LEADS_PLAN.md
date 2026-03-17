# Sales Lead Management — Implementation Plan

> **Spec:** Sales Lead Management Software – Functional Specification
> **Branch:** feature/new-specs
> **Last Updated:** 2026-03-16

---

## Current State Summary

The Sales Leads module has a **solid foundation** already built:

| Layer | Status | Details |
|-------|--------|---------|
| **Database** | ✅ Ready | 3 tables (`sales_leads`, `lead_timeline`, `lead_documents`), 3 enums, 11 indexes, RLS, triggers, RPCs |
| **API Routes** | ✅ Working | Full CRUD + timeline + documents (6 route files) |
| **Services** | ✅ Working | `lead.service.ts` with 15+ functions |
| **Hooks** | ✅ Working | `use-leads.ts` with 8 hooks |
| **Validation** | ✅ Working | Zod schemas + display options |
| **Components** | ✅ Working | 8 components (form, badges, timeline, notes, convert, reassign, schedule) |
| **Pages** | ✅ Working | List page + Detail page + Loading skeleton |
| **Sidebar Nav** | ✅ Fixed | Added "Sales Leads" menu item with Target icon |
| **Quick Actions** | ✅ Fixed | Added "New Lead" to dashboard quick actions bar |
| **Permissions** | ✅ Working | Admin/Manager/Employee access defined in `permissions.ts` |

---

## Detailed Gap Analysis (Spec vs Current)

### Legend: ✅ Done | ⚠️ Partial | ❌ Missing

---

### Section 3: Lead Creation Form Fields

| Spec Field | DB Column | Form Field | Status |
|------------|-----------|------------|--------|
| Client Name | `customer_name` | ✅ Text input | ✅ Done |
| POC (Point of Contact) | ❌ Not in DB | ❌ Not in form | ❌ **Missing** |
| Mobile Number | `mobile` | ✅ With duplicate detection | ✅ Done |
| Location / City | ❌ Not in DB | ❌ Not in form | ❌ **Missing** |
| Client Type (Dropdown) | ❌ Not in DB | ❌ Not in form | ❌ **Missing** |
| Estimated Client Value | ❌ Not in DB | ❌ Not in form | ❌ **Missing** |
| Meeting Notes | `notes` | ✅ Textarea | ✅ Done |
| Lead Source | `source` | ✅ Dropdown (7 options) | ✅ Done |
| Date of Meeting | `lead_date` | ✅ Auto-populated | ✅ Done |

**New DB columns needed:**
- `poc_name` TEXT — Point of contact name
- `location` TEXT — City/location
- `client_type` TEXT — Dropdown value (see below)
- `estimated_value` NUMERIC — Expected premium business (in PKR)

**Client Type dropdown options (from spec):**
- Contractor / Infrastructure
- Manufacturer
- Transporter
- Trader
- Corporate Office
- SME Business
- Individual / Professional

---

### Section 4: Estimated Client Value

| Feature | Status | Notes |
|---------|--------|-------|
| Numeric field (₹ / PKR value) | ❌ Missing | New `estimated_value` NUMERIC column |
| Currency formatting | ❌ Missing | Can reuse existing `formatCurrency()` from `lib/utils.ts` |
| Display on list page | ❌ Missing | Add column to desktop table + mobile cards |
| Display on detail page | ❌ Missing | Add to profile card |
| Pipeline reporting | ❌ Missing | Depends on Phase 8 analytics |

---

### Section 5: Reminder / Follow-up System

| Feature | Status | Notes |
|---------|--------|-------|
| Follow-up date selection | ✅ Done | `LeadScheduleFollowUp` component works |
| Today's follow-ups query | ✅ Done | `useTodayFollowUps()` hook |
| Overdue follow-ups query | ✅ Done | `useOverdueFollowUps()` hook |
| Reminder Types (Call/Meeting/Doc/Proposal) | ❌ Missing | Need reminder type field or separate table |
| Multiple reminders per lead | ❌ Missing | Current: only single `follow_up_date` |
| In-app notification alerts | ❌ Missing | Notification infrastructure exists, not wired to leads |
| Email notifications | ❌ Missing | SMTP exists (`nodemailer`), not wired to lead reminders |
| Mobile push notifications | ❌ Deferred | No push notification infrastructure |

---

### Section 6: Lead Timeline

| Feature | Status | Notes |
|---------|--------|-------|
| Timeline table | ✅ Done | `lead_timeline` with triggers |
| Timeline UI component | ✅ Done | `LeadTimelineView` with 7 action types |
| Date & Time display | ✅ Done | Relative time format |
| Performer name | ✅ Done | `performed_by_name` field |
| Conversation summary | ✅ Done | `description` field |
| Next Action field | ❌ Missing | Not tracked per timeline entry |
| Auto-track status changes | ✅ Done | DB trigger `trg_lead_status_change()` |
| Auto-track reassignments | ✅ Done | DB trigger |

---

### Section 7: WhatsApp Integration

| Feature | Status | Notes |
|---------|--------|-------|
| WhatsApp helper utility | ⚠️ Partial | `lib/helpers/whatsapp.ts` exists but only for renewals |
| "Send Thank You" button | ❌ Missing | Need button on lead detail page |
| Lead-specific message template | ❌ Missing | Need `generateLeadThankYouMessage()` function |
| Auto-populate mobile from lead | ❌ Missing | Data available, just needs wiring |
| One-click WhatsApp on list cards | ❌ Missing | Mobile enhancement |

**Spec message template:**
```
Hello {Client Name},

Thank you for taking the time to meet me today.
It was great understanding your insurance requirements.
We look forward to assisting you with the best possible solutions.

Regards,
{Salesperson Name}
```

---

### Section 8: Lead Status Tracking

| Spec Status | Current DB Enum | Status |
|-------------|----------------|--------|
| New Lead | `new` | ✅ Exists |
| Contacted | `contacted` | ✅ Exists |
| Meeting Done | ❌ None | ❌ **Missing** |
| Proposal Sent | ❌ None | ❌ **Missing** |
| Negotiation | ❌ None | ❌ **Missing** |
| Converted to Client | `converted` | ✅ Exists |
| Lost / Not Interested | `lost` / `not_interested` | ✅ Exists |

**Current statuses NOT in spec (keep for backward compat):** `follow_up`, `interested`

**New statuses to ADD:** `meeting_done`, `proposal_sent`, `negotiation`

> **Strategy:** EXTEND the enum (add new values), don't remove existing ones. This preserves existing data.

---

### Section 9: Search and Filters

| Filter | Status | Notes |
|--------|--------|-------|
| Client Name (search) | ✅ Done | Text search on `customer_name` |
| Status filter | ✅ Done | Dropdown |
| Source filter | ✅ Done | Dropdown |
| Priority filter | ✅ Done | Dropdown |
| Location filter | ❌ Missing | Requires `location` field first |
| Client Type filter | ❌ Missing | Requires `client_type` field first |
| Estimated Value range | ❌ Missing | Requires `estimated_value` field first |
| Date Range filter | ❌ Missing | Need date range picker (from/to) |
| Salesperson filter | ❌ Missing | Dropdown of users (admin/manager only) |

---

### Section 10: Dashboard and Reporting

| Feature | Status | Notes |
|---------|--------|-------|
| Quick link on dashboard | ✅ Fixed | "New Lead" added to quick actions bar |
| Total Leads Created | ❌ Missing | Need stats card/widget |
| Leads by Salesperson | ❌ Missing | Need chart or grouped table |
| Estimated Business Pipeline | ❌ Missing | Requires `estimated_value` field |
| Converted Clients count | ❌ Missing | Need stats card |
| Lost Leads count | ❌ Missing | Need stats card |
| Upcoming Follow-ups widget | ❌ Missing | Hooks exist, need dashboard widget |

---

### Section 11: Mobile-Friendly

| Feature | Status | Notes |
|---------|--------|-------|
| Card layout on mobile | ✅ Done | Responsive card-based list |
| One-click call | ❌ Missing | `tel:` link on mobile numbers |
| One-click WhatsApp | ❌ Missing | WhatsApp deep link button |
| Voice note option | ❌ Deferred | Browser API limitations, privacy concerns |
| Location auto-capture | ❌ Deferred | Geolocation API, optional future feature |

---

### Section 12: Data Security

| Feature | Status | Notes |
|---------|--------|-------|
| Login authentication | ✅ Done | Supabase Auth |
| Role-based access | ✅ Done | RLS + API middleware + permissions.ts |
| Employee sees only own leads | ✅ Done | RLS policy + hook filtering |
| Admin views all leads | ✅ Done | RLS policy |
| Audit logging | ✅ Done | All API mutations logged to `audit_logs` |
| Database backup | ✅ Done | Supabase Cloud handles this |

---

### API Security Gaps Found

| Issue | Severity | File | Description |
|-------|----------|------|-------------|
| Timeline GET no ownership check | Medium | `api/leads/[id]/timeline/route.ts` | Employees can view any lead's timeline |
| Timeline POST no ownership check | Medium | `api/leads/[id]/timeline/route.ts` | Employees can add notes to any lead |
| Documents GET no ownership check | Medium | `api/leads/[id]/documents/route.ts` | Employees can view any lead's docs |
| Documents POST no ownership check | Medium | `api/leads/[id]/documents/route.ts` | Employees can upload to any lead |

> Note: RLS policies partially protect this at the DB level, but API-level checks add defense-in-depth.

---

## Implementation Plan

### Phase 1: New Form Fields (Critical — enables Sections 3, 4)

**Files to modify:**
- `supabase/migrations/013_lead_enhancements.sql` — New migration
- `lib/types/index.ts` — Update `SalesLead` interface
- `lib/validations/lead.ts` — Add new field validations + CLIENT_TYPE_OPTIONS
- `lib/supabase/database.types.ts` — Add new columns
- `components/sales-leads/lead-form.tsx` — Add 4 new form fields
- `app/dashboard/sales-leads/page.tsx` — Show estimated_value & location in table/cards
- `app/dashboard/sales-leads/[id]/page.tsx` — Show all new fields in detail view
- `app/api/leads/route.ts` — Handle new fields in POST
- `app/api/leads/[id]/route.ts` — Handle new fields in PUT

**New migration SQL:**
```sql
ALTER TABLE sales_leads ADD COLUMN poc_name TEXT;
ALTER TABLE sales_leads ADD COLUMN location TEXT;
ALTER TABLE sales_leads ADD COLUMN client_type TEXT;
ALTER TABLE sales_leads ADD COLUMN estimated_value NUMERIC(15,2);
CREATE INDEX idx_sales_leads_location ON sales_leads(location);
CREATE INDEX idx_sales_leads_client_type ON sales_leads(client_type);
```

- [ ] 1.1 Create migration `013_lead_enhancements.sql`
- [ ] 1.2 Update `SalesLead` type with new fields
- [ ] 1.3 Update `database.types.ts` with new columns
- [ ] 1.4 Update Zod schema + add `CLIENT_TYPE_OPTIONS`
- [ ] 1.5 Update `LeadForm` with POC, Location, Client Type, Estimated Value fields
- [ ] 1.6 Update list page table columns and mobile cards
- [ ] 1.7 Update detail page profile card
- [ ] 1.8 Update API routes to accept new fields
- [ ] 1.9 Verify TypeScript compiles + tests pass

---

### Phase 2: New Status Values (Section 8)

**Files to modify:**
- `supabase/migrations/013_lead_enhancements.sql` — ALTER TYPE (same migration)
- `lib/types/index.ts` — Update `LeadStatus` union
- `lib/validations/lead.ts` — Update `LEAD_STATUS_OPTIONS`
- `components/sales-leads/lead-status-badge.tsx` — Add colors/labels for new statuses
- `lib/supabase/database.types.ts` — Update enum type

**New migration SQL:**
```sql
ALTER TYPE lead_status ADD VALUE 'meeting_done';
ALTER TYPE lead_status ADD VALUE 'proposal_sent';
ALTER TYPE lead_status ADD VALUE 'negotiation';
```

- [ ] 2.1 Add new enum values to migration
- [ ] 2.2 Update `LeadStatus` type union
- [ ] 2.3 Add new options to `LEAD_STATUS_OPTIONS`
- [ ] 2.4 Add badge colors/labels for `meeting_done`, `proposal_sent`, `negotiation`
- [ ] 2.5 Update `database.types.ts`

---

### Phase 3: WhatsApp Thank You Integration (Section 7)

**Files to modify:**
- `lib/helpers/whatsapp.ts` — Add lead-specific functions
- `app/dashboard/sales-leads/[id]/page.tsx` — Add "Send Thank You" button

- [ ] 3.1 Add `generateLeadThankYouMessage(clientName, salespersonName)` to `whatsapp.ts`
- [ ] 3.2 Add `generateLeadWhatsAppLink(mobile, message)` to `whatsapp.ts`
- [ ] 3.3 Add WhatsApp "Send Thank You" button to lead detail page header
- [ ] 3.4 Use current user's name as salesperson name automatically

---

### Phase 4: Enhanced Filters (Section 9)

**Files to modify:**
- `app/dashboard/sales-leads/page.tsx` — Add new filter dropdowns + date range
- `app/api/leads/route.ts` — Support new filter query params

- [ ] 4.1 Add Date Range filter (from/to date pickers)
- [ ] 4.2 Add Salesperson/Assigned To filter (admin/manager only)
- [ ] 4.3 Add Location text filter
- [ ] 4.4 Add Client Type dropdown filter
- [ ] 4.5 Update API GET to accept new filter params
- [ ] 4.6 Ensure filters work with pagination

---

### Phase 5: Dashboard Widgets (Section 10)

**Files to create/modify:**
- `components/dashboard/lead-stats-widget.tsx` — New component
- `components/dashboard/lead-followups-widget.tsx` — New component
- `app/dashboard/page.tsx` — Add widgets to dashboard

- [ ] 5.1 Create lead stats widget (Total, Converted, Lost, Pipeline Value)
- [ ] 5.2 Create upcoming follow-ups widget
- [ ] 5.3 Add widgets to main dashboard page
- [ ] 5.4 Wire to existing hooks (`useLeadCount`, `useTodayFollowUps`, `useOverdueFollowUps`)

---

### Phase 6: Mobile Enhancements (Section 11)

**Files to modify:**
- `app/dashboard/sales-leads/page.tsx` — Mobile cards enhancement
- `app/dashboard/sales-leads/[id]/page.tsx` — Mobile detail enhancement

- [ ] 6.1 Add `tel:` link on all mobile numbers (one-click call)
- [ ] 6.2 Add WhatsApp quick button on mobile cards
- [ ] 6.3 Add WhatsApp + Call buttons on detail page contact section
- [ ] 6.4 Show new fields (location, estimated value) in mobile cards

---

### Phase 7: API Security Fixes

**Files to modify:**
- `app/api/leads/[id]/timeline/route.ts`
- `app/api/leads/[id]/documents/route.ts`

- [ ] 7.1 Add lead ownership check for employees in timeline GET
- [ ] 7.2 Add lead ownership check for employees in timeline POST
- [ ] 7.3 Add lead ownership check for employees in documents GET
- [ ] 7.4 Add lead ownership check for employees in documents POST

---

### Phase 8: Reminder System Enhancement (Future)

**New files:**
- `supabase/migrations/014_lead_reminders.sql`
- `components/sales-leads/lead-reminder-form.tsx`

- [ ] 8.1 Create `lead_reminders` table (multiple reminders per lead)
- [ ] 8.2 Add reminder types: Call, Meeting, Document Collection, Proposal Follow-up
- [ ] 8.3 Create reminder form component
- [ ] 8.4 Wire to in-app notification system
- [ ] 8.5 Wire email notifications via SMTP (nodemailer)

---

### Phase 9: Lead Analytics Dashboard (Future)

**New files:**
- `app/dashboard/reports/leads/page.tsx` or section in existing reports
- `components/reports/lead-pipeline-chart.tsx`
- `components/reports/lead-conversion-chart.tsx`

- [ ] 9.1 Create lead analytics API endpoint
- [ ] 9.2 Build leads-by-salesperson chart (Recharts)
- [ ] 9.3 Build conversion funnel visualization
- [ ] 9.4 Build estimated pipeline value chart
- [ ] 9.5 Add to existing reports page

---

## Priority Recommendation

| Priority | Phase | Impact | Effort |
|----------|-------|--------|--------|
| **P0** | Phase 1 — New Fields | High (core spec gaps) | Medium |
| **P0** | Phase 2 — New Statuses | High (workflow gaps) | Low |
| **P1** | Phase 3 — WhatsApp | High (user productivity) | Low |
| **P1** | Phase 7 — API Security | Medium (defense in depth) | Low |
| **P2** | Phase 4 — Filters | Medium (discoverability) | Medium |
| **P2** | Phase 5 — Dashboard | Medium (visibility) | Medium |
| **P2** | Phase 6 — Mobile | Medium (field usability) | Low |
| **P3** | Phase 8 — Reminders | Low (enhancement) | High |
| **P3** | Phase 9 — Analytics | Low (reporting) | High |

---

## Files Changed So Far

| File | Change | Status |
|------|--------|--------|
| `components/global/sidebar-config.ts` | Added "Sales Leads" menu item | ✅ Done |
| `components/dashboard/quick-actions-bar.tsx` | Added "New Lead" quick action | ✅ Done |
