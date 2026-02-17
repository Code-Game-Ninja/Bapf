/**
 * Mock Data Store — In-memory data for all entities.
 * Replaces Firebase Firestore with static seed data.
 * Mutations modify arrays in memory (reset on page refresh).
 */

import { Timestamp } from "@/lib/mock/timestamp";
import type {
  User,
  Branch,
  Customer,
  Policy,
  Renewal,
  Premium,
  Commission,
  CommissionRule,
  Attendance,
  EarlyCheckoutRequest,
  Notification,
  Document,
  Campaign,
  AuditLog,
  CompanyTemplate,
  SystemConfig,
  Holiday,
  DailyReminder,
} from "@/lib/types";

// ── Helpers ──────────────────────────────────────────────────────

function ts(dateStr: string): Timestamp {
  return Timestamp.fromDate(new Date(dateStr));
}

const NOW = Timestamp.now();

function daysAgo(n: number): Timestamp {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return Timestamp.fromDate(d);
}

function daysFromNow(n: number): Timestamp {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return Timestamp.fromDate(d);
}

// ── 1. BRANCHES ──────────────────────────────────────────────────

export const branches: Branch[] = [
  {
    id: "branch-1",
    name: "Mumbai HQ",
    address: "101, Trade Centre, BKC",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400051",
    phone: "9876543210",
    isActive: true,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "branch-2",
    name: "Pune Branch",
    address: "202, IT Park, Hinjewadi",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411057",
    phone: "9876543211",
    isActive: true,
    createdAt: ts("2024-02-01"),
    updatedAt: ts("2024-02-01"),
  },
];

// ── 2. USERS ─────────────────────────────────────────────────────

export const users: User[] = [
  {
    id: "user-admin",
    uid: "admin-uid-001",
    name: "Rajesh Kumar",
    email: "admin@bpaf.com",
    role: "admin",
    status: "active",
    phone: "9876543200",
    branch_id: "branch-1",
    bio: "System administrator",
    createdAt: ts("2024-01-01"),
    updatedAt: NOW,
    lastLoginAt: NOW,
  },
  {
    id: "user-mgr1",
    uid: "mgr-uid-001",
    name: "Priya Sharma",
    email: "manager@bpaf.com",
    role: "manager",
    status: "active",
    phone: "9876543201",
    branch_id: "branch-1",
    bio: "Mumbai branch manager",
    createdAt: ts("2024-01-15"),
    updatedAt: NOW,
    lastLoginAt: daysAgo(1),
  },
  {
    id: "user-mgr2",
    uid: "mgr-uid-002",
    name: "Amit Patel",
    email: "manager2@bpaf.com",
    role: "manager",
    status: "active",
    phone: "9876543202",
    branch_id: "branch-2",
    bio: "Pune branch manager",
    createdAt: ts("2024-02-01"),
    updatedAt: NOW,
    lastLoginAt: daysAgo(2),
  },
  {
    id: "user-emp1",
    uid: "emp-uid-001",
    name: "Sneha Desai",
    email: "employee@bpaf.com",
    role: "employee",
    status: "active",
    phone: "9876543203",
    branch_id: "branch-1",
    bio: "Insurance agent",
    createdAt: ts("2024-03-01"),
    updatedAt: NOW,
    lastLoginAt: daysAgo(0),
  },
  {
    id: "user-emp2",
    uid: "emp-uid-002",
    name: "Vikram Singh",
    email: "employee2@bpaf.com",
    role: "employee",
    status: "active",
    phone: "9876543204",
    branch_id: "branch-2",
    bio: "Insurance agent",
    createdAt: ts("2024-03-15"),
    updatedAt: NOW,
    lastLoginAt: daysAgo(1),
  },
  {
    id: "user-emp3",
    uid: "emp-uid-003",
    name: "Anita Joshi",
    email: "employee3@bpaf.com",
    role: "employee",
    status: "active",
    phone: "9876543205",
    branch_id: "branch-1",
    createdAt: ts("2024-04-01"),
    updatedAt: NOW,
  },
  {
    id: "user-inactive",
    uid: "inactive-uid-001",
    name: "Rahul Mehta",
    email: "inactive@bpaf.com",
    role: "employee",
    status: "inactive",
    phone: "9876543206",
    branch_id: "branch-1",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-06-01"),
  },
];

