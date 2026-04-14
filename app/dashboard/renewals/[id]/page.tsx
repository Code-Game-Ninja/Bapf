"use client";

import { use, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  ArrowLeft,
  Phone,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Send,
  FileText,
  Clock,
  MessageSquare,
  Loader2,
  Sparkles,
  Hash,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useRenewal, invalidateRenewals } from "@/lib/hooks/use-renewals";
import { usePolicy } from "@/lib/hooks/use-policies";
import { renewalService } from "@/lib/services/renewal.service";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";


import { useAuth } from "@/lib/context/auth-context";
import { RENEWAL_STATUSES } from "@/lib/validations/renewal";
import { sendWhatsAppReminder } from "@/lib/helpers/whatsapp";
import { pageTransition, staggerContainer, staggerItem, hoverLift } from "@/lib/helpers/animations";
import { friendlyError } from "@/lib/helpers/friendly-error";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { RenewalStatus } from "@/lib/types";

function getStatusColor(status: RenewalStatus): string {
  return RENEWAL_STATUSES.find((s) => s.value === status)?.color || "#5D5D5D";
}

function getStatusIcon(status: RenewalStatus) {
  switch (status) {
    case "due":
      return <AlertCircle className="h-4 w-4" />;
    case "contacted":
      return <Phone className="h-4 w-4" />;
    case "renewed":
      return <CheckCircle2 className="h-4 w-4" />;
    case "lost":
      return <XCircle className="h-4 w-4" />;
  }
}

