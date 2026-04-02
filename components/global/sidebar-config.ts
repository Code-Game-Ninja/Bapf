import {
  LayoutDashboard,
  Users,
  FileText,
  CalendarClock,
  DollarSign,
  Clock,
  Bell,
  FolderOpen,
  Archive,
  Megaphone,
  BarChart3,
  Shield,
  UserCog,
  Settings,
  Target,
  FileCheck,
  ShieldAlert,
  Receipt,
  BookOpen,
  MessageSquare,
  TrendingUp,
  UsersRound,
  ClipboardList,
  FileSearch,
  GitBranch,
} from "lucide-react";
import type { UserRole } from "@/lib/types";

export interface MenuItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[];
  children?: { label: string; href: string; roles?: UserRole[] }[];
}

export const menuItems: MenuItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Customers",
    href: "/dashboard/customers",
    icon: Users,
    roles: ["admin", "manager", "employee"],
    children: [
      { label: "All Customers", href: "/dashboard/customers" },
      { label: "KYC Documents", href: "/dashboard/kyc", roles: ["admin", "manager"] },
      { label: "Portal Credentials", href: "/dashboard/customers/credentials", roles: ["admin"] },
    ],
  },
  {
    label: "Proposals",
    href: "/dashboard/proposals",
    icon: GitBranch,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Policies",
    href: "/dashboard/policies",
    icon: FileText,
    roles: ["admin", "manager", "employee"],
    children: [
      { label: "All Policies", href: "/dashboard/policies" },
      { label: "Expiry View", href: "/dashboard/policies/expiry" },
      { label: "Weekly View", href: "/dashboard/policies/weekly" },
      { label: "Endorsements", href: "/dashboard/endorsements" },
    ],
  },
  {
    label: "Claims",
    href: "/dashboard/claims",
    icon: ShieldAlert,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Renewals",
    href: "/dashboard/renewals",
    icon: CalendarClock,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Premiums",
    href: "/dashboard/premiums",
    icon: DollarSign,
    roles: ["admin", "manager"],
  },
  {
    label: "Invoices",
    href: "/dashboard/invoices",
    icon: Receipt,
    roles: ["admin", "manager"],
    children: [
      { label: "All Invoices", href: "/dashboard/invoices" },
      { label: "Ledger", href: "/dashboard/invoices/ledger", roles: ["admin"] },
    ],
  },
  {
    label: "Attendance",
    href: "/dashboard/attendance",
    icon: Clock,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Sales Leads",
    href: "/dashboard/sales-leads",
    icon: Target,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Documents",
    href: "/dashboard/documents",
    icon: FolderOpen,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Communications",
    href: "/dashboard/communications",
    icon: MessageSquare,
    roles: ["admin", "manager"],
  },
  {
    label: "Notifications",
    href: "/dashboard/notifications",
    icon: Bell,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Campaigns",
    href: "/dashboard/campaigns",
    icon: Megaphone,
    roles: ["admin", "manager"],
  },
  {
    label: "Performance",
    href: "/dashboard/performance",
    icon: TrendingUp,
    roles: ["admin", "manager"],
  },
  {
    label: "Team",
    href: "/dashboard/team",
    icon: UsersRound,
    roles: ["admin", "manager"],
  },
  {
    label: "Reports",
    href: "/dashboard/reports",
    icon: BarChart3,
    roles: ["admin", "manager"],
    children: [
      { label: "Business Reports", href: "/dashboard/reports" },
      { label: "IRDA Reports", href: "/dashboard/irda" },
    ],
  },
  {
    label: "SOP",
    href: "/dashboard/sop",
    icon: BookOpen,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "Audit Logs",
    href: "/dashboard/audit-logs",
    icon: Shield,
    roles: ["admin", "manager"],
  },
  {
    label: "Archives",
    href: "/dashboard/archives",
    icon: Archive,
    roles: ["admin", "manager", "employee"],
  },
  {
    label: "User Management",
    href: "/dashboard/users",
    icon: UserCog,
    roles: ["admin"],
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    roles: ["admin"],
  },
];
