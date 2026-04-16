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
  Shield,
  Upload,
  CheckCircle,
  XCircle,
  Clock,
  ExternalLink,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

import { useCustomer, invalidateCustomers } from "@/lib/hooks/use-customers";
import { usePoliciesByCustomer } from "@/lib/hooks/use-policies";
import { useKYCDocuments } from "@/lib/hooks/use-kyc";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";
import { kycService } from "@/lib/services/kyc.service";
import { CustomerMetadataView } from "@/components/customers/CustomerMetadataView";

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
import { KYCUploadDialog } from "@/components/kyc/kyc-upload-dialog";
import { CustomerRegistry } from "@/components/customers/CustomerRegistry";

const KYC_LABEL: Record<string, string> = {
  aadhaar: "Aadhaar",
  pan: "PAN",
  gst: "GST",
  address_proof: "Address Proof",
  passport: "Passport",
  driving_license: "Driving License",
  voter_id: "Voter ID",
  bank_statement: "Bank Statement",
  company_registration: "Company Reg.",
  other: "Other",
};

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, role, session } = useAuth();
  const customerId = params.id as string;
  const { data: customer, isLoading } = useCustomer(customerId);
  const { data: linkedPolicies, isLoading: policiesLoading } = usePoliciesByCustomer(customerId);
  const { data: kycDocs, isLoading: kycLoading, mutate: mutateKYC } = useKYCDocuments(customerId);

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [kycUploadOpen, setKycUploadOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "policies" | "kyc">("info");
  const [sendingReminder, setSendingReminder] = useState(false);

  const canEdit = role === "admin" || role === "manager";
  const canDelete = role === "admin";
  const canVerify = role === "admin" || role === "manager";

  const handleSendReminder = async () => {
    if (!customer) return;
    setSendingReminder(true);
    try {
      const token = session?.access_token;
      const res = await fetch("/api/email/send-kyc-reminder", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ customer_id: customer.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send reminder");
      }
      toast.success("KYC Reminder sent successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to send KYC reminder");
    } finally {
      setSendingReminder(false);
    }
  };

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
      try {
        const token = session?.access_token;
        if (token) {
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

  const handleVerifyKYC = async (id: string) => {
    if (!user) return;
    try {
      await kycService.verify(id, user.id);
      toast.success("KYC document verified");
      mutateKYC();
    } catch {
      toast.error("Failed to verify");
    }
  };

  const handleRejectKYC = async (id: string) => {
    if (!user) return;
    try {
      await kycService.reject(id, user.id, "Does not meet requirements");
      toast.success("KYC document rejected");
      mutateKYC();
    } catch {
      toast.error("Failed to reject");
    }
  };

  const handleDeleteKYC = async (id: string) => {
    try {
      await kycService.delete(id);
      toast.success("KYC document removed");
      mutateKYC();
    } catch {
      toast.error("Failed to delete");
    }
  };

  const handleViewKYCDocument = async (filePath: string) => {
    try {
      const url = await kycService.getSignedUrl(filePath);
      window.open(url, "_blank");
    } catch {
      toast.error("Could not load document preview.");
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
        <Button variant="outline" onClick={() => router.push("/dashboard/customers")}>
          Back to Customers
        </Button>
      </div>
    );
  }

  const createdDate = customer.createdAt
    ? format(new Date(customer.createdAt), "dd MMM yyyy, hh:mm a")
    : "—";

  const pendingKYC = (kycDocs ?? []).filter((d) => d.status === "pending").length;
  const verifiedKYC = (kycDocs ?? []).filter((d) => d.status === "verified").length;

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
            <Button variant="outline" onClick={() => setFormOpen(true)} className="gap-2">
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
            <span className="text-2xl font-heading font-bold text-primary">
              {customer.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-heading font-bold text-foreground uppercase tracking-wider truncate">
              {customer.name}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <button onClick={handleCopyUID} className="flex items-center gap-1">
                <Badge variant="secondary" className="text-primary bg-primary/10 font-mono">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DetailRow icon={Phone} label="Phone" value={customer.phone} />
          <DetailRow icon={Mail} label="Email" value={customer.email} />
          {customer.address && (
            <DetailRow
              icon={MapPin}
              label="Address"
              value={[customer.address, customer.city, customer.state, customer.pincode]
                .filter(Boolean)
                .join(", ")}
              className="sm:col-span-2"
            />
          )}
          <DetailRow icon={Calendar} label="Created" value={createdDate} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(
          [
            { key: "info", label: "Overview" },
            { key: "policies", label: `Policies${linkedPolicies?.length ? ` (${linkedPolicies.length})` : ""}` },
            {
              key: "kyc",
              label: (
                <span className="flex items-center gap-1.5">
                  KYC Documents
                  {pendingKYC > 0 && (
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold">
                      {pendingKYC}
                    </span>
                  )}
                </span>
              ),
            },
          ] as { key: "info" | "policies" | "kyc"; label: React.ReactNode }[]
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === "info" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
              <p className="text-xs text-muted-foreground font-heading uppercase tracking-wider">Policies</p>
              <p className="text-2xl font-bold text-foreground">{linkedPolicies?.length ?? "—"}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
              <p className="text-xs text-muted-foreground font-heading uppercase tracking-wider">KYC Docs</p>
              <p className="text-2xl font-bold text-foreground">{kycDocs?.length ?? "—"}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
              <p className="text-xs text-muted-foreground font-heading uppercase tracking-wider">KYC Verified</p>
              <p className="text-2xl font-bold text-green-400">{verifiedKYC}</p>
            </div>
          </div>

          <CustomerMetadataView customer={customer} />
          <CustomerRegistry />
        </div>
      )}

      {/* Tab: Policies */}
      {activeTab === "policies" && (
        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="font-heading font-bold uppercase tracking-wider text-sm text-foreground mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Linked Policies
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
                        {p.policy_type
                          ? p.policy_type.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())
                          : "—"}{" "}
                        · {p.insurer_name || "—"}
                      </p>
                    </div>
                    <Badge className={`text-xs capitalize ${statusColor[p.status] || ""}`}>
                      {p.status}
                    </Badge>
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
      )}

      {/* Tab: KYC Documents */}
      {activeTab === "kyc" && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <h3 className="font-heading font-bold uppercase tracking-wider text-sm text-foreground">
                KYC Documents
              </h3>
              {pendingKYC > 0 && (
                <Badge className="bg-amber-500/10 text-amber-400 text-xs">
                  {pendingKYC} pending
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {(role === "admin" || role === "manager" || role === "employee") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSendReminder}
                  disabled={sendingReminder}
                  className="gap-2 h-8 px-3 text-xs"
                >
                  {sendingReminder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Send Reminder
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => setKycUploadOpen(true)}
                className="gap-2 h-8 px-3 text-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Document
              </Button>
            </div>
          </div>

          {kycLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : !kycDocs || kycDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
                <Shield className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-sm">No KYC documents uploaded yet.</p>
              <Button size="sm" variant="outline" onClick={() => setKycUploadOpen(true)} className="gap-2">
                <Upload className="w-3.5 h-3.5" />
                Upload First Document
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {kycDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 transition-colors"
                >
                  {/* Icon */}
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-primary" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {KYC_LABEL[doc.document_type] || doc.document_type}
                      {doc.document_number && (
                        <span className="ml-2 text-xs font-mono text-muted-foreground">
                          #{doc.document_number}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {doc.file_name} · Uploaded {format(new Date((doc as any).created_at || doc.createdAt), "dd MMM yyyy")}
                    </p>
                  </div>

                  {/* Status badge */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        doc.status === "verified"
                          ? "bg-green-500/10 text-green-400 border-green-500/20"
                          : doc.status === "rejected"
                          ? "bg-red-500/10 text-red-400 border-red-500/20"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      }`}
                    >
                      {doc.status === "verified" && <CheckCircle className="w-3 h-3 mr-1" />}
                      {doc.status === "rejected" && <XCircle className="w-3 h-3 mr-1" />}
                      {doc.status === "pending" && <Clock className="w-3 h-3 mr-1" />}
                      {doc.status}
                    </Badge>

                    {/* View file */}
                    {doc.file_path && (
                      <button
                        onClick={() => handleViewKYCDocument(doc.file_path)}
                        className="text-muted-foreground hover:text-primary transition-colors"
                        title="View file"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Verify / Reject actions */}
                    {canVerify && doc.status === "pending" && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleVerifyKYC(doc.id)}
                          className="h-7 px-2 text-green-400 hover:text-green-300 hover:bg-green-500/10"
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-1" />
                          <span className="text-xs">Verify</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRejectKYC(doc.id)}
                          className="h-7 px-2 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          <span className="text-xs">Reject</span>
                        </Button>
                      </>
                    )}

                    {/* Delete (admin only) */}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteKYC(doc.id)}
                        className="h-7 px-2 text-muted-foreground hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* KYC Upload Dialog */}
      <KYCUploadDialog
        open={kycUploadOpen}
        onOpenChange={setKycUploadOpen}
        customerId={customerId}
        customerName={customer.name}
        onSuccess={() => mutateKYC()}
      />

      {/* Edit dialog */}
      <CustomerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        editData={customer}
        onSuccess={() => setFormOpen(false)}
      />

      {/* Delete confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading uppercase tracking-wider">
              Deactivate Customer
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate <strong>{customer.name}</strong> ({customer.uid})?
              This will also cancel their active policies, pending premiums, pending commissions, and
              due renewals. Their portal login will be disabled.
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
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-heading">{label}</p>
        <p className="text-sm text-foreground mt-0.5">{value}</p>
      </div>
    </div>
  );
}