// Demo credentials map: email → password → user
export const DEMO_CREDENTIALS: Record<string, { password: string; user: User }> = {
  "admin@bpaf.com": { password: "admin123", user: users[0] },
  "manager@bpaf.com": { password: "manager123", user: users[1] },
  "manager2@bpaf.com": { password: "manager123", user: users[2] },
  "employee@bpaf.com": { password: "employee123", user: users[3] },
  "employee2@bpaf.com": { password: "employee123", user: users[4] },
  "employee3@bpaf.com": { password: "employee123", user: users[5] },
};

// ── 3. CUSTOMERS ─────────────────────────────────────────────────

export const customers: Customer[] = Array.from({ length: 20 }, (_, i) => ({
  id: `cust-${String(i + 1).padStart(3, "0")}`,
  uid: `C-${1001 + i}`,
  name: [
    "Arun Nair", "Meena Iyer", "Suresh Reddy", "Lakshmi Devi", "Karan Malhotra",
    "Deepa Gupta", "Mohan Das", "Kavitha Rao", "Sanjay Verma", "Pooja Shah",
    "Ravi Shankar", "Nandini Bhat", "Ganesh Pillai", "Anitha Thomas", "Vijay Kumar",
    "Sunita Agarwal", "Harish Menon", "Rekha Jain", "Manoj Tiwari", "Divya Kapoor",
  ][i],
  email: `customer${i + 1}@example.com`,
  phone: `98765${String(43210 + i).padStart(5, "0")}`,
  address: `${100 + i}, Main Road`,
  city: i % 2 === 0 ? "Mumbai" : "Pune",
  state: "Maharashtra",
  pincode: i % 2 === 0 ? "400001" : "411001",
  created_by: i % 3 === 0 ? "user-emp1" : i % 3 === 1 ? "user-emp2" : "user-emp3",
  createdAt: daysAgo(180 - i * 8),
  updatedAt: daysAgo(90 - i * 4),
}));

// ── 4. POLICIES ──────────────────────────────────────────────────

const POLICY_TYPES_LIST = ["motor", "health", "life", "fire", "marine", "travel"] as const;
const INSURER_NAMES = [
  "Bajaj Allianz", "ICICI Lombard", "HDFC Ergo", "LIC", "New India Assurance",
  "Star Health", "SBI General", "TATA AIG",
];

export const policies: Policy[] = Array.from({ length: 25 }, (_, i) => {
  const pType = POLICY_TYPES_LIST[i % POLICY_TYPES_LIST.length];
  const custIdx = i % 20;
  const isActive = i < 18;
  const isExpired = i >= 18 && i < 22;

  return {
    id: `pol-${String(i + 1).padStart(3, "0")}`,
    policy_number: `${pType.toUpperCase().slice(0, 3)}-2025-${String(i + 1).padStart(4, "0")}`,
    policy_type: pType,
    customer_id: customers[custIdx].id,
    customer_name: customers[custIdx].name,
    start_date: daysAgo(365 - i * 10),
    end_date: isActive ? daysFromNow(i * 15 + 30) : daysAgo(i - 18 > 0 ? (i - 18) * 10 : 5),
    premium_amount: 10000 + i * 2500,
    sum_insured: 500000 + i * 100000,
    insurer_name: INSURER_NAMES[i % INSURER_NAMES.length],
    payment_frequency: (["annual", "semi-annual", "quarterly", "monthly"] as const)[i % 4],
    status: isActive ? "active" : isExpired ? "expired" : i === 22 ? "cancelled" : "archived",
    assigned_to: i % 2 === 0 ? "user-emp1" : "user-emp2",
    assigned_to_name: i % 2 === 0 ? "Sneha Desai" : "Vikram Singh",
    lockedForEmployee: false,
    verification_confirmed: i < 15,
    remark: i % 5 === 0 ? "Customer requested annual review" : undefined,
    remark_updated_by: i % 5 === 0 ? "user-mgr1" : undefined,
    remark_updated_at: i % 5 === 0 ? daysAgo(30) : undefined,
    branch_id: i % 2 === 0 ? "branch-1" : "branch-2",
    campaign_id: i < 5 ? `camp-${i + 1}` : undefined,
    created_by: i % 2 === 0 ? "user-emp1" : "user-emp2",
    createdAt: daysAgo(350 - i * 10),
    updatedAt: daysAgo(30 - i),
  } as Policy;
});

