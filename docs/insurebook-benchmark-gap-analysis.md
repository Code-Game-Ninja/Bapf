# Insurebook Benchmark Deep-Dive and BAPF Parity Roadmap

Generated: 2026-04-15
Mode: Read-only competitive audit + internal codebase capability assessment
Target: Make BAPF match or exceed Insurebook end-to-end workflows

---

## 1) Scope and audit method

This document is based on:
1. Live, logged-in, read-only flow audit of https://www.insurebook.in/agent/dashboard and linked modules.
2. Deep code scan of BAPF modules (UI pages, API routes, services, hooks, and schema-facing types).
3. No destructive operations performed on Insurebook (no create/update/delete/submit actions).

Audit intent:
1. Identify what Insurebook actually offers in production workflows.
2. Compare BAPF feature-by-feature.
3. Define what is required to reach full functional parity and then surpass it.
4. Estimate realistic implementation effort and sequence.

---

## 2) What Insurebook currently provides (observed modules)

### 2.1 Core CRM and policy operations
1. Dashboard with KPI cards: total clients, total policies, expired policies, due policies.
2. Customer management: list, search, add, edit, deactivate, delete, portal-like credential view fields.
3. Insurance management split by product categories:
   - Life
   - Health
   - Motor
   - WC
   - Other/Fire
4. Policy-centric reporting views:
   - All policies
   - Upcoming renewal and due premium
   - Overdue premium
   - Expired policy
   - Renewal next premium updates

### 2.2 Specialized report stacks
1. Life Insurance Reports menu with specialized segments:
   - Live policy
   - Premium holiday
   - Premium paid-up
   - Upcoming mature
   - Mature
   - Lapsed policy

### 2.3 Commission stack
1. Commission report listing.
2. Manage commission page.

### 2.4 Vehicle document validity stack
1. Dedicated validity tracker table with document-expiry columns:
   - State Permit
   - National Permit
   - Fitness
   - PUC
   - RC
   - RTO Tax
2. Filter and report export actions observed.

### 2.5 Lead management stack
1. Lead dashboard KPIs.
2. Unassigned leads page.
3. Add lead page with assignment flow.
4. All leads page with lead detail panel.
5. Follow-up leads page.
6. Overdue follow-up leads page.
7. Auto assign setting page.
8. Lead import workflow.

### 2.6 Messaging and communication stack
1. Send SMS module with campaign-like pages for:
   - Upcoming renewal
   - Upcoming premium due
   - Vehicle document validity
2. Auto SMS settings with trigger windows (30/15/7/3/1 days etc).
3. SMS plans and purchase flow.
4. SMS history with resend action.

### 2.7 Team and account ops
1. Broker and Agency code management.
2. Team management:
   - Sub agents
   - Employees
   - Role and permissions (visible as custom role entities)
3. Account and settings:
   - Profile
   - Change password
   - Banner
   - Purchase plans
   - WhatsApp message templates
4. Email settings:
   - Email configuration
   - Auto email setting
5. Import workflows:
   - Client import
   - Policy import
   - Combined import (template, upload, preview, validation)

---

## 3) BAPF current capability status vs Insurebook

Status legend:
- Implemented: production-usable and visible
- Partially Implemented: base exists but one or more major UX/workflow gaps remain
- Missing: no equivalent workflow found

