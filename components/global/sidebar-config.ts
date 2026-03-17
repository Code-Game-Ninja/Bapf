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
  Wallet,
  Target,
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
      { label: "Portal Credentials", href: "/dashboard/customers/credentials", roles: ["admin"] },
    ],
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
    ],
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
  // { label: "Commissions", href: "/dashboard/commissions", icon: Wallet, roles: ["admin", "manager"] }, -- temporarily disabled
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
    label: "Reports",
    href: "/dashboard/reports",
    icon: BarChart3,
    roles: ["admin", "manager"],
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
