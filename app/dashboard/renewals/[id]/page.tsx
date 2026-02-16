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
  User,
  Calendar,
  Clock,
  MessageSquare,
  Loader2,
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
import { renewalService } from "@/lib/firebase/services/renewal.service";
import { customerService } from "@/lib/firebase/services/customer.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { RENEWAL_STATUSES } from "@/lib/validations/renewal";
import { sendWhatsAppReminder } from "@/lib/utils/whatsapp";
import { fadeIn } from "@/lib/utils/animations";
import { friendlyError } from "@/lib/utils/friendly-error";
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
    } catch (err: any) {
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
        dueDate: renewal.due_date?.toDate().toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }) || "N/A",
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

  const dueDate = renewal.due_date?.toDate();
  const now = new Date();
  const daysLeft = dueDate
    ? Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const isOverdue = daysLeft !== null && daysLeft < 0;

  return (
    <motion.div {...fadeIn} className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard/renewals")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-6 w-6 text-primary" />
            <h1 className="font-heading text-xl font-bold text-foreground">
              Renewal — {renewal.policy_number || "N/A"}
            </h1>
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
            {isOverdue &&
              renewal.status !== "renewed" &&
              renewal.status !== "lost" && (
                <Badge variant="destructive" className="text-xs">
                  {Math.abs(daysLeft!)}d overdue
                </Badge>
              )}
          </div>
          <p className="text-sm text-muted-foreground">
            {renewal.customer_name || "Unknown Customer"}
          </p>
        </div>
        {canUpdate && (
          <Button
            onClick={handleWhatsApp}
            className="gap-2 bg-green-600 text-white hover:bg-green-700"
          >
            <Send className="h-4 w-4" /> WhatsApp Reminder
          </Button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Renewal Details */}
        <Card className="border-muted-foreground/20 bg-card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-primary" />
              Renewal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-muted-foreground">Policy Number</Label>
                <p className="font-mono text-sm font-medium text-foreground">
                  {renewal.policy_number || "—"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Customer</Label>
                <p className="text-sm text-foreground">
                  {renewal.customer_name || "—"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Due Date</Label>
                <p className="text-sm text-foreground">
                  {dueDate?.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  }) || "—"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Days Remaining</Label>
                <p
                  className={`text-sm font-medium ${
                    isOverdue ? "text-red-400" : daysLeft !== null && daysLeft <= 7 ? "text-primary" : "text-foreground"
                  }`}
                >
                  {daysLeft !== null
                    ? isOverdue
                      ? `${Math.abs(daysLeft)} days overdue`
                      : daysLeft === 0
                        ? "Due today"
                        : `${daysLeft} days left`
                    : "—"}
                </p>
              </div>
              {renewal.renewed_date && (
                <div>
                  <Label className="text-xs text-muted-foreground">Renewed On</Label>
                  <p className="text-sm text-green-400">
                    {renewal.renewed_date.toDate().toLocaleDateString("en-IN", {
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
                  {renewal.createdAt?.toDate().toLocaleDateString("en-IN", {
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
                  {renewal.updatedAt?.toDate().toLocaleDateString("en-IN", {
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
            <Card className="border-muted-foreground/20 bg-card-elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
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
                    <SelectTrigger>
                      <SelectValue placeholder="Select new status..." />
                    </SelectTrigger>
                    <SelectContent>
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
                    className="resize-none"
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
            <Card className="border-muted-foreground/20 bg-card-elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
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
                      {new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 0,
                      }).format(policy.premium_amount)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Insurer</Label>
                    <p className="text-sm text-foreground">
                      {policy.insurer_name || "—"}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Start</Label>
                    <p className="text-sm text-muted-foreground">
                      {policy.start_date?.toDate().toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">End</Label>
                    <p className="text-sm text-muted-foreground">
                      {policy.end_date?.toDate().toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs"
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
