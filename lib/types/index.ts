// ============================================================
// BP & AF Insurance Broker — Core TypeScript Types
// Mapped from ER Diagram (14 entities) + Existing Codebase
// ============================================================

// ---- Enums & Unions ----

export type UserRole = "admin" | "manager" | "employee";
export type UserStatus = "active" | "inactive";

export type PolicyStatus = "active" | "expired" | "cancelled" | "archived";
export type PolicyType = "motor" | "health" | "life" | "fire" | "marine" | "burglary" | "liability" | "workmen_compensation" | "car_ear" | "surety_bond" | "travel" | "other";
export type PaymentFrequency = "annual" | "semi-annual" | "quarterly" | "monthly" | "single";

export type RenewalStatus = "due" | "contacted" | "renewed" | "lost";

export type PremiumStatus = "pending" | "collected" | "overdue";

export type CommissionStatus = "pending" | "approved" | "paid" | "rejected";
export type CommissionType = "percentage" | "flat";

export type AttendanceStatus = "present" | "absent" | "half-day" | "late" | "leave";

export type NotificationType = "policy_expiry" | "renewal" | "assignment" | "attendance" | "commission" | "system" | "lead_assignment" | "lead_follow_up" | "lead_status";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "login"
  | "logout"
  | "pdf_upload"
  | "bulk_import"
  | "config_change"
  | "password_change"
  | "forbidden_access"
  | "ip_blocked"
  | "role_denied"
  | "rate_limited"
  | "deactivate";

// ---- Base Interface ----

export interface BaseDocument {
  id: string;
  createdAt: string;
  updatedAt: string;
}

// ---- 1. USER ----

export interface User extends BaseDocument {
  uid: string; // Supabase Auth UID
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  branch_id?: string;
  bio?: string;
  avatarUrl?: string;
  lastLoginAt?: string;
}

// ---- 2. BRANCH ----

export interface Branch extends BaseDocument {
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone?: string;
  isActive: boolean;
}

// ---- 3. CUSTOMER ----

export type CustomerStatus = "active" | "inactive";

export interface Customer extends BaseDocument {
  uid: string; // 4-digit unique ID (e.g., "C-1234")
  name: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  status?: CustomerStatus; // Defaults to "active"; "inactive" = soft-deleted
  deletedAt?: string;
  deleted_by?: string;
  created_by: string; // FK → User.id
}

// ---- 4. POLICY ----

export interface Policy extends BaseDocument {
  policy_number: string; // Auto: TYPE-YEAR-NNNN
  policy_type: PolicyType;
  customer_id: string; // FK → Customer.id
  customer_name: string; // Denormalized for list view
  start_date: string;
  end_date: string;
  premium_amount: number;
  sum_insured?: number;
  insurer_name?: string;
  payment_frequency?: PaymentFrequency;
  status: PolicyStatus;
  assigned_to: string; // FK → User.id (employee)
  assigned_to_name?: string; // Denormalized
  pdf_url?: string;
  lockedForEmployee: boolean;
  verification_confirmed: boolean;
  remark?: string;
  remark_updated_by?: string;
  remark_updated_at?: string;
  branch_id?: string;
  campaign_id?: string; // FK → Campaign.id (optional linking)
  created_by: string; // FK → User.id

  // ── Policy-type-specific fields ──
  motor_category?: "retail" | "fleet";           // Motor: Retail or Fleet
  vehicle_number?: string;                        // Motor
  vehicle_type?: string;                          // Motor
  health_policy_type?: "single" | "floater";      // Health: Single or Floater
  plan_name?: string;                             // Health / Life
  life_plan_type?: "endowment" | "term_plan" | "ulip" | "moneyback"; // Life
  risk_location?: string;                         // Fire / Burglary
  marine_policy_type?: "single_transit" | "open_import" | "open_export" | "stop"; // Marine
  liability_type?: "public" | "product";          // Liability
  policy_tenure?: string;                         // WC / Surety Bond (text when < 1 year)
  project_name?: string;                          // CAR-EAR / Surety Bond
  project_location?: string;                      // CAR-EAR / Surety Bond
  principal?: string;                             // CAR-EAR / Surety Bond
  surety_bond_type?: "bid_bond" | "performance_bond" | "mobilisation_bond" | "retention_bond"; // Surety Bond
}

