"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { menuItems } from "./sidebar-config";
import { SidebarMenuItem } from "./sidebar-menu-item";

// ---- Props ----

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

// ---- Component ----

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onMobileClose }: SidebarProps) {
  const { role } = useAuth();
  const { settings } = useAppSettings();
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  // Derive short name and subtitle from company_name setting
  const companyName = settings?.company_name || "BP & AF Insurance Broker Pvt. Ltd.";
  const nameParts = companyName.split(" ");
  const shortName = nameParts.length >= 2
    ? nameParts.slice(0, 2).map((w: string) => w.charAt(0).toUpperCase()).join("")
    : companyName.substring(0, 2).toUpperCase();
  const brandLine1 = nameParts.length > 2 ? nameParts.slice(0, Math.min(nameParts.length, 3)).join(" ") : companyName;
  const brandLine2 = nameParts.length > 3 ? nameParts.slice(3).join(" ") : "";

  const filteredItems = menuItems.filter((item) => role && item.roles.includes(role));

  // Auto-expand submenus whose children match the current path
  const pathname = usePathname();

  useEffect(() => {
    const toExpand: string[] = [];
    for (const item of filteredItems) {
      if (item.children?.some((child) => pathname === child.href || pathname.startsWith(child.href + "/"))) {
        toExpand.push(item.label);
      }
    }
    if (toExpand.length > 0) {
      setExpandedMenus((prev) => {
        const merged = new Set([...prev, ...toExpand]);
        return Array.from(merged);
      });
    }
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSubmenu = (label: string) => {
    setExpandedMenus((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn("flex items-center h-16 px-4 border-b border-sidebar-border shrink-0", collapsed && "justify-center px-2")}>
        {collapsed ? (
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <span className="text-primary font-cabin font-bold text-sm">{shortName}</span>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
              <span className="text-primary font-cabin font-bold text-sm">{shortName}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-cabin font-bold text-sidebar-foreground uppercase tracking-wider truncate">
                {brandLine1}
              </p>
              {brandLine2 && (
              <p className="text-[10px] text-sidebar-foreground/50 uppercase tracking-wider truncate">
                {brandLine2}
              </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Menu */}
      <ScrollArea className="flex-1 py-2">
        <nav aria-label="Main navigation" className="px-2 space-y-1">
          {filteredItems.map((item) => (
            <SidebarMenuItem
              key={item.label}
              item={item}
              collapsed={collapsed}
              isExpanded={expandedMenus.includes(item.label)}
              onToggleSubmenu={toggleSubmenu}
              onMobileClose={onMobileClose}
              role={role}
            />
          ))}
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
                  aria-label="Close navigation"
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
