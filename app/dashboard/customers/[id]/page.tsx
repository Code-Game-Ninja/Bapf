"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Copy,
  Check,
  Calendar,
  FileText,
  User as UserIcon,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

import { useCustomer, invalidateCustomers } from "@/lib/hooks/use-customers";
import { usePoliciesByCustomer } from "@/lib/hooks/use-policies";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";

import { useAuth } from "@/lib/context/auth-context";
import { pageTransition } from "@/lib/helpers/animations";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
import { CustomerForm } from "@/components/customers/customer-form";

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, role } = useAuth();
  const customerId = params.id as string;
  const { data: customer, isLoading } = useCustomer(customerId);
  const { data: linkedPolicies, isLoading: policiesLoading } = usePoliciesByCustomer(customerId);

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  const canEdit = role === "admin" || role === "manager";
  const canDelete = role === "admin";

  const handleCopyUID = async () => {
    if (!customer) return;
    await navigator.clipboard.writeText(customer.uid);
    setCopied(true);
    toast.success("UID copied");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    if (!customer || !user) return;
    setDeleting(true);
    try {
      // 1. Deactivate portal account via API (disables Firebase Auth login)
      try {
        const { getIdToken } = await import("firebase/auth");
        const { auth } = await import("@/lib/firebase/client");
        const currentUser = auth.currentUser;
        if (currentUser) {
          const token = await getIdToken(currentUser);
          await fetch(`/api/customers/${customer.id}/deactivate`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
        }
      } catch {
        console.warn("Portal deactivation API failed");
      }

      // 2. Soft delete with cascade: deactivate customer + cancel related data
      const cascade = await customerService.deleteWithCascade(customer.id, user.id);
      const parts = [
        cascade.cancelledPolicies && `${cascade.cancelledPolicies} policy(ies)`,
        cascade.cancelledPremiums && `${cascade.cancelledPremiums} premium(s)`,
        cascade.rejectedCommissions && `${cascade.rejectedCommissions} commission(s)`,
        cascade.lostRenewals && `${cascade.lostRenewals} renewal(s)`,
        cascade.deletedDocuments && `${cascade.deletedDocuments} document(s)`,
      ].filter(Boolean);
      const cascadeMsg = parts.length ? ` — also affected ${parts.join(", ")}` : "";
      await auditLogService.logAction(
        user.id,
        user.name,
        "deactivate",
        "customer",
        `Deactivated customer: ${customer.name} (${customer.uid})${cascadeMsg}`
      );
      toast.success(`Customer deactivated${cascadeMsg}`);
      invalidateCustomers();
      router.push("/dashboard/customers");
    } catch {
      toast.error("Failed to deactivate");
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-20 gap-4">
        <UserIcon className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground">Customer not found.</p>
        <Button
          variant="outline"
          onClick={() => router.push("/dashboard/customers")}
        >
          Back to Customers
        </Button>
      </div>
    );
  }

  const createdDate = customer.createdAt?.toDate
    ? format(customer.createdAt.toDate(), "dd MMM yyyy, hh:mm a")
    : "—";

  return (
    <motion.div {...pageTransition} className="max-w-4xl mx-auto space-y-6">
      {/* Back + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Button
          variant="ghost"
          onClick={() => router.push("/dashboard/customers")}
          className="gap-2 self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Customers
        </Button>
        <div className="flex gap-2">
          {canEdit && (
            <Button
              variant="outline"
              onClick={() => setFormOpen(true)}
              className="gap-2"
            >
              <Pencil className="w-4 h-4" /> Edit
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="gap-2 text-red-400 hover:text-red-400 border-red-400/30"
            >
              <Trash2 className="w-4 h-4" /> Deactivate
            </Button>
          )}
        </div>
      </div>

      {/* Profile card */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-2xl font-cabin font-bold text-primary">
              {customer.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-cabin font-bold text-foreground uppercase tracking-wider truncate">
              {customer.name}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <button onClick={handleCopyUID} className="flex items-center gap-1">
                <Badge
                  variant="secondary"
                  className="text-primary bg-primary/10 font-mono"
                >
                  {customer.uid}
                </Badge>
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-green-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                )}
              </button>
            </div>
          </div>
        </div>

        <Separator className="my-5" />

        {/* Details grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DetailRow icon={Phone} label="Phone" value={customer.phone} />
          <DetailRow icon={Mail} label="Email" value={customer.email} />
          {customer.address && (
            <DetailRow
              icon={MapPin}
              label="Address"
              value={[
                customer.address,
                customer.city,
                customer.state,
                customer.pincode,
              ]
                .filter(Boolean)
                .join(", ")}
              className="sm:col-span-2"
            />
          )}
          <DetailRow icon={Calendar} label="Created" value={createdDate} />
        </div>
      </div>

      {/* Linked Policies */}
      <div className="bg-card border border-border rounded-xl p-6">
        <h3 className="font-cabin font-bold uppercase tracking-wider text-sm text-foreground mb-4 flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          Linked Policies
          {linkedPolicies && linkedPolicies.length > 0 && (
            <Badge variant="secondary" className="text-xs">{linkedPolicies.length}</Badge>
          )}
        </h3>
        {policiesLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full bg-secondary" />
            <Skeleton className="h-12 w-full bg-secondary" />
          </div>
        ) : linkedPolicies && linkedPolicies.length > 0 ? (
          <div className="space-y-2">
            {linkedPolicies.map((p) => {
              const statusColor: Record<string, string> = {
                active: "bg-green-500/10 text-green-400",
                expired: "bg-red-500/10 text-red-400",
                cancelled: "bg-gray-500/10 text-gray-400",
                archived: "bg-amber-500/10 text-amber-400",
              };
              return (
                <button
                  key={p.id}
                  onClick={() => router.push(`/dashboard/policies/${p.id}`)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors text-left"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {p.policy_number || "—"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {p.policy_type ? p.policy_type.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase()) : "—"} · {p.insurer_name || "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge className={`text-xs capitalize ${statusColor[p.status] || ""}`}>
                      {p.status}
                    </Badge>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm text-center py-8">
            No policies linked to this customer yet.
          </p>
        )}
      </div>

      {/* Edit dialog */}
      <CustomerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        editData={customer}
        onSuccess={() => {
          setFormOpen(false);
        }}
      />

      {/* Delete confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-cabin uppercase tracking-wider">
              Deactivate Customer
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate <strong>{customer.name}</strong> (
              {customer.uid})? This will also cancel their active policies,
              pending premiums, pending commissions, and due renewals. Their
              portal login will be disabled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}

// ---- Helper ----
function DetailRow({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-3 ${className || ""}`}>
      <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-cabin">
          {label}
        </p>
        <p className="text-sm text-foreground mt-0.5">{value}</p>
      </div>
    </div>
  );
}
