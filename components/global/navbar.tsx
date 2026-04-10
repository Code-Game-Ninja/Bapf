"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu,
  Search,
  Moon,
  Sun,
  LogOut,
  User,
  Timer,
  ChevronDown,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/lib/context/auth-context";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/global/notification-bell";

interface NavbarProps {
  onMenuClick: () => void;
  onSearchOpen: () => void;
}

export function Navbar({ onMenuClick, onSearchOpen }: NavbarProps) {
  const router = useRouter();
  const { user, role, logout, sessionCountdown } = useAuth();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isMac = typeof navigator !== "undefined" &&
    // @ts-expect-error — userAgentData is not yet in all TS libs
    (navigator.userAgentData?.platform === "macOS" ||
      /Mac|iPod|iPhone|iPad/.test(navigator.userAgent));

  const initials = user?.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "??";

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-[#e5d7c6] bg-white/75 backdrop-blur-xl flex items-center px-4 gap-3 md:px-5 lg:px-6">
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden rounded-xl text-[#5f7274] hover:bg-[#f3ece2] hover:text-[#2f3e40]"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
      >
        <Menu className="w-5 h-5" />
      </Button>

      {/* Search button */}
      <Button
        variant="ghost"
        className="hidden sm:flex items-center gap-2 text-[#6f7f80] hover:text-[#2f3e40] h-10 px-3 bg-[#f5efe6] rounded-xl flex-1 max-w-xs justify-start border border-[#e5d7c6]"
        onClick={onSearchOpen}
      >
        <Search className="w-4 h-4" />
        <span className="text-xs uppercase tracking-wider">Search...</span>
        <kbd className="ml-auto hidden md:inline-flex pointer-events-none h-5 items-center gap-1 rounded border border-[#dbcab7] bg-white px-1.5 font-mono text-[10px] text-[#7f8e8f]">
          {isMac ? "⌘K" : "Ctrl+K"}
        </kbd>
      </Button>

      {/* Mobile search icon */}
      <Button
        variant="ghost"
        size="icon"
        className="sm:hidden rounded-xl text-[#5f7274] hover:bg-[#f3ece2] hover:text-[#2f3e40]"
        onClick={onSearchOpen}
        aria-label="Search"
      >
        <Search className="w-5 h-5" />
      </Button>

      <div className="flex-1" />

      {/* Session countdown */}
      <AnimatePresence>
        {sessionCountdown !== null && sessionCountdown <= 60 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className={cn(
              "hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-cabin font-bold",
              sessionCountdown <= 10
                ? "bg-rose-100 text-rose-700 animate-pulse"
                : "bg-amber-100 text-amber-700"
            )}
          >
            <Timer className="w-3.5 h-3.5" />
            {formatCountdown(sessionCountdown)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Theme toggle */}
      {mounted && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="rounded-xl text-[#5f7274] hover:bg-[#f3ece2] hover:text-[#2f3e40]"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        >
          {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
      )}

      {/* Notifications */}
      <NotificationBell />

      {/* User dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="flex items-center gap-2 h-10 px-2 rounded-xl hover:bg-[#f3ece2]">
            <Avatar className="w-7 h-7">
              <AvatarFallback className="bg-[#dce9e7] text-[#2f3e40] text-xs font-cabin font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden md:flex flex-col items-start">
              <span className="text-xs font-cabin font-semibold text-[#2f3e40] truncate max-w-25">
                {user?.name}
              </span>
              <span className="text-[10px] text-[#7b8b8b] uppercase">
                {role}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#8a9898] hidden md:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-xl border-[#e3d6c6] bg-white/95 backdrop-blur">
          <div className="px-3 py-2">
            <p className="text-sm font-cabin font-semibold truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push("/dashboard/profile")} className="cursor-pointer">
            <User className="w-4 h-4 mr-2" />
            Profile
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-400 focus:text-red-400">
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
