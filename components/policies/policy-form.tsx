"use client";

import { useState, useCallback, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  FileUp,
  FileText,
  PenLine,
  Loader2,
  Upload,
  Sparkles,
  X,
  Search,
  User,
  Calendar,
  IndianRupee,
  Shield,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { VerificationPopup } from "@/components/policies/verification-popup";
import {
  policySchema,
  POLICY_TYPES,
  PAYMENT_FREQUENCIES,
  SUPPORTED_INSURERS,
  type PolicyFormData,
} from "@/lib/validations/policy";
import { policyService } from "@/lib/firebase/services/policy.service";
import { customerService } from "@/lib/firebase/services/customer.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { extractPolicyDataFromFile, isSupportedFileType, type ExtractedPolicyData } from "@/lib/utils/pdf-extractor";
import { uploadPolicyDocument } from "@/lib/utils/storage";
import { useAuth } from "@/lib/context/auth-context";
import { invalidatePolicies } from "@/lib/hooks/use-policies";
import { friendlyError } from "@/lib/utils/friendly-error";
import { doc, setDoc, getDoc, increment } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { Policy, Customer, UserRole } from "@/lib/types";

// ---- Props ----

interface PolicyFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editPolicy?: Policy | null;
  onSuccess?: () => void;
}

// ---- Component ----