export default function RenewalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();

  const { data: renewal, isLoading: renewalLoading } = useRenewal(id);
  const { data: policy } = usePolicy(renewal?.policy_id || null);

  const canUpdate = user?.role === "admin" || user?.role === "manager";

  const [isUpdating, setIsUpdating] = useState(false);
  const [newStatus, setNewStatus] = useState<RenewalStatus | "">("")
  const [notes, setNotes] = useState("");

  // Handle status update
  const handleStatusUpdate = useCallback(async () => {
    if (!renewal || !user || !newStatus || !canUpdate) return;
    setIsUpdating(true);
    try {
      await renewalService.updateStatus(
        renewal.id,
        newStatus as RenewalStatus,
        user.uid,
        notes || undefined
      );
      toast.success(`Status updated to "${newStatus}"`);
      invalidateRenewals();
      auditLogService.logAction(
        user.uid, user.name || "", "update", "renewals",
        `Updated renewal ${renewal.id} status to ${newStatus}`
      ).catch(() => {});
      setNewStatus("");
      setNotes("");
    } catch (err: unknown) {
      toast.error(friendlyError(err, "Failed to update"));
    } finally {
      setIsUpdating(false);
    }
  }, [renewal, user, newStatus, notes, canUpdate]);

  // WhatsApp
  const handleWhatsApp = useCallback(async () => {
    if (!renewal) return;
    try {
      const customer = await customerService.getById(renewal.customer_id);
      if (!customer?.phone) {
        toast.error("Customer phone not found");
        return;
      }
      sendWhatsAppReminder({
        customerName: renewal.customer_name || "Customer",
        customerPhone: customer.phone,
        policyNumber: renewal.policy_number || "N/A",
        dueDate: renewal.due_date
          ? new Date(renewal.due_date).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : "N/A",
        premiumAmount: policy?.premium_amount,
        insurerName: policy?.insurer_name,
      });

      // Auto-mark contacted (only admin/manager can write)
      if (renewal.status === "due" && user && canUpdate) {
        await renewalService.markContacted(
          renewal.id,
          user.uid,
          "WhatsApp reminder sent"
        );
        invalidateRenewals();
        auditLogService.logAction(
          user.uid, user.name || "", "update", "renewals",
          `Sent WhatsApp reminder & marked renewal ${renewal.id} as contacted`
        ).catch(() => {});
      }
    } catch {
      toast.error("Failed to send reminder");
    }
  }, [renewal, policy, user, canUpdate]);

  if (renewalLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  if (!renewal) {
    return (
      <div className="flex flex-col items-center gap-4 py-20">
        <CalendarClock className="h-12 w-12 text-muted-foreground/40" />
        <p className="text-muted-foreground">Renewal not found</p>
        <Button variant="ghost" onClick={() => router.push("/dashboard/renewals")}>
          Back to Renewals
        </Button>
      </div>
    );
  }

  const dueDate = renewal.due_date ? new Date(renewal.due_date) : undefined;
  const now = new Date();
  const daysLeft = dueDate
    ? Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const isOverdue = daysLeft !== null && daysLeft < 0;
  const dueLabel = dueDate
    ? dueDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "-";
  const daysLabel =
    daysLeft !== null
      ? isOverdue
        ? `${Math.abs(daysLeft)} days overdue`
        : daysLeft === 0
          ? "Due today"
          : `${daysLeft} days left`
      : "-";

  return (
    <motion.div className="mx-auto max-w-7xl space-y-6" {...pageTransition}>
      <section className="relative overflow-hidden rounded-3xl border border-border-strong/70 bg-card/95 p-5 shadow-[0_18px_42px_rgba(47,62,64,0.08)] sm:p-6">
        <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-14 bottom-0 h-32 w-32 rounded-full bg-sky-500/10 blur-2xl" />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 min-w-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/dashboard/renewals")}
              className="border-border/80 bg-background/80 text-muted-foreground hover:bg-muted/60"
            >
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Renewals
            </Button>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Renewal lifecycle
            </div>
            <h1 className="text-2xl font-bold text-foreground font-heading uppercase tracking-[0.16em] sm:text-3xl truncate">
              Renewal Detail
            </h1>
            <p className="text-sm text-muted-foreground">{renewal.customer_name || "Unknown Customer"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              className="gap-1"
              style={{
                backgroundColor: `${getStatusColor(renewal.status)}20`,
                color: getStatusColor(renewal.status),
              }}
            >
              {getStatusIcon(renewal.status)}
              {renewal.status}
            </Badge>
            {isOverdue && renewal.status !== "renewed" && renewal.status !== "lost" && (
              <Badge variant="destructive" className="text-xs">
                {Math.abs(daysLeft ?? 0)}d overdue
              </Badge>
            )}
            {canUpdate && (
              <Button
                onClick={handleWhatsApp}
                className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Send className="h-4 w-4" /> WhatsApp Reminder
              </Button>
            )}
          </div>
        </div>
      </section>

      <motion.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {[
          {
            icon: Hash,
            label: "Record ID",
            value: renewal.id.slice(0, 8),
            panel: "border-blue-500/30 bg-blue-500/10",
            text: "text-blue-700 dark:text-blue-300",
          },
          {
            icon: CalendarClock,
            label: "Policy",
            value: renewal.policy_number || "-",
            panel: "border-indigo-500/30 bg-indigo-500/10",
            text: "text-indigo-700 dark:text-indigo-300",
          },
          {
            icon: Clock,
            label: "Due Date",
            value: dueLabel,
            panel: "border-amber-500/30 bg-amber-500/10",
            text: "text-amber-700 dark:text-amber-300",
          },
          {
            icon: AlertCircle,
            label: "Timeline",
            value: daysLabel,
            panel: isOverdue
              ? "border-rose-500/30 bg-rose-500/10"
              : "border-emerald-500/30 bg-emerald-500/10",
            text: isOverdue
              ? "text-rose-700 dark:text-rose-300"
              : "text-emerald-700 dark:text-emerald-300",
          },
        ].map((item) => (
          <motion.div key={item.label} variants={staggerItem} {...hoverLift}>
            <Card className={item.panel}>
              <CardContent className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      {item.label}
                    </p>
                    <p className={`mt-1 truncate text-sm font-semibold tracking-tight sm:text-base ${item.text}`}>
                      {item.value}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-card px-2 py-1 shadow-inner">
                    <item.icon className={`h-4 w-4 ${item.text}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Renewal Details */}
        <Card className="rounded-2xl border border-border-strong/70 bg-card/95 shadow-[0_10px_24px_rgba(47,62,64,0.06)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-heading">
              <CalendarClock className="h-4 w-4 text-primary" />
              Renewal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Policy Number</Label>
                <p className="font-mono text-sm font-medium text-foreground">
                  {renewal.policy_number || "-"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Customer</Label>
                <p className="text-sm text-foreground">
                  {renewal.customer_name || "-"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Due Date</Label>
                <p className="text-sm text-foreground">{dueLabel}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Days Remaining</Label>
                <p
                  className={`text-sm font-medium ${
                    isOverdue ? "text-red-400" : daysLeft !== null && daysLeft <= 7 ? "text-primary" : "text-foreground"
                  }`}
                >
                  {daysLabel}
                </p>
              </div>
              {renewal.renewed_date && (
                <div>
                  <Label className="text-xs text-muted-foreground">Renewed On</Label>
                  <p className="text-sm text-green-400">
                    {new Date(renewal.renewed_date).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              )}
            </div>

            {renewal.notes && (
              <>
                <Separator className="bg-muted-foreground/20" />
                <div>
                  <Label className="text-xs text-muted-foreground">Notes</Label>
                  <p className="mt-1 text-sm text-foreground">{renewal.notes}</p>
                </div>
              </>
            )}

            {/* Timeline */}
            <Separator className="bg-muted-foreground/20" />
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Activity</Label>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Created:{" "}
                  {renewal.createdAt && new Date(renewal.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Last Updated:{" "}
                  {renewal.updatedAt && new Date(renewal.updatedAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Update Status + Linked Policy */}
        <div className="space-y-6">
          {/* Status Update Form */}
          {canUpdate && renewal.status !== "renewed" && renewal.status !== "lost" && (
            <Card className="rounded-2xl border border-border-strong/70 bg-card/95 shadow-[0_10px_24px_rgba(47,62,64,0.06)]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-heading">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  Update Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>New Status</Label>
                  <Select
                    value={newStatus}
                    onValueChange={(v) => setNewStatus(v as RenewalStatus)}
                  >
                    <SelectTrigger className="border-border/80 bg-background/80">
                      <SelectValue placeholder="Select new status..." />
                    </SelectTrigger>
                    <SelectContent className="border-border bg-popover">
                      {RENEWAL_STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: s.color }}
                            />
                            {s.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add context about this update..."
                    rows={3}
                    maxLength={500}
                    className="resize-none border-border/80 bg-background/80"
                  />
                </div>
                <Button
                  onClick={handleStatusUpdate}
                  disabled={!newStatus || isUpdating}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Update Status
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Linked Policy */}
          {policy && (
            <Card className="rounded-2xl border border-border-strong/70 bg-card/95 shadow-[0_10px_24px_rgba(47,62,64,0.06)]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-heading">
                  <FileText className="h-4 w-4 text-primary" />
                  Linked Policy
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Policy #</Label>
                    <p className="font-mono text-sm text-foreground">
                      {policy.policy_number}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Type</Label>
                    <Badge variant="outline" className="text-xs capitalize">
                      {policy.policy_type}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Premium</Label>
                    <p className="text-sm text-foreground">
                      {formatCurrency(policy.premium_amount)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Insurer</Label>
                    <p className="text-sm text-foreground">
                      {policy.insurer_name || "-"}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(policy.start_date)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(policy.end_date)}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs border-border/80 bg-background/80"
                  onClick={() => router.push(`/dashboard/policies/${policy.id}`)}
                >
                  View Full Policy
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </motion.div>
  );
}
