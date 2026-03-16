import { z } from "zod";

/**
 * Zod schema for Sales Lead creation/editing
 */
export const leadSchema = z.object({
  customer_name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be under 100 characters")
    .trim(),
  mobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Must be a valid 10-digit Indian mobile number")
    .trim(),
  alt_mobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Must be a valid 10-digit Indian mobile number")
    .optional()
    .or(z.literal("")),
  email: z
    .string()
    .email("Invalid email address")
    .max(200, "Email must be under 200 characters")
    .transform((v) => v.toLowerCase().trim())
    .optional()
    .or(z.literal("")),
  source: z.enum([
    "referral",
    "walk_in",
    "online",
    "telecall",
    "social_media",
    "agent",
    "other",
  ]),
  assigned_to: z.string().uuid("Must select an employee"),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z
    .enum([
      "new",
      "contacted",
      "follow_up",
      "interested",
      "not_interested",
      "converted",
      "lost",
    ])
    .optional(),
  notes: z
    .string()
    .max(2000, "Notes must be under 2000 characters")
    .optional()
    .or(z.literal("")),
  follow_up_date: z.string().optional().or(z.literal("")),
});

export type LeadFormData = z.infer<typeof leadSchema>;

/**
 * Zod schema for adding a note to a lead timeline
 */
export const leadNoteSchema = z.object({
  content: z
    .string()
    .min(1, "Note cannot be empty")
    .max(2000, "Note must be under 2000 characters"),
});

export type LeadNoteFormData = z.infer<typeof leadNoteSchema>;

/**
 * Lead source labels for display
 */
export const LEAD_SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: "referral", label: "Referral" },
  { value: "walk_in", label: "Walk-in" },
  { value: "online", label: "Online" },
  { value: "telecall", label: "Telecall" },
  { value: "social_media", label: "Social Media" },
  { value: "agent", label: "Agent" },
  { value: "other", label: "Other" },
];

/**
 * Lead priority labels for display
 */
export const LEAD_PRIORITY_OPTIONS: { value: string; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

/**
 * Lead status labels for display
 */
export const LEAD_STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "follow_up", label: "Follow-Up" },
  { value: "interested", label: "Interested" },
  { value: "not_interested", label: "Not Interested" },
  { value: "converted", label: "Converted" },
  { value: "lost", label: "Lost" },
];