// ── 5. RENEWALS ──────────────────────────────────────────────────

export const renewals: Renewal[] = Array.from({ length: 15 }, (_, i) => ({
  id: `ren-${String(i + 1).padStart(3, "0")}`,
  policy_id: policies[i].id,
  policy_number: policies[i].policy_number,
  customer_id: policies[i].customer_id,
  customer_name: policies[i].customer_name,
  status: (["due", "contacted", "renewed", "lost"] as const)[i % 4],
  notes: i % 3 === 0 ? "Customer called, will renew next week" : undefined,
  due_date: i < 7 ? daysFromNow(i * 7 + 1) : daysAgo(i * 3),
  renewed_date: i % 4 === 2 ? daysAgo(5) : undefined,
  updated_by: "user-mgr1",
  createdAt: daysAgo(60 - i * 3),
  updatedAt: daysAgo(10 - i),
}));

// ── 6. PREMIUMS ──────────────────────────────────────────────────

export const premiums: Premium[] = Array.from({ length: 20 }, (_, i) => ({
  id: `prem-${String(i + 1).padStart(3, "0")}`,
  policy_id: policies[i % 25].id,
  user_id: i % 2 === 0 ? "user-emp1" : "user-emp2",
  amount: 10000 + i * 1500,
  period: `2025-${String((i % 12) + 1).padStart(2, "0")}`,
  status: (["pending", "collected", "overdue"] as const)[i % 3],
  collected_date: i % 3 === 1 ? daysAgo(i * 2) : undefined,
  notes: i % 4 === 0 ? "Collected via cheque" : undefined,
  createdAt: daysAgo(90 - i * 4),
  updatedAt: daysAgo(30 - i),
}));

// ── 7. COMMISSIONS ───────────────────────────────────────────────

export const commissions: Commission[] = Array.from({ length: 15 }, (_, i) => ({
  id: `comm-${String(i + 1).padStart(3, "0")}`,
  policy_id: policies[i].id,
  policy_number: policies[i].policy_number,
  user_id: i % 2 === 0 ? "user-emp1" : "user-emp2",
  user_name: i % 2 === 0 ? "Sneha Desai" : "Vikram Singh",
  amount: 1000 + i * 500,
  status: (["pending", "approved", "paid"] as const)[i % 3],
  paid_date: i % 3 === 2 ? daysAgo(i * 3) : undefined,
  createdAt: daysAgo(60 - i * 3),
  updatedAt: daysAgo(10 - i),
}));

// ── 8. COMMISSION RULES ──────────────────────────────────────────

export const commissionRules: CommissionRule[] = [
  {
    id: "rule-1",
    policy_type: "motor",
    commission_type: "percentage",
    value: 15,
    min_premium: 0,
    max_premium: 50000,
    isActive: true,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "rule-2",
    policy_type: "health",
    commission_type: "percentage",
    value: 12,
    min_premium: 0,
    max_premium: 100000,
    isActive: true,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "rule-3",
    policy_type: "life",
    commission_type: "percentage",
    value: 20,
    isActive: true,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "rule-4",
    policy_type: "fire",
    commission_type: "flat",
    value: 5000,
    isActive: true,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "rule-5",
    policy_type: "marine",
    commission_type: "percentage",
    value: 10,
    isActive: false,
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-06-01"),
  },
];

// ── 9. ATTENDANCE ────────────────────────────────────────────────