| Capability area | Insurebook baseline | BAPF status | Notes |
|---|---|---|---|
| Dashboard KPIs and widgets | Strong | Implemented | BAPF has rich dashboard widgets and role-aware cards. |
| Customer CRM (list/create/edit/deactivate) | Full | Implemented | Includes lookup, bulk import, soft-deactivate, and audit logs. |
| Customer portal credentials ops | Present | Implemented | BAPF includes generate/reset/toggle portal credentials and auth ban/unban. |
| Policy CRUD by type | Full | Implemented | 12 policy types, type-specific fields, role-aware restrictions. |
| Policy lock/unlock for employee control | Present | Implemented | API and UI lock actions are present. |
| Policy verification checklist workflow | Present | Partially Implemented | Verify API exists, but no clear verification action in policy detail UI. |
| Policy import | Present | Implemented | CSV import flow exists with mapping and validation. |
| Customer import | Present | Implemented | CSV/XLS/XLSX import exists. |
| Combined client+policy import | Present | Missing | No dedicated combined import wizard equivalent found. |
| Reports (all/upcoming/overdue/expired) | Strong | Partially Implemented | Strong reports exist, but Insurebook-style segmented report pages are not mirrored one-to-one. |
| Life-specific report stack | Strong | Missing | No dedicated life-report menu for paid-up/lapsed/mature cohorts. |
| Renewal workflow | Strong | Implemented | Renewal pages, status flow, reminders, and calendar present. |
| Commission report + manage commission UI | Present | Partially Implemented | Data layer exists, but commissions page currently redirects/disabled. |
| Vehicle documents validity tracker | Strong | Missing | No dedicated motor document validity module with permit/fitness/PUC/RC/RTO tax expiry matrix. |
| Lead dashboard, unassigned, all, follow-up queues | Full | Partially Implemented | Strong lead module exists; no separate pages for unassigned/follow-up/overdue queues as in Insurebook navigation. |
| Lead auto assignment settings | Present | Missing | Manual reassign/bulk assign exists, but no rule-driven auto assign settings page. |
| Lead import | Present | Missing | No dedicated lead import page/workflow observed. |
| SMS campaigns (renewal/premium/doc validity) | Strong | Missing | No dedicated SMS operations module with queues/history/plans. |
| SMS plan and credits management | Present | Missing | No SMS plan purchase/credit consumption module. |
| SMS auto settings | Present | Missing | No trigger-window SMS automation control page. |
| WhatsApp template management | Present | Partially Implemented | WhatsApp helper links exist; no dedicated template management UI equivalent. |
| Broker & agency code management | Present | Missing | No broker/agency code module in current UI/API surface. |
| Team management (sub-agents/employees) | Full | Partially Implemented | Team hierarchy and user management exist; no explicit sub-agent and employee split modules. |
| Role & permissions management (custom roles) | Present | Partially Implemented | RBAC exists but roles are fixed (admin/manager/employee), no custom role CRUD UI. |
| Profile + change password | Present | Implemented | Available. |
| Banner management | Present | Missing | No banner management page in BAPF. |
| Plan purchase/subscription UI | Present | Missing | No account subscription purchase flow akin to Insurebook. |
| Email configuration UI (provider-level) | Present | Partially Implemented | Email send exists; no dedicated Gmail-connect style config screen. |
| Auto email settings page | Present | Partially Implemented | Some reminder logic exists but no Insurebook-like dedicated automation control UX. |

---

## 4) Where BAPF already exceeds Insurebook

BAPF has major enterprise/operations modules that are broader than the observed Insurebook agent dashboard:
1. Claims lifecycle module with multi-stage statuses.
2. Endorsements workflow module.
3. Invoices + ledger.
4. KYC document module.
5. IRDA report module.
6. SOP management module.
7. Attendance and holiday operations.
8. Campaign and performance modules.
9. Strong security layers (role guard + rate limit + CSRF + audit logging patterns).

Interpretation:
- BAPF is already a larger operations platform.
- The parity effort is mostly about filling channel/distribution workflows and navigation-level UX parity, not rebuilding the core from zero.

---

## 5) Critical gaps blocking “full Insurebook parity”

Priority A (must-have for parity):
1. Dedicated SMS module suite:
   - Upcoming renewal SMS queue
   - Premium due SMS queue
   - Vehicle document validity SMS queue
   - Auto SMS settings
   - SMS plans/credits
   - SMS history and resend
2. Vehicle document validity module (full matrix columns and reminders).
3. Broker and agency code management.
4. Lead auto assignment rules page and assignment engine.
5. Lead import workflow.
6. Commission UI enablement and manage-commission screens.
7. Combined import (client + insurance together with validation).

Priority B (strong parity and differentiation):
1. Life insurance segmented report pages (paid-up, lapsed, mature, upcoming mature, etc).
2. Email settings UX (Gmail/provider connect, sender preference, automation windows).
3. Role management enhancements (custom role definitions if required by your business model).

Priority C (polish):
1. Banner management page.
2. Subscription/plan purchase page (only if commercialized SaaS billing is in scope).
3. Unified import center with progress dashboard.

---

## 6) Engineering roadmap (recommended sequence)

### Phase 0: Hardening and correctness (1-2 weeks)
1. Fix obvious workflow inconsistencies in active modules before expansion.
2. Stabilize communications backend behavior so message channels represent real delivery state.
3. Ensure policy verification action is exposed in UI if verify route remains part of SOP.

