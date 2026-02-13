"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  FileText,
  CalendarClock,
  CalendarDays,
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
  ChevronDown,
  ChevronLeft,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/context/auth-context";
import { UserRole } from "@/lib/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

// ---- Menu Config ----

interface MenuItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles: UserRole[];
  children?: { label: string; href: string }[];
}

const menuItems: MenuItem[] = [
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
  {
    label: "Commissions",
    href: "/dashboard/commissions",
    icon: Wallet,
    roles: ["admin", "manager"],
  },
  {
    label: "Attendance",
    href: "/dashboard/attendance",
    icon: Clock,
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

// ---- Props ----

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

// ---- Component ----

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { role } = useAuth();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  const filteredItems = menuItems.filter((item) => role && item.roles.includes(role));

  const toggleSubmenu = (label: string) => {
    setExpandedMenus((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn("flex items-center h-16 px-4 border-b border-sidebar-border shrink-0", collapsed && "justify-center px-2")}>
        {collapsed ? (
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <span className="text-primary font-cabin font-bold text-sm">BP</span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
              <span className="text-primary font-cabin font-bold text-sm">BP</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-cabin font-bold text-sidebar-foreground uppercase tracking-wider truncate">
                BP & AF
              </p>
              <p className="text-[10px] text-sidebar-foreground/50 uppercase tracking-wider truncate">
                Insurance Broker
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Menu */}
      <ScrollArea className="flex-1 py-2">
        <nav aria-label="Main navigation" className="px-2 space-y-1">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const hasChildren = item.children && item.children.length > 0;
            const isExpanded = expandedMenus.includes(item.label);

            return (
              <div key={item.label}>
                {hasChildren ? (
                  <button
                    onClick={() => toggleSubmenu(item.label)}
                    className={cn(
                      "flex items-center w-full gap-3 px-3 py-2.5 rounded-lg text-sm font-quicksand transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                      collapsed && "justify-center px-2"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 text-left uppercase text-xs tracking-wider">{item.label}</span>
                        <ChevronDown
                          className={cn("w-3.5 h-3.5 transition-transform", isExpanded && "rotate-180")}
                        />
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    href={item.href}
                    onClick={onMobileClose}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-quicksand transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                      collapsed && "justify-center px-2"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && (
                      <span className="uppercase text-xs tracking-wider">{item.label}</span>
                    )}
                  </Link>
                )}

                {/* Submenu */}
                {hasChildren && !collapsed && (
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="ml-7 mt-1 space-y-0.5 border-l border-sidebar-border pl-3">
                          {item.children!.map((child) => (
                            <Link
                              key={child.href}
                              href={child.href}
                              onClick={onMobileClose}
                              className={cn(
                                "block px-3 py-2 rounded-md text-xs uppercase tracking-wider font-quicksand transition-colors",
                                pathname === child.href
                                  ? "text-sidebar-primary bg-sidebar-accent/50"
                                  : "text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/30"
                              )}
                            >
                              {child.label}
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Collapse toggle (desktop only) */}
      <div className="hidden lg:block border-t border-sidebar-border p-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleCollapse}
          className="w-full text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
        >
          <ChevronLeft className={cn("w-4 h-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed && <span className="ml-2 text-xs uppercase tracking-wider">Collapse</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col fixed left-0 top-0 bottom-0 z-30 bg-sidebar border-r border-sidebar-border transition-all duration-300",
          collapsed ? "w-[60px]" : "w-[250px]"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={onMobileClose}
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 z-50 w-[280px] bg-sidebar border-r border-sidebar-border"
            >
              {/* Close button */}
              <div className="absolute top-4 right-4">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onMobileClose}
                  className="text-sidebar-foreground/50 hover:text-sidebar-foreground"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