function generateAttendance(): Attendance[] {
  const records: Attendance[] = [];
  const activeUsers = users.filter((u) => u.status === "active");

  for (let day = 0; day < 30; day++) {
    for (const u of activeUsers) {
      const d = new Date();
      d.setDate(d.getDate() - day);
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue; // skip weekends

      const dateStr = d.toISOString().split("T")[0];
      const checkInDate = new Date(d);
      checkInDate.setHours(9, Math.floor(Math.random() * 30), 0);
      const checkOutDate = new Date(d);
      checkOutDate.setHours(17 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0);

      const isLate = checkInDate.getHours() >= 10;
      const workedHours = (checkOutDate.getTime() - checkInDate.getTime()) / 3600000;

      records.push({
        id: `att-${u.id}-${dateStr}`,
        user_id: u.id,
        user_name: u.name,
        date: dateStr,
        check_in: day === 0 && new Date().getHours() < 9 ? undefined : Timestamp.fromDate(checkInDate),
        check_out: day === 0 ? undefined : Timestamp.fromDate(checkOutDate),
        status: day === 0 ? "present" : isLate ? "late" : "present",
        worked_hours: day === 0 ? undefined : Math.round(workedHours * 10) / 10,
        branch_id: u.branch_id,
        createdAt: Timestamp.fromDate(checkInDate),
        updatedAt: Timestamp.fromDate(checkOutDate),
      });
    }
  }
  return records;
}

export const attendance: Attendance[] = generateAttendance();

// ── 10. EARLY CHECKOUT REQUESTS ──────────────────────────────────

