"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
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
import { premiumService } from "@/lib/firebase/services/premium.service";
import { policyService } from "@/lib/firebase/services/policy.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { PREMIUM_STATUSES } from "@/lib/validations/premium";
import { staggerContainer, staggerItem } from "@/lib/utils/animations";
import type { Policy, PremiumStatus } from "@/lib/types";

export default function PremiumDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();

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
    } catch {
      toast.error("Failed to update premium");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 bg-[#2a2a2a]" />
        <Skeleton className="h-64 w-full bg-[#2a2a2a]" />
      </div>
    );
  }

  if (!premium) {
    return (
      <div className="text-center py-20">
        <DollarSign className="h-12 w-12 mx-auto text-[#5D5D5D] mb-4" />
        <p className="text-[#5D5D5D]">Premium record not found</p>
        <Button
          variant="outline"
          className="mt-4 border-[#2a2a2a] text-[#F5F4F4]"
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
          className="text-[#5D5D5D] hover:text-[#F5F4F4] mb-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Premiums
        </Button>

        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-[#F5F4F4]">
            {premium.period}
          </h1>
          <PremiumStatusBadge status={premium.status} />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Premium Details */}
        <motion.div variants={staggerItem} className="lg:col-span-2 space-y-6">
          <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
            <CardHeader>
              <CardTitle className="text-[#F5F4F4] text-base">
                Premium Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#5D5D5D]">Period</p>
                  <p className="text-[#F5F4F4] font-medium">
                    {premium.period}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5D5D5D]">Amount</p>
                  <p className="text-[#EEAE9D] font-bold text-lg">
                    ₹{premium.amount?.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5D5D5D]">Status</p>
                  <PremiumStatusBadge status={premium.status} />
                </div>
                <div>
                  <p className="text-xs text-[#5D5D5D]">Collected Date</p>
                  <p className="text-[#F5F4F4]">
                    {premium.collected_date
                      ? premium.collected_date.toDate().toLocaleDateString("en-IN")
                      : "—"}
                  </p>
                </div>
                {premium.notes && (
                  <div className="col-span-2">
                    <p className="text-xs text-[#5D5D5D]">Notes</p>
                    <p className="text-[#F5F4F4] text-sm">{premium.notes}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Linked Policy */}
          {policy && (
            <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
              <CardHeader>
                <CardTitle className="text-[#F5F4F4] text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#EEAE9D]" />
                  Linked Policy
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Policy Number</p>
                    <p className="text-[#F5F4F4] font-mono text-sm">
                      {policy.policy_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Customer</p>
                    <p className="text-[#F5F4F4]">{policy.customer_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Type</p>
                    <p className="text-[#F5F4F4] capitalize">
                      {policy.policy_type}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Annual Premium</p>
                    <p className="text-[#F5F4F4]">
                      ₹{policy.premium_amount?.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Insurer</p>
                    <p className="text-[#F5F4F4]">
                      {policy.insurer_name || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5D5D]">Frequency</p>
                    <p className="text-[#F5F4F4] capitalize">
                      {policy.payment_frequency || "Annual"}
                    </p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 border-[#2a2a2a] text-[#EEAE9D]"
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
            <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
              <CardHeader>
                <CardTitle className="text-[#F5F4F4] text-base">
                  Update Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-[#F5F4F4]">Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as PremiumStatus)}
                  >
                    <SelectTrigger className="bg-[#161616] border-[#2a2a2a] text-[#F5F4F4]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-[#2a2a2a]">
                      {PREMIUM_STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          <span style={{ color: s.color }}>{s.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-[#F5F4F4]">Notes</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add notes..."
                    className="bg-[#161616] border-[#2a2a2a] text-[#F5F4F4] min-h-[100px]"
                    maxLength={500}
                  />
                </div>

                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full bg-[#EEAE9D] text-[#161616] hover:bg-[#e89d8a]"
                >
                  {saving && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-[#1a1a1a] border-[#2a2a2a]">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-400 mx-auto mb-3" />
                <p className="text-[#F5F4F4] font-medium">
                  Premium Collected
                </p>
                <p className="text-xs text-[#5D5D5D] mt-1">
                  {premium.collected_date
                    ? `On ${premium.collected_date.toDate().toLocaleDateString("en-IN")}`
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