export function PolicyForm({
  open,
  onOpenChange,
  editPolicy,
  onSuccess,
}: PolicyFormProps) {
  const { user } = useAuth();
  const isEmployee = user?.role === "employee";
  const isEdit = !!editPolicy;

  // State
  const [mode, setMode] = useState<"manual" | "upload">(isEmployee ? "upload" : "manual");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedPolicyData | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [fuzzyMatches, setFuzzyMatches] = useState<Customer[]>([]);

  // Form
  const form = useForm<PolicyFormData>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      policy_number: "",
      policy_type: undefined,
      customer_id: "",
      customer_name: "",
      start_date: "",
      end_date: "",
      premium_amount: 0,
      sum_insured: 0,
      insurer_name: "",
      payment_frequency: undefined,
      assigned_to: user?.uid || "",
      assigned_to_name: user?.name || "",
      remark: "",
      branch_id: user?.branch_id || "",
    },
  });

  // Pre-fill for edit mode
  useEffect(() => {
    if (editPolicy && open) {
      form.reset({
        policy_number: editPolicy.policy_number || "",
        policy_type: editPolicy.policy_type,
        customer_id: editPolicy.customer_id,
        customer_name: editPolicy.customer_name,
        start_date: editPolicy.start_date
          ? new Date(editPolicy.start_date.seconds * 1000).toISOString().split("T")[0]
          : "",
        end_date: editPolicy.end_date
          ? new Date(editPolicy.end_date.seconds * 1000).toISOString().split("T")[0]
          : "",
        premium_amount: editPolicy.premium_amount,
        sum_insured: editPolicy.sum_insured || 0,
        insurer_name: editPolicy.insurer_name || "",
        payment_frequency: editPolicy.payment_frequency,
        assigned_to: editPolicy.assigned_to,
        assigned_to_name: editPolicy.assigned_to_name || "",
        remark: editPolicy.remark || "",
        branch_id: editPolicy.branch_id || "",
      });
    }
  }, [editPolicy, open, form]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      form.reset();
      setUploadedFile(null);
      setExtractedData(null);
      setSelectedCustomer(null);
      setCustomerResults([]);
      setFuzzyMatches([]);
      setUploadProgress(0);
    }
  }, [open, form]);

  // ---- Document Extraction (Google Vision) ----
  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!isSupportedFileType(file.type)) {
        toast.error("Unsupported file type. Use PDF, JPG, PNG, WEBP, BMP, or TIFF.");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("File too large. Maximum 10MB");
        return;
      }

      setUploadedFile(file);
      setIsExtracting(true);

      try {
        const data = await extractPolicyDataFromFile(file);
        setExtractedData(data);

        // Auto-fill form
        if (data.policyNumber) {
          form.setValue("policy_number", data.policyNumber);
        }
        if (data.policyType) {
          const typeMatch = POLICY_TYPES.find(
            (t) => t.value === data.policyType
          );
          if (typeMatch) {
            form.setValue("policy_type", typeMatch.value as PolicyFormData["policy_type"]);
          }
        }
        if (data.premium) {
          form.setValue("premium_amount", data.premium);
        }
        if (data.startDate) {
          form.setValue("start_date", data.startDate);
        }
        if (data.endDate) {
          form.setValue("end_date", data.endDate);
        }
        if (data.insurerName) {
          form.setValue("insurer_name", data.insurerName);
        }
        if (data.sumInsured) {
          form.setValue("sum_insured", data.sumInsured);
        }
        if (data.customerName) {
          form.setValue("customer_name", data.customerName);
        }

        // Fuzzy-match customer
        if (data.customerName || data.customerPhone || data.customerEmail) {
          try {
            const matches = await customerService.findMatchingCustomers(
              data.customerName || "",
              data.customerPhone || "",
              data.customerEmail || ""
            );
            if (matches.length > 0) {
              setFuzzyMatches(matches);
              // Auto-select first match if high confidence
              if (matches.length === 1) {
                selectCustomer(matches[0]);
              }
            }
          } catch {
            // Fuzzy match failed, not critical
          }
        }

        toast.success(
          `Document extracted with ${Math.round(data.confidence * 100)}% confidence`
        );
      } catch (err) {
        console.error("Document extraction error:", err);
        toast.error("Failed to extract data from document. Please fill manually.");
      } finally {
        setIsExtracting(false);
      }
    },
    [form]
  );

  // ---- Customer Search ----
  const searchCustomers = useCallback(
    async (query: string) => {
      setCustomerSearchQuery(query);
      if (query.length < 2) {
        setCustomerResults([]);
        return;
      }
      setIsSearching(true);
      try {
        const results = await customerService.searchByNameOrPhone(query);
        setCustomerResults(results.slice(0, 8));
      } catch {
        setCustomerResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  function selectCustomer(customer: Customer) {
    setSelectedCustomer(customer);
    form.setValue("customer_id", customer.id!);
    form.setValue("customer_name", customer.name);
    setCustomerResults([]);
    setFuzzyMatches([]);
    setCustomerSearchQuery("");
  }

  // ---- Submit ----
  async function onSubmit(data: PolicyFormData) {
    // For employees, show verification popup first
    if (isEmployee && !isEdit) {
      setShowVerification(true);
      return;
    }
    await savePolicy(data);
  }

  async function handleVerifiedSave() {
    const data = form.getValues();
    setShowVerification(false);
    await savePolicy(data);
  }

  async function savePolicy(data: PolicyFormData) {
    if (!user) return;
    setIsSubmitting(true);

    try {
      let pdfUrl: string | undefined;

      // Upload document if new
      if (uploadedFile && !isEdit) {
        setIsUploading(true);
        const tempId = `temp_${Date.now()}`;
        const result = await uploadPolicyDocument(uploadedFile, tempId, (p) => {
          setUploadProgress(p);
        });
        pdfUrl = result.url;
        setIsUploading(false);
      }

      if (isEdit && editPolicy?.id) {
        // Update existing policy
        await policyService.update(editPolicy.id, {
          policy_type: data.policy_type,
          customer_id: data.customer_id,
          customer_name: data.customer_name,
          premium_amount: data.premium_amount,
          sum_insured: data.sum_insured || undefined,
          insurer_name: data.insurer_name || undefined,
          payment_frequency: data.payment_frequency || undefined,
          remark: data.remark || undefined,
        });
        toast.success("Policy updated successfully");

        // Audit log: policy update
        auditLogService.logAction(
          user.uid, user.name || "", "update", "policies",
          `Updated policy ${editPolicy.id} (${data.policy_type}) for ${data.customer_name}`
        ).catch(() => {});
      } else {
        // Create new policy
        await policyService.createPolicy({
          policy_number: data.policy_number || undefined,
          policy_type: data.policy_type,
          customer_id: data.customer_id,
          customer_name: data.customer_name,
          start_date: new Date(data.start_date),
          end_date: new Date(data.end_date),
          premium_amount: data.premium_amount,
          sum_insured: data.sum_insured || undefined,
          insurer_name: data.insurer_name || undefined,
          payment_frequency: data.payment_frequency || undefined,
          status: "active",
          assigned_to: data.assigned_to || user.uid,
          assigned_to_name: data.assigned_to_name || user.name || "",
          pdf_url: pdfUrl,
          lockedForEmployee: false,
          verification_confirmed: isEmployee,
          remark: data.remark || undefined,
          branch_id: data.branch_id || user.branch_id || "",
          created_by: user.uid,
        } as any);
        toast.success("Policy created successfully");

        // Audit log: policy create
        auditLogService.logAction(
          user.uid, user.name || "", "create", "policies",
          `Created policy (${data.policy_type}) for ${data.customer_name}`,
          undefined, !!pdfUrl
        ).catch(() => {});

        // Track employee daily policy count in Firestore (replaces localStorage)
        if (isEmployee) {
          // Use local date for daily stats to avoid timezone issues
          const today = new Date();
          const offset = today.getTimezoneOffset();
          const localDate = new Date(today.getTime() - offset * 60 * 1000);
          const todayStr = localDate.toISOString().split("T")[0];
          const statRef = doc(db, "employee_daily_stats", `${user.uid}_${todayStr}`);
          setDoc(statRef, {
            user_id: user.uid,
            date: todayStr,
            policy_count: increment(1),
          }, { merge: true }).catch(() => {});
        }
      }

      invalidatePolicies();
      onSuccess?.();
      onOpenChange(false);
    } catch (err: any) {
      console.error("Policy save error:", err);
      toast.error(friendlyError(err, "Failed to save policy"));
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  }

  // ---- Drop Zone ----
  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {isEdit ? "Edit Policy" : "Add New Policy"}
            </DialogTitle>
            <DialogDescription>
              {isEmployee
                ? "Upload a policy document (PDF or image) to auto-fill details, then verify and save."
                : "Create a new policy manually or extract from a document."}
            </DialogDescription>
          </DialogHeader>

          {/* Mode Tabs â€” Admin/Manager only */}
          {!isEmployee && !isEdit && (
            <Tabs value={mode} onValueChange={(v) => setMode(v as "manual" | "upload")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual" className="flex items-center gap-2">
                  <PenLine className="h-4 w-4" /> Manual Entry
                </TabsTrigger>
                <TabsTrigger value="upload" className="flex items-center gap-2">
                  <FileUp className="h-4 w-4" /> Upload Document
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}

          {/* PDF Upload Zone */}
          <AnimatePresence>
            {(mode === "upload" || isEmployee) && !isEdit && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                {!uploadedFile ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-muted-foreground/40 p-8 transition-colors hover:border-primary/60"
                    onClick={() =>
                      document.getElementById("doc-upload-input")?.click()
                    }
                  >
                    <Upload className="h-10 w-10 text-muted-foreground" />
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">
                        Drop file here or click to browse
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Max 10MB â€¢ PDF or image â€¢ Indian insurer formats
                      </p>
                    </div>
                    <input
                      id="doc-upload-input"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.bmp,.tiff,.tif,.gif"
                      className="hidden"
                      aria-label="Upload policy document"
                      onChange={handleFileInput}
                    />
                  </div>
                ) : (
                  <div className="rounded-lg border border-muted-foreground/30 bg-card p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {uploadedFile.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {(uploadedFile.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isExtracting && (
                          <Badge variant="outline" className="gap-1">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Extracting...
                          </Badge>
                        )}
                        {extractedData && (
                          <Badge className="gap-1 bg-primary/20 text-primary">
                            <Sparkles className="h-3 w-3" />
                            {Math.round(extractedData.confidence * 100)}%
                          </Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            setUploadedFile(null);
                            setExtractedData(null);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Fuzzy Customer Matches */}
          <AnimatePresence>
            {fuzzyMatches.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="rounded-lg border border-primary/30 bg-primary/5 p-3"
              >
                <p className="mb-2 text-xs font-medium text-primary">
                  Matching customers found:
                </p>
                <div className="space-y-1">
                  {fuzzyMatches.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-primary/10"
                      onClick={() => selectCustomer(c)}
                    >
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">{c.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {c.uid}
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Upload Progress */}
          <AnimatePresence>
            {isUploading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-1"
              >
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Uploading PDF...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-1.5" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Customer Search */}
              {!isEdit && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5 text-sm">
                    <User className="h-3.5 w-3.5" /> Customer
                  </Label>
                  {selectedCustomer ? (
                    <div className="flex items-center justify-between rounded-md border border-muted-foreground/30 bg-card px-3 py-2">
                      <div>
                        <span className="text-sm font-medium">
                          {selectedCustomer.name}
                        </span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {selectedCustomer.uid}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedCustomer(null);
                          form.setValue("customer_id", "");
                          form.setValue("customer_name", "");
                        }}
                      >
                        Change
                      </Button>
                    </div>
                  ) : (
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search customer by name or phone..."
                        value={customerSearchQuery}
                        onChange={(e) => searchCustomers(e.target.value)}
                        className="pl-9"
                      />
                      {isSearching && (
                        <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                      {/* Search Results Dropdown */}
                      <AnimatePresence>
                        {customerResults.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            className="absolute z-10 mt-1 w-full rounded-md border border-muted-foreground/30 bg-card py-1 shadow-lg"
                          >
                            {customerResults.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted-foreground/10"
                                onClick={() => selectCustomer(c)}
                              >
                                <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="font-medium">{c.name}</span>
                                <span className="ml-auto text-xs text-muted-foreground">
                                  {c.uid} â€¢ {c.phone}
                                </span>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                  {form.formState.errors.customer_id && (
                    <p className="text-xs text-red-400">
                      {form.formState.errors.customer_id.message}
                    </p>
                  )}
                </div>
              )}

              <Separator />

              {/* Policy Details Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Policy Number (readonly if auto-generated) */}
                <FormField
                  control={form.control}
                  name="policy_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Policy Number</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Auto-generated if blank"
                          disabled={isEdit}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Policy Type */}
                <FormField
                  control={form.control}
                  name="policy_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Policy Type *</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {POLICY_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Start Date */}
                <FormField
                  control={form.control}
                  name="start_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" /> Start Date *
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* End Date */}
                <FormField
                  control={form.control}
                  name="end_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" /> End Date *
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Premium Amount */}
                <FormField
                  control={form.control}
                  name="premium_amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        <IndianRupee className="h-3.5 w-3.5" /> Premium *
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseFloat(e.target.value) || 0)
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Sum Insured */}
                <FormField
                  control={form.control}
                  name="sum_insured"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sum Insured</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          value={field.value || ""}
                          onChange={(e) =>
                            field.onChange(parseFloat(e.target.value) || 0)
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Insurer */}
                <FormField
                  control={form.control}
                  name="insurer_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Insurer</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value || ""}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select insurer" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {SUPPORTED_INSURERS.map((ins) => (
                            <SelectItem key={ins} value={ins}>
                              {ins}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Payment Frequency */}
                <FormField
                  control={form.control}
                  name="payment_frequency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payment Frequency</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value || ""}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {PAYMENT_FREQUENCIES.map((f) => (
                            <SelectItem key={f.value} value={f.value}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Remark */}
              <FormField
                control={form.control}
                name="remark"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Remark</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Optional notes about this policy..."
                        rows={2}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Submit */}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || isExtracting}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isEdit ? "Updating..." : "Saving..."}
                    </span>
                  ) : isEdit ? (
                    "Update Policy"
                  ) : isEmployee ? (
                    "Verify & Save"
                  ) : (
                    "Create Policy"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Verification Popup for Employees */}
      <VerificationPopup
        open={showVerification}
        onOpenChange={setShowVerification}
        policyData={form.getValues()}
        onConfirm={handleVerifiedSave}
        isSubmitting={isSubmitting}
      />
    </>
  );
}