export const earlyCheckoutRequests: EarlyCheckoutRequest[] = [
  {
    id: "eco-1",
    user_id: "user-emp1",
    user_name: "Sneha Desai",
    attendance_id: attendance[0]?.id || "att-1",
    date: new Date().toISOString().split("T")[0],
    reason: "Doctor appointment",
    status: "pending",
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "eco-2",
    user_id: "user-emp2",
    user_name: "Vikram Singh",
    attendance_id: attendance[1]?.id || "att-2",
    date: new Date(Date.now() - 86400000).toISOString().split("T")[0],
    reason: "Family emergency",
    status: "approved",
    reviewed_by: "Priya Sharma",
    reviewed_at: daysAgo(1),
    review_note: "Approved",
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

// ── 11. NOTIFICATIONS ────────────────────────────────────────────

export const notifications: Notification[] = Array.from({ length: 15 }, (_, i) => ({
  id: `notif-${String(i + 1).padStart(3, "0")}`,
  user_id: users[i % 5].id,
  title: [
    "Policy Expiring Soon",
    "Renewal Due",
    "New Assignment",
    "Attendance Reminder",
    "Commission Approved",
    "System Update",
  ][i % 6],
  message: [
    "Policy MOT-2025-0001 expires in 7 days",
    "Renewal for customer Arun Nair is due",
    "You have been assigned a new policy",
    "Please mark your attendance today",
    "Your commission of ₹5,000 has been approved",
    "System maintenance scheduled for tonight",
  ][i % 6],
  type: (["policy_expiry", "renewal", "assignment", "attendance", "commission", "system"] as const)[i % 6],
  read: i > 5,
  link: i < 3 ? "/dashboard/policies" : undefined,
  createdAt: daysAgo(i * 2),
  updatedAt: daysAgo(i * 2),
}));

// ── 12. DOCUMENTS ────────────────────────────────────────────────

export const documents: Document[] = Array.from({ length: 20 }, (_, i) => ({
  id: `doc-${String(i + 1).padStart(3, "0")}`,
  policy_id: i < 15 ? policies[i].id : undefined,
  customer_id: customers[i % 20].id,
  uploaded_by: i % 2 === 0 ? "user-emp1" : "user-emp2",
  file_path: `documents/${i + 1}_policy.pdf`,
  file_url: `https://example.com/documents/${i + 1}_policy.pdf`,
  document_type: (["policy_pdf", "id_proof", "claim", "endorsement"] as const)[i % 4],
  file_name: `document_${i + 1}.pdf`,
  file_size: 1024 * (100 + i * 50),
  createdAt: daysAgo(60 - i * 3),
  updatedAt: daysAgo(60 - i * 3),
}));

// ── 13. CAMPAIGNS ────────────────────────────────────────────────

export const campaigns: Campaign[] = Array.from({ length: 10 }, (_, i) => ({
  id: `camp-${i + 1}`,
  name: [
    "Summer Motor Sale", "Health First", "Life Secure", "Fire Safety Drive",
    "Marine Special", "Travel Season", "Monsoon Offer", "Diwali Bonanza",
    "New Year Kickoff", "Q2 Push",
  ][i],
  channel: (["email", "sms", "whatsapp", "social"] as const)[i % 4],
  budget: 50000 + i * 25000,
  start_date: daysAgo(90 - i * 10),
  end_date: i < 5 ? daysFromNow(30 + i * 10) : daysAgo(i * 5),
  status: i < 3 ? "active" : i < 7 ? "completed" : "draft",
  created_by: "user-mgr1",
  linked_policies_count: i < 5 ? i + 2 : 0,
  total_premium_generated: i < 5 ? (i + 2) * 25000 : 0,
  roi: i < 5 ? Math.round(((i + 2) * 25000 - (50000 + i * 25000)) / (50000 + i * 25000) * 100) : 0,
  createdAt: daysAgo(100 - i * 10),
  updatedAt: daysAgo(10 - i),
}));

// ── 14. AUDIT LOGS ───────────────────────────────────────────────

export const auditLogs: AuditLog[] = Array.from({ length: 30 }, (_, i) => ({
  id: `log-${String(i + 1).padStart(3, "0")}`,
  user_id: users[i % 5].id,
  user_name: users[i % 5].name,
  action: (["create", "update", "delete", "login", "logout", "pdf_upload"] as const)[i % 6],
  module: (["policy", "customer", "auth", "premium", "renewal", "attendance"] as const)[i % 6],
  details: `${(["Created", "Updated", "Deleted", "Logged in", "Logged out", "Uploaded PDF"] as const)[i % 6]} — record #${i + 1}`,
  ip_address: "192.168.1." + (100 + i),
  pdfUploaded: i % 6 === 5,
  createdAt: daysAgo(i),
  updatedAt: daysAgo(i),
}));

// ── 15. COMPANY TEMPLATES ────────────────────────────────────────

export const companyTemplates: CompanyTemplate[] = [
  {
    id: "tpl-1",
    name: "Bajaj Allianz",
    code: "bajaj_allianz",
    is_active: true,
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*No\\.?\\s*:?\\s*(\\S+)" },
      { field: "premium_amount", label: "Premium", regex: "Premium\\s*:?\\s*₹?\\s*([\\d,]+)" },
    ],
    supported_policy_types: ["motor", "health", "fire"],
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "tpl-2",
    name: "ICICI Lombard",
    code: "icici_lombard",
    is_active: true,
    extraction_patterns: [
      { field: "policy_number", label: "Policy Number", regex: "Policy\\s*No\\.?\\s*:?\\s*(\\S+)" },
    ],
    supported_policy_types: ["motor", "health", "travel"],
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
];

// ── 16. SYSTEM CONFIG ────────────────────────────────────────────

export const systemConfig: SystemConfig[] = [
  {
    id: "cfg-session-timeout",
    key: "session_timeout_minutes",
    value: 30,
    category: "security",
    description: "Auto-logout timeout in minutes",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "cfg-max-upload",
    key: "max_upload_size_mb",
    value: 50,
    category: "general",
    description: "Maximum file upload size in MB",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "cfg-attendance-start",
    key: "attendance_start_time",
    value: "09:00",
    category: "attendance",
    description: "Office start time",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "cfg-attendance-end",
    key: "attendance_end_time",
    value: "18:00",
    category: "attendance",
    description: "Office end time",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
  {
    id: "cfg-company-name",
    key: "company_name",
    value: "BP & AF Insurance Brokers",
    category: "general",
    description: "Company name",
    createdAt: ts("2024-01-01"),
    updatedAt: ts("2024-01-01"),
  },
];

// ── 17. HOLIDAYS ─────────────────────────────────────────────────

export const holidays: Holiday[] = [
  { id: "hol-1", name: "Republic Day", date: "2025-01-26", isRecurring: true, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
  { id: "hol-2", name: "Holi", date: "2025-03-14", isRecurring: false, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
  { id: "hol-3", name: "Independence Day", date: "2025-08-15", isRecurring: true, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
  { id: "hol-4", name: "Gandhi Jayanti", date: "2025-10-02", isRecurring: true, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
  { id: "hol-5", name: "Diwali", date: "2025-10-20", isRecurring: false, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
  { id: "hol-6", name: "Christmas", date: "2025-12-25", isRecurring: true, createdAt: ts("2024-01-01"), updatedAt: ts("2024-01-01") },
];

// ── 18. DAILY REMINDERS ──────────────────────────────────────────

export const dailyReminders: DailyReminder[] = [];
