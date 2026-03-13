"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowLeft,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Loader2,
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

import {
  PremiumStatusBadge,
} from "@/components/premiums/premium-actions";
import { usePremium, invalidatePremiums } from "@/lib/hooks/use-premiums";
import { premiumService } from "@/lib/services/premium.service";
import { policyService } from "@/lib/services/policy.service";
import { auditLogService } from "@/lib/services/audit-log.service";


import { useAuth } from "@/lib/context/auth-context";
import { friendlyError } from "@/lib/helpers/friendly-error";
import { PREMIUM_STATUSES } from "@/lib/validations/premium";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import type { Policy, PremiumStatus } from "@/lib/types";
import { Shield } from "lucide-react";

export default function PremiumDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user, role } = useAuth();

  // All hooks must be before any conditional return (Rules of Hooks)
  const { data: premium, isLoading } = usePremium(id);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [status, setStatus] = useState<PremiumStatus>("pending");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Load linked policy
  useEffect(() => {
    if (premium?.policy_id) {
      policyService.getById(premium.policy_id).then(setPolicy).catch(() => {});
      setStatus(premium.status);
      setNotes(premium.notes || "");
    }
  }, [premium]);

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
    if (!premium) return;
    setSaving(true);
    try {
      await premiumService.updateStatus(premium.id, status, notes || undefined);
      toast.success(`Premium updated to ${status}`);
      invalidatePremiums();
      if (user) {
        auditLogService.logAction(
          user.uid, user.name || "", "update", "premiums",
          `Updated premium ${premium.id} status to ${status}`
        ).catch(() => {});
      }
    } catch (err) {
      console.error("Premium update failed:", err);
      toast.error(friendlyError(err, "Failed to update premium"));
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

  if (!premium) {
    return (
      <div className="text-center py-20">
        <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">Premium record not found</p>
        <Button
          variant="outline"
          className="mt-4 border-secondary text-foreground"
          onClick={() => router.push("/dashboard/premiums")}
        >
          Back to Premiums
        </Button>
      </div>
    );
  }

  const isTerminal = premium.status === "collected";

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
          onClick={() => router.push("/dashboard/premiums")}
          className="text-muted-foreground hover:text-foreground mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Premiums
        </Button>

        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-foreground">
            {premium.period}
          </h1>
          <PremiumStatusBadge status={premium.status} />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Premium Details */}
        <motion.div variants={staggerItem} className="lg:col-span-2 space-y-6">
          <Card className="bg-card-elevated border-secondary">
            <CardHeader>
              <CardTitle className="text-foreground text-base">
                Premium Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Period</p>
                  <p className="text-foreground font-medium">
                    {premium.period}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="text-primary font-bold text-lg">
                    {formatCurrency(premium.amount ?? 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <PremiumStatusBadge status={premium.status} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Collected Date</p>
                  <p className="text-foreground">
                    {premium.collected_date
                      ? new Date(premium.collected_date).toLocaleDateString("en-IN")
                      : "—"}
                  </p>
                </div>
                {premium.notes && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p className="text-foreground text-sm">{premium.notes}</p>
                  </div>
                )}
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
                    <p className="text-xs text-muted-foreground">Annual Premium</p>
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
                    <p className="text-xs text-muted-foreground">Frequency</p>
                    <p className="text-foreground capitalize">
                      {policy.payment_frequency || "Annual"}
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
                    onValueChange={(v) => setStatus(v as PremiumStatus)}
                  >
                    <SelectTrigger className="bg-background border-secondary text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card-elevated border-secondary">
                      {PREMIUM_STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          <span style={{ color: s.color }}>{s.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">Notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add notes..."
                    className="bg-background border-secondary text-foreground min-h-[100px]"
                    maxLength={500}
                  />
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
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card-elevated border-secondary">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
                <p className="text-foreground font-medium">
                  Premium Collected
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {premium.collected_date
                    ? `On ${new Date(premium.collected_date).toLocaleDateString("en-IN")}`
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
