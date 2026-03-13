"use client";

import { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Search,
  Plus,
  Filter,
  AlertCircle,
  Phone,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Send,
  RefreshCw,
  BarChart3,
  Loader2,
  Calendar,
  List,
  Trash2,
  Mail,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { ExportButton } from "@/components/global";
import { RenewalCalendar } from "@/components/renewals/renewal-calendar";
import {
  StatusUpdateDialog,
  RenewalQuickActions,
} from "@/components/renewals/renewal-actions";
import {
  useRenewals,
  useRenewalStats,
  useOverdueRenewals,
  invalidateRenewals,
} from "@/lib/hooks/use-renewals";
import { renewalService } from "@/lib/services/renewal.service";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";


import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { RENEWAL_STATUSES } from "@/lib/validations/renewal";
import { sendWhatsAppReminder } from "@/lib/helpers/whatsapp";
import { friendlyError } from "@/lib/helpers/friendly-error";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import type { Renewal, RenewalStatus } from "@/lib/types";

const PAGE_SIZE = 20;

function getStatusColor(status: RenewalStatus): string {
  return RENEWAL_STATUSES.find((s) => s.value === status)?.color || "#5D5D5D";
}

function getStatusIcon(status: RenewalStatus) {
  switch (status) {
    case "due":
      return <AlertCircle className="h-3.5 w-3.5" />;
    case "contacted":
      return <Phone className="h-3.5 w-3.5" />;
    case "renewed":
      return <CheckCircle2 className="h-3.5 w-3.5" />;
    case "lost":
      return <XCircle className="h-3.5 w-3.5" />;
  }
}

function daysUntil(date: Date): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export default function RenewalsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { settings } = useAppSettings();
  const isAdminOrManager = user?.role === "admin" || user?.role === "manager";

  // View mode
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  // Dialogs
  const [selectedRenewal, setSelectedRenewal] = useState<Renewal | null>(null);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Renewal | null>(null);
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

  // Data
  const { data: allRenewals, isLoading } = useRenewals();
  const { data: stats } = useRenewalStats();
  const { data: overdueRenewals } = useOverdueRenewals();

  // Filtered + paginated
  const filtered = useMemo(() => {
    if (!allRenewals) return [];
    let result = [...allRenewals];

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((r) => r.status === statusFilter);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.policy_number?.toLowerCase().includes(q) ||
          r.customer_name?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [allRenewals, statusFilter, searchQuery]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  // Auto-generate renewals from expiring policies
  const handleAutoGenerate = useCallback(async () => {
    if (!user || !isAdminOrManager) return;
    setIsGenerating(true);
    try {
      const now = new Date();
      const reminderDaysOut = new Date(now);
      reminderDaysOut.setDate(reminderDaysOut.getDate() + settings.renewal_reminder_days);

      const { created, skipped } = await renewalService.bulkCreateFromExpiring(
        now,
        reminderDaysOut,
        user.uid
      );
      toast.success(`Created ${created} renewal(s), skipped ${skipped} existing`);
      invalidateRenewals();
    } catch (err: any) {
      toast.error(friendlyError(err, "Failed to generate renewals"));
    } finally {
      setIsGenerating(false);
    }
  }, [user]);

  // WhatsApp shortcut
  const handleWhatsApp = useCallback(
    async (renewal: Renewal) => {
      try {
        // Need customer phone — fetch it
        const customer = await customerService.getById(renewal.customer_id);
        if (!customer?.phone) {
          toast.error("Customer phone number not found");
          return;
        }

        const dueDate = renewal.due_date ? new Date(renewal.due_date) : undefined;
        sendWhatsAppReminder({
          customerName: renewal.customer_name || "Customer",
          customerPhone: customer.phone,
          policyNumber: renewal.policy_number || "N/A",
          dueDate: dueDate
            ? dueDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "N/A",
        });

        // Mark as contacted if currently "due" (only admin/manager can update)
        if (renewal.status === "due" && user && isAdminOrManager) {
          await renewalService.markContacted(
            renewal.id,
            user.uid,
            "WhatsApp reminder sent"
          );
          invalidateRenewals();
          toast.success("Reminder sent & marked as contacted");
          auditLogService.logAction(
            user.uid, user.name || "", "update", "renewals",
            `Sent WhatsApp reminder & marked renewal ${renewal.id} as contacted`
          ).catch(() => {});
        }
      } catch (err: any) {
        toast.error("Failed to send reminder");
      }
    },
    [user]
  );

  // Calendar clicks
  function handleCalendarDayClick(date: string, renewals: Renewal[]) {
    // Switch to list view filtered for that day's renewals
    // For simplicity, just show first renewal's dialog
    if (renewals.length === 1) {
      setSelectedRenewal(renewals[0]);
      setShowStatusDialog(true);
    }
  }

  // Send email reminder for a renewal
  const handleEmailReminder = useCallback(
    async (renewal: Renewal) => {
      if (!user) return;
      setSendingReminderId(renewal.id);
      try {
        const { supabase } = await import("@/lib/supabase/client");
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) {
          toast.error("Not authenticated");
          return;
        }

        const res = await fetch("/api/email/send-reminder", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            policy_id: renewal.policy_id,
            renewal_id: renewal.id,
            type: "payment_due",
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Failed to send reminder");
          return;
        }

        toast.success(`Payment reminder sent to ${data.sentTo}`);

        // Auto-mark as contacted if currently "due"
        if (renewal.status === "due" && isAdminOrManager) {
          await renewalService.markContacted(
            renewal.id,
            user.uid,
            "Email payment reminder sent"
          );
          invalidateRenewals();
          auditLogService.logAction(
            user.uid, user.name || "", "update", "renewals",
            `Sent email reminder & marked renewal ${renewal.id} as contacted`
          ).catch(() => {});
        }
      } catch (err: any) {
        toast.error("Failed to send reminder email");
      } finally {
        setSendingReminderId(null);
      }
    },
    [user]
  );

  function handleCalendarRenewalClick(renewal: Renewal) {
    setSelectedRenewal(renewal);
    setShowStatusDialog(true);
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-foreground">
              Renewals
            </h1>
            <p className="text-sm text-muted-foreground">
              Track policy renewals, send reminders, and manage follow-ups
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ExportButton
              data={filtered.map((r) => ({
                policy_number: r.policy_number || "",
                customer_name: r.customer_name || "",
                due_date: r.due_date ? new Date(r.due_date).toLocaleDateString("en-IN") : "",
                status: r.status,
                notes: r.notes || "",
              }))}
              filename="renewals"
              columns={{
                policy_number: "Policy #",
                customer_name: "Customer",
                due_date: "Due Date",
                status: "Status",
                notes: "Notes",
              }}
            />
            {isAdminOrManager && (
              <Button
                onClick={handleAutoGenerate}
                disabled={isGenerating}
                className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Auto-Generate (30 days)
              </Button>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid grid-cols-2 gap-3 sm:grid-cols-5"
        >
          {[
            {
              label: "Due",
              value: stats?.totalDue || 0,
              color: "#EEAE9D",
              icon: AlertCircle,
            },
            {
              label: "Contacted",
              value: stats?.contacted || 0,
              color: "#60a5fa",
              icon: Phone,
            },
            {
              label: "Renewed",
              value: stats?.renewed || 0,
              color: "#4ade80",
              icon: CheckCircle2,
            },
            {
              label: "Lost",
              value: stats?.lost || 0,
              color: "#f87171",
              icon: XCircle,
            },
            {
              label: "Overdue",
              value: stats?.overdue || 0,
              color: "#ef4444",
              icon: AlertCircle,
            },
          ].map((stat) => (
            <motion.div key={stat.label} variants={staggerItem}>
              <Card className="border-muted-foreground/20 bg-card-elevated">
                <CardContent className="flex items-center gap-3 p-3">
                  <div
                    className="rounded-lg p-2"
                    style={{ backgroundColor: `${stat.color}15` }}
                  >
                    <stat.icon
                      className="h-4 w-4"
                      style={{ color: stat.color }}
                    />
                  </div>
                  <div>
                    <p className="text-xl font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* View Toggle + Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {/* View mode toggle */}
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as "list" | "calendar")}
            >
              <TabsList className="h-9">
                <TabsTrigger value="list" className="gap-1 px-3 text-xs">
                  <List className="h-3.5 w-3.5" /> List
                </TabsTrigger>
                <TabsTrigger value="calendar" className="gap-1 px-3 text-xs">
                  <Calendar className="h-3.5 w-3.5" /> Calendar
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Status filter */}
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[140px]">
                <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="All status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {RENEWAL_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by policy # or customer..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="pl-10"
            />
          </div>
        </div>

        {/* Calendar View */}
        {viewMode === "calendar" && (
          <RenewalCalendar
            onDayClick={handleCalendarDayClick}
            onRenewalClick={handleCalendarRenewalClick}
          />
        )}

        {/* List View */}
        {viewMode === "list" && (
          <>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <Card className="border-muted-foreground/20 bg-card-elevated">
                <CardContent className="flex flex-col items-center gap-3 py-12">
                  <CalendarClock className="h-12 w-12 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">
                    {searchQuery || statusFilter !== "all"
                      ? "No renewals match your filters"
                      : "No renewals yet. Click \"Auto-Generate\" to create from expiring policies."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block">
                  <Card className="border-muted-foreground/20 bg-card-elevated">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-muted-foreground/20">
                          <TableHead className="text-muted-foreground">Policy #</TableHead>
                          <TableHead className="text-muted-foreground">Customer</TableHead>
                          <TableHead className="text-muted-foreground">Due Date</TableHead>
                          <TableHead className="text-muted-foreground">Days Left</TableHead>
                          <TableHead className="text-muted-foreground">Status</TableHead>
                          <TableHead className="text-muted-foreground">Notes</TableHead>
                          <TableHead className="text-right text-muted-foreground">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginated.map((renewal) => {
                          const dueDate = renewal.due_date ? new Date(renewal.due_date) : undefined;
                          const days = dueDate ? daysUntil(dueDate) : null;
                          const isOverdue = days !== null && days < 0;

                          return (
                            <TableRow
                              key={renewal.id}
                              className="cursor-pointer border-muted-foreground/10 transition-colors hover:bg-card"
                              onClick={() => {
                                setSelectedRenewal(renewal);
                                setShowStatusDialog(true);
                              }}
                            >
                              <TableCell className="font-mono text-sm text-foreground">
                                {renewal.policy_number || "—"}
                              </TableCell>
                              <TableCell className="text-sm text-foreground">
                                {renewal.customer_name || "—"}
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">
                                {dueDate?.toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }) || "—"}
                              </TableCell>
                              <TableCell>
                                {days !== null && (
                                  <Badge
                                    variant={isOverdue ? "destructive" : "outline"}
                                    className="text-xs"
                                  >
                                    {isOverdue
                                      ? `${Math.abs(days)}d overdue`
                                      : days === 0
                                        ? "Today"
                                        : `${days}d left`}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  className="gap-1 text-xs"
                                  style={{
                                    backgroundColor: `${getStatusColor(renewal.status)}20`,
                                    color: getStatusColor(renewal.status),
                                  }}
                                >
                                  {getStatusIcon(renewal.status)}
                                  {renewal.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                                {renewal.notes || "—"}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-amber-500 hover:text-amber-400 hover:bg-amber-500/10"
                                    title="Send Email Reminder"
                                    disabled={sendingReminderId === renewal.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEmailReminder(renewal);
                                    }}
                                  >
                                    {sendingReminderId === renewal.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Mail className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                  {isAdminOrManager && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-green-500 hover:text-green-400"
                                      title="Send WhatsApp Reminder"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleWhatsApp(renewal);
                                      }}
                                    >
                                      <Send className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  <RenewalQuickActions renewal={renewal} />
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    title="Update Status"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedRenewal(renewal);
                                      setShowStatusDialog(true);
                                    }}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  {user?.role === "admin" && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                      title="Delete Renewal"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteTarget(renewal);
                                      }}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Card>
                </div>

                {/* Mobile Cards */}
                <div className="space-y-2 md:hidden">
                  {paginated.map((renewal) => {
                    const dueDate = renewal.due_date ? new Date(renewal.due_date) : undefined;
                    const days = dueDate ? daysUntil(dueDate) : null;
                    const isOverdue = days !== null && days < 0;

                    return (
                      <Card
                        key={renewal.id}
                        className="border-muted-foreground/20 bg-card-elevated"
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <p className="font-mono text-sm font-medium text-foreground">
                                {renewal.policy_number || "—"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {renewal.customer_name}
                              </p>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground">
                                  Due:{" "}
                                  {dueDate?.toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                  })}
                                </span>
                                {days !== null && (
                                  <Badge
                                    variant={isOverdue ? "destructive" : "outline"}
                                    className="text-[0.65rem]"
                                  >
                                    {isOverdue
                                      ? `${Math.abs(days)}d overdue`
                                      : days === 0
                                        ? "Today"
                                        : `${days}d`}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <Badge
                              className="gap-1 text-xs"
                              style={{
                                backgroundColor: `${getStatusColor(renewal.status)}20`,
                                color: getStatusColor(renewal.status),
                              }}
                            >
                              {getStatusIcon(renewal.status)}
                              {renewal.status}
                            </Badge>
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-muted-foreground/10 pt-2">
                            <RenewalQuickActions renewal={renewal} />
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-amber-500 hover:text-amber-400 hover:bg-amber-500/10"
                                title="Send Email Reminder"
                                disabled={sendingReminderId === renewal.id}
                                onClick={() => handleEmailReminder(renewal)}
                              >
                                {sendingReminderId === renewal.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Mail className="h-3.5 w-3.5" />
                                )}
                              </Button>
                              {isAdminOrManager && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-green-500"
                                  onClick={() => handleWhatsApp(renewal)}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => {
                                  setSelectedRenewal(renewal);
                                  setShowStatusDialog(true);
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              {user?.role === "admin" && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                  title="Delete Renewal"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteTarget(renewal);
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      Showing {(page - 1) * PAGE_SIZE + 1}—
                      {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
                      {filtered.length}
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={page === 1}
                        onClick={() => setPage((p) => p - 1)}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="px-2 text-xs text-muted-foreground">
                        {page} / {totalPages}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </motion.div>

      {/* Status Update Dialog */}
      <StatusUpdateDialog
        open={showStatusDialog}
        onOpenChange={setShowStatusDialog}
        renewal={selectedRenewal}
        onSuccess={() => setSelectedRenewal(null)}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card-elevated border-border-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete Renewal</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to delete this renewal{deleteTarget?.policy_number ? ` for ${deleteTarget.policy_number}` : ""}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border-strong text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={async () => {
                if (!deleteTarget || !user) return;
                try {
                  await renewalService.delete(deleteTarget.id);
                  toast.success("Renewal deleted");
                  invalidateRenewals();
                  auditLogService.logAction(
                    user.uid, user.name || "", "delete", "renewals",
                    `Deleted renewal ${deleteTarget.id} (${deleteTarget.policy_number})`
                  ).catch(() => {});
                } catch {
                  toast.error("Failed to delete renewal");
                }
                setDeleteTarget(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