// ---- 5. RENEWAL ----

export interface Renewal extends BaseDocument {
  policy_id: string; // FK → Policy.id
  policy_number?: string; // Denormalized
  customer_id: string; // FK → Customer.id
  customer_name?: string; // Denormalized
  status: RenewalStatus;
  notes?: string;
  due_date: string;
  renewed_date?: string;
  updated_by: string; // FK → User.id
}

// ---- 6. PREMIUM ----

export interface Premium extends BaseDocument {
  policy_id: string; // FK → Policy.id
  policy_number?: string; // Human-readable policy number
  customer_id?: string; // FK → Customer.id
  customer_name?: string;
  user_id?: string; // FK → User.id (collector)
  amount: number;
  period?: string; // e.g., "2026-02", "2026-Q1"
  due_date?: string;
  status: PremiumStatus;
  collected_date?: string;
  collected_at?: string;
  collected_by?: string;
  created_by?: string;
  notes?: string;
}

// ---- 7. COMMISSION ----

export interface Commission extends BaseDocument {
  policy_id: string; // FK → Policy.id
  policy_number?: string;
  user_id: string; // FK → User.id (agent)
  user_name?: string;
  amount: number;
  status: CommissionStatus;
  paid_date?: string;
  rule_id?: string; // FK → CommissionRule.id
}

// ---- 8. COMMISSION RULE ----

export interface CommissionRule extends BaseDocument {
  policy_type: PolicyType;
  commission_type: CommissionType;
  value: number; // Percentage (e.g., 10) or flat amount
  min_premium?: number; // Tier: min premium for this rate
  max_premium?: number; // Tier: max premium for this rate
  insurer_name?: string; // Optional: insurer-specific rule
  isActive: boolean;
}

// ---- 9. ATTENDANCE ----

export type EarlyCheckoutStatus = "pending" | "approved" | "rejected";

export interface Attendance extends BaseDocument {
  user_id: string; // FK → User.id
  user_name?: string;
  date: string; // ISO date: "2026-02-11"
  check_in?: string;
  check_out?: string;
  status: AttendanceStatus;
  worked_hours?: number;
  branch_id?: string;
  override_by?: string; // FK → User.id (admin/manager who overrode)
  override_reason?: string;
}

export interface EarlyCheckoutRequest extends BaseDocument {
  user_id: string; // FK → User.id (requester)
  user_name: string;
  attendance_id: string; // FK → Attendance.id
  date: string; // ISO date
  reason: string;
  status: EarlyCheckoutStatus;
  reviewed_by?: string; // Admin/Manager UUID
  reviewed_at?: string;
  review_note?: string;
}

// ---- 10. NOTIFICATION ----

export interface Notification extends BaseDocument {
  user_id: string; // FK → User.id (recipient)
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link?: string; // Optional route to navigate to
}

// ---- 11. DOCUMENT ----

export interface Document extends BaseDocument {
  policy_id?: string; // FK → Policy.id
  customer_id?: string; // FK → Customer.id
  uploaded_by: string; // FK → User.id
  file_path: string; // Supabase Storage path
  file_url: string; // Download URL
  document_type: string; // e.g., "policy_pdf", "id_proof", "claim"
  file_name: string;
  file_size?: number; // bytes
}

// ---- 12. CAMPAIGN ----

export interface Campaign extends BaseDocument {
  name: string;
  channel: string; // e.g., "email", "sms", "whatsapp", "social"
  budget: number;
  start_date?: string;
  end_date?: string;
  status?: "draft" | "active" | "completed";
  created_by: string;
  // Performance tracking (computed)
  linked_policies_count?: number;
  total_premium_generated?: number;
  roi?: number; // (premium - budget) / budget * 100
}

// ---- 13. AUDIT LOG ----

export interface AuditLog extends BaseDocument {
  user_id: string; // FK → User.id
  user_name?: string;
  action: AuditAction;
  module: string; // e.g., "policy", "customer", "auth"
  details: string; // JSON string or description
  ip_address?: string;
  pdfUploaded?: boolean;
}

