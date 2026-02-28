"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowLeft,
  Wallet,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

import {
  CommissionStatusBadge,
} from "@/components/commissions/commission-actions";
import {
  useCommission,
  invalidateCommissions,
} from "@/lib/hooks/use-commissions";
import { commissionService } from "@/lib/services/commission.service";
import { policyService } from "@/lib/services/policy.service";
import { auditLogService } from "@/lib/services/audit-log.service";


import { useAuth } from "@/lib/context/auth-context";
import { COMMISSION_STATUSES } from "@/lib/validations/commission";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import type { Policy, CommissionStatus } from "@/lib/types";
import { Shield } from "lucide-react";

export default function CommissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, role } = useAuth();

  // Hooks must all be called before any conditional return (Rules of Hooks)
  const { data: commission, isLoading } = useCommission(id);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [status, setStatus] = useState<CommissionStatus>("pending");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (commission?.policy_id) {
      policyService.getById(commission.policy_id).then(setPolicy).catch(() => {});
      setStatus(commission.status);
    }
  }, [commission]);

  // Role guard — after all hooks
  if (role === "employee") {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin or Manager access required</p>
        <Button
          variant="outline"
          className="mt-4 border-secondary text-foreground"
          onClick={() => router.push("/dashboard")}
        >
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const handleSave = async () => {
    if (!commission) return;
    if (status === commission.status) return;

    setSaving(true);
    try {
      if (status === "approved") {
        await commissionService.approve(commission.id);
      } else if (status === "paid") {
        await commissionService.markPaid(commission.id);
      } else {
        toast.error("Cannot set status back to pending");
        setSaving(false);
        return;
      }
      toast.success(`Commission updated to ${status}`);
      invalidateCommissions();
      if (user) {
        auditLogService.logAction(
          user.uid, user.name || "", "update", "commissions",
          `Updated commission ${commission.id} status to ${status}`
        ).catch(() => {});
      }
    } catch {
      toast.error("Failed to update commission");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 bg-secondary" />
        <Skeleton className="h-64 w-full bg-secondary" />
      </div>
    );
  }

  if (!commission) {
    return (
      <div className="text-center py-20">
        <Wallet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">Commission not found</p>
        <Button
          variant="outline"
          className="mt-4 border-secondary text-foreground"
          onClick={() => router.push("/dashboard/commissions")}
        >
          Back to Commissions
        </Button>
      </div>
    );
  }

  const isTerminal = commission.status === "paid";

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={staggerContainer}
      className="space-y-6"
    >
      {/* Back + Header */}
      <motion.div variants={staggerItem}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/dashboard/commissions")}
          className="text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Commissions
        </Button>

        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-foreground">
            {commission.policy_number || "Commission"}
          </h1>
          <CommissionStatusBadge status={commission.status} />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Commission Details */}
        <motion.div variants={staggerItem} className="lg:col-span-2 space-y-6">
          <Card className="bg-card-elevated border-secondary">
            <CardHeader>
              <CardTitle className="text-foreground text-base">
                Commission Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Policy Number</p>
                  <p className="text-foreground font-mono text-sm">
                    {commission.policy_number || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="text-primary font-bold text-lg">
                    {formatCurrency(commission.amount ?? 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <CommissionStatusBadge status={commission.status} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Paid Date</p>
                  <p className="text-foreground">
                    {commission.paid_date
                      ? commission.paid_date.toDate().toLocaleDateString("en-IN")
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Agent</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-foreground">
                      {commission.user_name || "—"}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Created</p>
                  <p className="text-foreground">
                    {commission.createdAt
                      ?.toDate()
                      .toLocaleDateString("en-IN")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Linked Policy */}
          {policy && (
            <Card className="bg-card-elevated border-secondary">
              <CardHeader>
                <CardTitle className="text-foreground text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Linked Policy
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Policy Number</p>
                    <p className="text-foreground font-mono text-sm">
                      {policy.policy_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Customer</p>
                    <p className="text-foreground">{policy.customer_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Type</p>
                    <p className="text-foreground capitalize">
                      {policy.policy_type}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Premium</p>
                    <p className="text-foreground">
                      {formatCurrency(policy.premium_amount ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Insurer</p>
                    <p className="text-foreground">
                      {policy.insurer_name || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="text-foreground capitalize">
                      {policy.status}
                    </p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 border-secondary text-primary"
                  onClick={() =>
                    router.push(`/dashboard/policies/${policy.id}`)
                  }
                >
                  View Full Policy
                </Button>
              </CardContent>
            </Card>
          )}
        </motion.div>

        {/* Right: Status Update */}
        <motion.div variants={staggerItem}>
          {!isTerminal ? (
            <Card className="bg-card-elevated border-secondary">
              <CardHeader>
                <CardTitle className="text-foreground text-base">
                  Update Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-foreground">Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as CommissionStatus)}
                  >
                    <SelectTrigger className="bg-background border-secondary text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card-elevated border-secondary">
                      {COMMISSION_STATUSES.filter((s) =>
                        ["approved", "paid"].includes(s.value)
                      ).map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          <span style={{ color: s.color }}>{s.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {saving && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>

                {/* Quick actions */}
                <div className="border-t border-secondary pt-4 space-y-2">
                  <p className="text-xs text-muted-foreground">Quick Actions</p>
                  {commission.status === "pending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                      onClick={async () => {
                        try {
                          await commissionService.approve(commission.id);
                          toast.success("Commission approved");
                          invalidateCommissions();
                          if (user) { auditLogService.logAction(user.uid, user.name || "", "update", "commissions", `Approved commission ${commission.id}`).catch(() => {}); }
                        } catch {
                          toast.error("Failed to approve commission");
                        }
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      Approve
                    </Button>
                  )}
                  {(commission.status === "pending" ||
                    commission.status === "approved") && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-green-500/30 text-green-400 hover:bg-green-500/10"
                      onClick={async () => {
                        try {
                          await commissionService.markPaid(commission.id);
                          toast.success("Commission marked as paid");
                          invalidateCommissions();
                          if (user) { auditLogService.logAction(user.uid, user.name || "", "update", "commissions", `Marked commission ${commission.id} as paid`).catch(() => {}); }
                        } catch {
                          toast.error("Failed to mark commission as paid");
                        }
                      }}
                    >
                      <Wallet className="h-3.5 w-3.5 mr-1" />
                      Mark Paid
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card-elevated border-secondary">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
                <p className="text-foreground font-medium">Commission Paid</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {commission.paid_date
                    ? `On ${commission.paid_date.toDate().toLocaleDateString("en-IN")}`
                    : "Date not recorded"}
                </p>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}