Deliverable:
- Existing modules are internally consistent and audit-safe.

### Phase 1: Parity foundation (3-5 weeks)
1. Build Broker & Agency Codes module (master data + assignment + filtering).
2. Build Vehicle Document Validity module with expiry matrix and report export.
3. Enable full commission UX (report/manage actions tied to existing data model).
4. Build Lead Import flow and dedicated lead queue pages (unassigned/follow-up/overdue views).

Deliverable:
- Core operational parity for insurance, lead, and broker workflows.

### Phase 2: Messaging parity (3-5 weeks)
1. Build SMS domain model and provider abstraction.
2. Implement queues for renewal, premium due, and vehicle document reminders.
3. Add auto SMS settings and trigger windows.
4. Add SMS plan/credit and history views.

Deliverable:
- Equivalent communications operations stack with traceability.

### Phase 3: Reporting and import parity (2-4 weeks)
1. Add life-insurance specialized report pages.
2. Add combined import wizard with template download, upload, preview, validation, and commit.
3. Improve email settings UX and auto email controls.

Deliverable:
- Full parity plus stronger compliance/ops framing.

### Phase 4: Product polish and competitive lift (2-3 weeks)
1. Add optional banner and account plan management if strategically required.
2. Performance tuning and UX simplification across all major workflows.
3. Regression hardening and role-based QA coverage.

Deliverable:
- “Production perfect” release candidate.

---

## 7) Effort and team estimate

### Fast-track parity (minimum)
1. Team: 2 full-stack engineers + 1 QA (shared) + 1 product owner.
2. Timeline: 8-10 weeks.
3. Outcome: Functional parity on most high-priority Insurebook flows.

### Full parity plus polish (recommended)
1. Team: 3 full-stack engineers + 1 QA + 1 product owner.
2. Timeline: 12-16 weeks.
3. Outcome: End-to-end parity with stronger architecture and quality.

### Full parity plus differentiation (best)
1. Team: 3-4 engineers + dedicated QA + designer.
2. Timeline: 16-20 weeks.
3. Outcome: Parity complete + superior operations suite positioning.

---

## 8) Suggested data model additions for parity

Add/extend tables to support missing workflows:
1. broker_codes
2. agency_codes
3. vehicle_document_validity
4. vehicle_document_reminders
5. lead_assignment_rules
6. lead_assignment_audit
7. lead_import_batches
8. combined_import_batches
9. sms_templates
10. sms_automation_settings
11. sms_campaigns_or_sms_jobs
12. sms_logs
13. sms_credit_ledger

Add fields where needed:
1. policies: broker_code_id, agency_code_id (or denormalized code strings if simpler).
2. sales_leads: assignment_source (manual/auto), queue metadata.
3. communication_logs: provider_response_id, delivery_status timeline metadata.

---

## 9) Acceptance criteria for “perfect fully and perfect” target

Functional acceptance:
1. Every high-priority Insurebook module has an equivalent BAPF workflow.
2. All queue pages support filter/export/action continuity.
3. All reminder channels produce reliable logs and status traces.

Technical acceptance:
1. Role-based authorization enforced on every write endpoint.
2. Audit events generated for all state-changing actions.
3. Import flows are idempotent and rollback-safe.
4. No critical lint/type/test regressions.

Operational acceptance:
1. End-to-end QA scripts for customer -> policy -> renewal -> reminder -> follow-up.
2. Monitoring dashboards for reminder failures and API errors.
3. SOP documentation for each major module.

---

## 10) Immediate next actions (recommended this week)

1. Freeze parity scope in a PRD using this document.
2. Start Phase 0 hardening branch.
3. Implement Broker/Agency and Vehicle Validity modules first (highest business leverage).
4. Parallel-design SMS architecture while UI parity work starts.
5. Create parity test checklist mapped to each Insurebook module menu.

---

## 11) Final assessment

Can this be done? Yes.

Is BAPF already close? Yes, on core insurance operations it is strong.

What remains to become fully equivalent to the observed Insurebook agent suite?
1. Messaging/SMS stack
2. Vehicle document validity stack
3. Broker/agency code and some lead workflow pages
4. Commission UX enablement
5. Import and report specialization polish

With focused execution, parity plus a better enterprise-grade platform is achievable within one roadmap cycle.
