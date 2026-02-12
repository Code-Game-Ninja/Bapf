import { z } from "zod";

// ---- User Validations ----

export const createUserSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["admin", "manager", "employee"]),
  phone: z.string().optional(),
  branch_id: z.string().optional(),
});

export type CreateUserFormData = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  role: z.enum(["admin", "manager", "employee"]),
  phone: z.string().optional(),
  branch_id: z.string().optional(),
  bio: z.string().optional(),
  status: z.enum(["active", "inactive"]),
});

export type UpdateUserFormData = z.infer<typeof updateUserSchema>;

// ---- Notification Validations ----

export const NOTIFICATION_TYPES = [
  { value: "policy_expiry", label: "Policy Expiry", color: "#ef4444" },
  { value: "renewal", label: "Renewal", color: "#f59e0b" },
  { value: "assignment", label: "Assignment", color: "#3b82f6" },
  { value: "attendance", label: "Attendance", color: "#8b5cf6" },
  { value: "commission", label: "Commission", color: "#10b981" },
  { value: "system", label: "System", color: "#6b7280" },
] as const;

export const sendNotificationSchema = z.object({
  title: z.string().min(1, "Title is required"),
  message: z.string().min(1, "Message is required"),
  type: z.enum([
    "policy_expiry",
    "renewal",
    "assignment",
    "attendance",
    "commission",
    "system",
  ]),
  user_ids: z.array(z.string()).min(1, "Select at least one user"),
  link: z.string().optional(),
});

export type SendNotificationFormData = z.infer<typeof sendNotificationSchema>;

// ---- Settings Validations ----

export const SETTINGS_CATEGORIES = [
  { value: "general", label: "General" },
  { value: "policy", label: "Policy" },
  { value: "attendance", label: "Attendance" },
  { value: "branches", label: "Branches" },
  { value: "notifications", label: "Notifications" },
  { value: "commissions", label: "Commissions" },
  { value: "holidays", label: "Holidays" },
  { value: "security", label: "Security" },
  { value: "dropdowns", label: "Dropdowns" },
  { value: "company_templates", label: "Company Templates" },
];

export const settingSchema = z.object({
  key: z.string().min(1, "Key is required"),
  value: z.string().min(1, "Value is required"),
  category: z.string().min(1, "Category is required"),
  description: z.string().optional(),
});

export type SettingFormData = z.infer<typeof settingSchema>;

// ---- Role Config ----

export const ROLE_CONFIG = {
  admin: { label: "Admin", color: "#ef4444", description: "Full system access" },
  manager: { label: "Manager", color: "#f59e0b", description: "Team management" },
  employee: { label: "Employee", color: "#3b82f6", description: "Standard access" },
};

export const STATUS_CONFIG = {
  active: { label: "Active", color: "#10b981" },
  inactive: { label: "Inactive", color: "#6b7280" },
};