// ---- 14. COMPANY TEMPLATE ----

export interface ExtractionPattern {
  field: string; // Target field (e.g., "policy_number", "premium_amount")
  label: string; // Human-readable label
  regex: string; // Regex pattern to match in PDF text
  group?: number; // Capture group index (default 1)
}

export interface CompanyTemplate extends BaseDocument {
  name: string; // Insurer name (e.g., "Bajaj Allianz")
  code: string; // Short code (e.g., "bajaj_allianz")
  logo_url?: string;
  is_active: boolean;
  extraction_patterns: ExtractionPattern[]; // Key-value extraction patterns for PDF
  supported_policy_types: string[]; // Policy types this insurer offers
}

// ---- CONFIG / SETTINGS ----

export interface SystemConfig extends BaseDocument {
  key: string;
  value: unknown;
  category: string; // e.g., "general", "policy", "attendance", "security"
  description?: string;
}

// ---- HOLIDAY ----

export interface Holiday extends BaseDocument {
  name: string;
  date: string; // ISO date
  isRecurring: boolean;
}

// ---- REMINDER ----

export interface DailyReminder extends BaseDocument {
  user_id: string;
  dismissed_at: string;
  date: string; // ISO date
}

// ---- POLICY VERIFICATION LOG ----

export interface PolicyVerificationLog extends BaseDocument {
  policy_id: string;
  verified_by: string;
  checks: {
    policyNumberCorrect: boolean;
    datesCorrect: boolean;
    premiumCorrect: boolean;
    customerCorrect: boolean;
  };
}

// ---- HELPER TYPES ----

export type WithoutId<T> = Omit<T, "id" | "createdAt" | "updatedAt">;

export type CreateInput<T> = Omit<T, "id" | "createdAt" | "updatedAt">;

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  hasMore: boolean;
  lastDoc?: unknown;
}

export interface ExpiryBucket {
  label: string;
  count: number;
  policies: Policy[];
}

// ---- 15. SALES LEAD ----

export type LeadStatus = "new" | "contacted" | "follow_up" | "interested" | "meeting_done" | "proposal_sent" | "negotiation" | "not_interested" | "converted" | "lost";
export type LeadSource = "referral" | "walk_in" | "online" | "telecall" | "social_media" | "agent" | "other";
export type LeadPriority = "low" | "medium" | "high" | "urgent";
export type ClientType = "individual" | "corporate" | "sme" | "government" | "contractor" | "manufacturer" | "transporter" | "trader" | "other";

export interface SalesLead extends BaseDocument {
  lead_number: string;
  lead_date: string;
  customer_name: string;
  mobile: string;
  alt_mobile?: string;
  email?: string;
  source: LeadSource;
  assigned_to: string; // FK → User.id
  assigned_to_name?: string;
  priority: LeadPriority;
  status: LeadStatus;
  notes?: string;
  follow_up_date?: string;
  meeting_date?: string;
  poc_name?: string;
  location?: string;
  client_type?: ClientType;
  estimated_value?: number;
  branch_id?: string;
  converted_customer_id?: string;
  converted_at?: string;
  lead_score?: number;
  created_by: string; // FK → User.id
  created_by_name?: string;
  deleted_at?: string;
  deleted_by?: string;
}

export interface LeadTimeline extends BaseDocument {
  lead_id: string;
  action: string;
  description: string;
  old_value?: string;
  new_value?: string;
  next_action?: string;
  performed_by: string;
  performed_by_name?: string;
  metadata?: Record<string, unknown>;
}

export interface LeadDocument extends BaseDocument {
  lead_id: string;
  file_name: string;
  file_path: string;
  file_url: string;
  file_size?: number;
  document_type?: string;
  uploaded_by: string;
}

export interface LeadReminder extends BaseDocument {
  lead_id: string;
  reminder_type: "call" | "meeting" | "document" | "proposal" | "other";
  reminder_date: string;
  note?: string;
  status: "pending" | "done" | "snoozed";
  created_by: string;
  created_by_name?: string;
}
