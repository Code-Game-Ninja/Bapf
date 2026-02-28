"use client";

import { useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  FileUp,
  Upload,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  User,
  UserPlus,
  FileText,
  Trash2,
  RotateCcw,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  extractPolicyDataFromFile,
  isSupportedFileType,
  type ExtractedPolicyData,
} from "@/lib/helpers/pdf-extractor";
import { uploadPolicyDocument } from "@/lib/helpers/storage";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { invalidatePolicies } from "@/lib/hooks/use-policies";
import { invalidateCustomers } from "@/lib/hooks/use-customers";
import { auth } from "@/lib/firebase/client";
import type { Customer } from "@/lib/types";

// ---- Types ----

interface BulkPdfImportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface PdfEntry {
  id: string;
  file: File;
  status: "pending" | "extracting" | "extracted" | "error" | "importing" | "imported" | "import-error";
  extractedData: ExtractedPolicyData | null;
  error: string | null;
  matchedCustomer: Customer | null;
  autoCreatedCustomer: Customer | null;
  customerAction: "matched" | "auto-create" | "skip" | null;
  policyId: string | null;
  policyNumber: string | null;
}

// ---- Constants ----

const MAX_FILES = 20;
const ACCEPTED_TYPES = ".pdf,.jpg,.jpeg,.png,.webp,.bmp,.tiff,.tif,.gif";

// ---- Component ----

export function BulkPdfImport({ open, onOpenChange, onSuccess }: BulkPdfImportProps) {
  const { user } = useAuth();

  // State
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Upload Files, 2: Review Extractions, 3: Import
  const [entries, setEntries] = useState<PdfEntry[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importResults, setImportResults] = useState<{
    success: number;
    failed: number;
    total: number;
  } | null>(null);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const abortRef = useRef(false);

  // ── Step 1: File Selection ─────────────────────────────────────

  const handleFilesSelected = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      const validFiles = fileArray.filter((f) => {
        if (!isSupportedFileType(f.type)) {
          toast.error(`Skipped "${f.name}" — unsupported file type`);
          return false;
        }
        return true;
      });

      if (entries.length + validFiles.length > MAX_FILES) {
        toast.error(`Maximum ${MAX_FILES} files at a time`);
        return;
      }

      const newEntries: PdfEntry[] = validFiles.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        status: "pending",
        extractedData: null,
        error: null,
        matchedCustomer: null,
        autoCreatedCustomer: null,
        customerAction: null,
        policyId: null,
        policyNumber: null,
      }));

      setEntries((prev) => [...prev, ...newEntries]);
    },
    [entries.length]
  );

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    handleFilesSelected(e.dataTransfer.files);
  }

  function removeEntry(id: string) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  // ── Step 1→2: Extract All ──────────────────────────────────────

  const extractAll = useCallback(async () => {
    if (entries.length === 0) return;

    setIsExtracting(true);
    setExtractionProgress(0);
    abortRef.current = false;

    const updated = [...entries];

    for (let i = 0; i < updated.length; i++) {
      if (abortRef.current) break;

      const entry = updated[i];
      if (entry.status !== "pending") {
        setExtractionProgress(Math.round(((i + 1) / updated.length) * 100));
        continue;
      }

      entry.status = "extracting";
      setEntries([...updated]);

      try {
        const data = await extractPolicyDataFromFile(entry.file);
        entry.extractedData = data;
        entry.status = "extracted";

        // Auto-match customer
        if (data.customerName || data.customerPhone || data.customerEmail) {
          try {
            const matches = await customerService.findMatchingCustomers(
              data.customerName || "",
              data.customerPhone || "",
              data.customerEmail || ""
            );
            if (matches.length > 0) {
              entry.matchedCustomer = matches[0];
              entry.customerAction = "matched";
            } else if (data.customerName) {
              entry.customerAction = "auto-create";
            }
          } catch {
            // Fuzzy match failed — not critical
            if (data.customerName) {
              entry.customerAction = "auto-create";
            }
          }
        }
      } catch (err: unknown) {
        entry.status = "error";
        entry.error = err instanceof Error ? err.message : "Extraction failed";
      }

      setEntries([...updated]);
      setExtractionProgress(Math.round(((i + 1) / updated.length) * 100));
    }

    setIsExtracting(false);

    const extractedCount = updated.filter((e) => e.status === "extracted").length;
    const errorCount = updated.filter((e) => e.status === "error").length;

    if (extractedCount > 0) {
      toast.success(`Extracted ${extractedCount} documents${errorCount > 0 ? `, ${errorCount} failed` : ""}`);
      setStep(2);
    } else if (errorCount > 0) {
      toast.error("All documents failed extraction. Check file formats and try again.");
    }
  }, [entries]);

  // ── Step 2→3: Import All ───────────────────────────────────────

  const importAll = useCallback(async () => {
    if (!user) return;

    const importable = entries.filter(
      (e) => e.status === "extracted" && e.extractedData
    );
    if (importable.length === 0) {
      toast.error("No valid entries to import");
      return;
    }

    setIsImporting(true);
    setImportProgress(0);
    setStep(3);
    abortRef.current = false;

    let success = 0;
    let failed = 0;
    const updated = [...entries];

    for (let i = 0; i < importable.length; i++) {
      if (abortRef.current) break;

      const entry = importable[i];
      const data = entry.extractedData!;
      entry.status = "importing";
      setEntries([...updated]);

      try {
        // ── Handle customer ──
        let customerId = "";
        let customerName = data.customerName || "Unknown Customer";

        if (entry.matchedCustomer && entry.customerAction === "matched") {
          // Use existing matched customer
          customerId = entry.matchedCustomer.id!;
          customerName = entry.matchedCustomer.name;
        } else if (entry.customerAction === "auto-create" && data.customerName) {
          // Auto-create customer
          const { customer, isNew } = await customerService.createCustomerFromExtraction(
            {
              customerName: data.customerName,
              customerPhone: data.customerPhone,
              customerEmail: data.customerEmail,
              customerAddress: data.customerAddress,
              customerCity: data.customerCity || null,
              customerState: data.customerState || null,
              customerPincode: data.customerPincode || null,
            },
            user.uid
          );
          customerId = customer.id!;
          customerName = customer.name;
          entry.autoCreatedCustomer = customer;

          if (isNew) {
            auditLogService.logAction(
              user.uid, user.name || "", "create", "customers",
              `Auto-created customer ${customer.uid} (${customer.name}) via bulk PDF import`
            ).catch(() => {});
          }
        } else if (entry.customerAction === "skip") {
          // Skip — create a placeholder customer
          const { customer } = await customerService.createCustomerFromExtraction(
            {
              customerName: data.customerName || "Unknown Customer",
              customerPhone: data.customerPhone,
              customerEmail: data.customerEmail,
              customerAddress: data.customerAddress,
              customerCity: data.customerCity || null,
              customerState: data.customerState || null,
              customerPincode: data.customerPincode || null,
            },
            user.uid
          );
          customerId = customer.id!;
          customerName = customer.name;
          entry.autoCreatedCustomer = customer;
        }

        // ── Upload PDF ──
        let pdfUrl: string | undefined;
        try {
          const tempId = `bulk_${Date.now()}_${i}`;
          const result = await uploadPolicyDocument(entry.file, tempId);
          pdfUrl = result.url;
        } catch {
          // Upload fail is not fatal for mock storage
        }

        // ── Create policy via API ──
        const idToken = await auth.currentUser?.getIdToken(true);
        const res = await fetch("/api/policies", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            policy_number: data.policyNumber || "",
            policy_type: data.policyType || "other",
            customer_id: customerId,
            customer_name: customerName,
            start_date: data.startDate || new Date().toISOString().split("T")[0],
            end_date: data.endDate || new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0],
            premium_amount: data.premium || 0,
            sum_insured: data.sumInsured || undefined,
            insurer_name: data.insurerName || undefined,
            payment_frequency: data.paymentFrequency || undefined,
            assigned_to: user.uid,
            assigned_to_name: user.name || "",
            pdf_url: pdfUrl,
            branch_id: user.branch_id || "",
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(errBody?.error || "Failed to create policy");
        }

        const created = await res.json();

        // Create a document record so the file appears in the Documents tab
        if (pdfUrl && entry.file) {
          try {
            const { documentService } = await import("@/lib/services");
            await documentService.create({
              file_path: `policies/${created.id}/${entry.file.name}`,
              file_url: pdfUrl,
              file_name: entry.file.name,
              file_size: entry.file.size,
              uploaded_by: user.uid,
              document_type: "policy",
              policy_id: created.id,
              customer_id: customerId,
            });
          } catch (docErr) {
            console.warn("[bulk-import] Failed to create document record:", docErr);
          }
        }

        entry.status = "imported";
        entry.policyId = created.id;
        entry.policyNumber = created.policy_number;
        success++;
      } catch (err: unknown) {
        entry.status = "import-error";
        entry.error = err instanceof Error ? err.message : "Import failed";
        failed++;
      }

      setEntries([...updated]);
      setImportProgress(Math.round(((i + 1) / importable.length) * 100));
    }

    setImportResults({ success, failed, total: importable.length });
    setIsImporting(false);

    invalidatePolicies();
    invalidateCustomers();
    const { invalidateDocuments } = await import("@/lib/hooks/use-documents");
    invalidateDocuments();

    if (success > 0) {
      auditLogService.logAction(
        user.uid, user.name || "", "bulk_import", "policies",
        `Bulk PDF import: ${success} policies created (${failed} failed) from ${importable.length} documents`
      ).catch(() => {});
      toast.success(`Imported ${success} policies from PDFs`);
    }
    if (failed > 0) {
      toast.error(`${failed} policies failed to import`);
    }
  }, [entries, user]);

  // ── Helpers ────────────────────────────────────────────────────

  function handleClose() {
    if (isExtracting || isImporting) {
      abortRef.current = true;
    }
    setStep(1);
    setEntries([]);
    setExtractionProgress(0);
    setImportProgress(0);
    setImportResults(null);
    setExpandedRow(null);
    onOpenChange(false);
    if (importResults && importResults.success > 0) {
      onSuccess?.();
    }
  }

  function retryEntry(id: string) {
    setEntries((prev) =>
      prev.map((e) =>
        e.id === id ? { ...e, status: "pending" as const, error: null, extractedData: null } : e
      )
    );
  }

  function toggleCustomerAction(id: string) {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        if (e.matchedCustomer) {
          // Toggle between "matched" and "auto-create"
          return {
            ...e,
            customerAction: e.customerAction === "matched" ? "auto-create" : "matched",
          };
        }
        return e;
      })
    );
  }

  const extractedCount = entries.filter((e) => e.status === "extracted").length;
  const errorCount = entries.filter((e) => e.status === "error").length;
  const pendingCount = entries.filter((e) => e.status === "pending").length;
  const importableCount = entries.filter(
    (e) => e.status === "extracted" && e.extractedData
  ).length;

  // ── Render ─────────────────────────────────────────────────────

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-primary" />
            Bulk PDF Import
          </DialogTitle>
          <DialogDescription>
            Step {step} of 3 —{" "}
            {step === 1
              ? "Upload Documents"
              : step === 2
                ? "Review Extractions"
                : "Import Policies"}
          </DialogDescription>
        </DialogHeader>

        {/* Step Progress */}
        <div className="flex items-center gap-1">
          {([1, 2, 3] as const).map((s) => (
            <div key={s} className="flex items-center gap-1">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  s <= step
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted-foreground/20 text-muted-foreground"
                }`}
              >
                {s < step ? <CheckCircle2 className="h-4 w-4" /> : s}
              </div>
              {s < 3 && (
                <div
                  className={`h-0.5 w-8 transition-colors ${
                    s < step ? "bg-primary" : "bg-muted-foreground/20"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* ── Step 1: Upload Files ── */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {/* Drop Zone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-muted-foreground/40 p-8 transition-colors hover:border-primary/60"
              onClick={() => document.getElementById("bulk-pdf-input")?.click()}
            >
              <Upload className="h-10 w-10 text-muted-foreground" />
              <div className="text-center">
                <p className="text-sm font-medium">
                  Drop PDF/image files here or click to browse
                </p>
                <p className="text-xs text-muted-foreground">
                  Max {MAX_FILES} files &bull; PDF, JPG, PNG, WEBP, BMP, TIFF
                </p>
              </div>
              <input
                id="bulk-pdf-input"
                type="file"
                accept={ACCEPTED_TYPES}
                multiple
                className="hidden"
                aria-label="Upload policy documents"
                onChange={(e) => {
                  if (e.target.files) handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {/* File List */}
            {entries.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">
                    {entries.length} file{entries.length !== 1 ? "s" : ""} selected
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEntries([])}
                    className="text-xs text-muted-foreground"
                  >
                    Clear All
                  </Button>
                </div>

                <ScrollArea className="max-h-75">
                  <div className="space-y-1">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {entry.file.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {(entry.file.size / 1024).toFixed(0)} KB
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => removeEntry(entry.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            {/* Extraction Progress */}
            {isExtracting && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Extracting documents with AI...
                  </span>
                  <span className="text-muted-foreground">{extractionProgress}%</span>
                </div>
                <Progress value={extractionProgress} className="h-1.5" />
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={extractAll}
                disabled={entries.length === 0 || isExtracting}
                className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Extract All ({entries.length})
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        )}

        {/* ── Step 2: Review Extractions ── */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {/* Summary */}
            <div className="flex items-center gap-3">
              <Badge className="bg-green-500/20 text-green-400">
                {extractedCount} extracted
              </Badge>
              {errorCount > 0 && (
                <Badge className="bg-red-500/20 text-red-400">
                  {errorCount} failed
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">
                Review extracted data and customer matching before importing
              </span>
            </div>

            {/* Review Table */}
            <ScrollArea className="max-h-100">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Policy Type</TableHead>
                    <TableHead>Premium</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Customer Match</TableHead>
                    <TableHead className="w-16">Conf.</TableHead>
                    <TableHead className="w-16">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry, idx) => (
                    <TooltipProvider key={entry.id}>
                      <TableRow
                        className={`cursor-pointer transition-colors ${
                          expandedRow === entry.id ? "bg-muted/50" : ""
                        }`}
                        onClick={() =>
                          setExpandedRow((prev) =>
                            prev === entry.id ? null : entry.id
                          )
                        }
                      >
                        <TableCell className="text-xs">{idx + 1}</TableCell>
                        <TableCell className="max-w-35 truncate text-sm" title={entry.file.name}>
                          {entry.file.name}
                        </TableCell>
                        <TableCell className="text-sm capitalize">
                          {entry.extractedData?.policyType || "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {entry.extractedData?.premium
                            ? `₹${entry.extractedData.premium.toLocaleString("en-IN")}`
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {entry.extractedData?.customerName || "—"}
                        </TableCell>
                        <TableCell>
                          {entry.status === "error" ? (
                            <span className="text-xs text-red-400">—</span>
                          ) : entry.matchedCustomer && entry.customerAction === "matched" ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleCustomerAction(entry.id);
                                  }}
                                >
                                  <User className="h-3 w-3" />
                                  {entry.matchedCustomer.uid}
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Matched: {entry.matchedCustomer.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  Click to create new instead
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          ) : entry.customerAction === "auto-create" ? (
                            <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                              <UserPlus className="h-3 w-3" />
                              Auto-create
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {entry.extractedData ? (
                            <Badge
                              className={`text-xs ${
                                entry.extractedData.confidence >= 0.75
                                  ? "bg-green-500/20 text-green-400"
                                  : entry.extractedData.confidence >= 0.5
                                    ? "bg-amber-500/20 text-amber-400"
                                    : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {Math.round(entry.extractedData.confidence * 100)}%
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          {entry.status === "extracted" ? (
                            <CheckCircle2 className="h-4 w-4 text-green-400" />
                          ) : entry.status === "error" ? (
                            <Tooltip>
                              <TooltipTrigger>
                                <XCircle className="h-4 w-4 text-red-400" />
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="max-w-50 text-xs">{entry.error}</p>
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          )}
                        </TableCell>
                      </TableRow>

                      {/* Expanded Detail Row */}
                      {expandedRow === entry.id && entry.extractedData && (
                        <TableRow>
                          <TableCell colSpan={8}>
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              className="grid grid-cols-2 gap-x-6 gap-y-1 py-2 text-xs sm:grid-cols-3"
                            >
                              <div>
                                <span className="font-medium text-muted-foreground">Policy No: </span>
                                <span>{entry.extractedData.policyNumber || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Insurer: </span>
                                <span>{entry.extractedData.insurerName || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Sum Insured: </span>
                                <span>
                                  {entry.extractedData.sumInsured
                                    ? `₹${entry.extractedData.sumInsured.toLocaleString("en-IN")}`
                                    : "—"}
                                </span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Start: </span>
                                <span>{entry.extractedData.startDate || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">End: </span>
                                <span>{entry.extractedData.endDate || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Frequency: </span>
                                <span>{entry.extractedData.paymentFrequency || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Phone: </span>
                                <span>{entry.extractedData.customerPhone || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">Email: </span>
                                <span>{entry.extractedData.customerEmail || "—"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-muted-foreground">City: </span>
                                <span>{entry.extractedData.customerCity || "—"}</span>
                              </div>

                              {entry.status === "error" && (
                                <div className="col-span-full mt-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5 text-xs"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      retryEntry(entry.id);
                                    }}
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Retry Extraction
                                  </Button>
                                </div>
                              )}
                            </motion.div>
                          </TableCell>
                        </TableRow>
                      )}
                    </TooltipProvider>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>

            {/* Actions */}
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Back
              </Button>
              <div className="flex gap-2">
                {pendingCount > 0 && (
                  <Button
                    variant="outline"
                    onClick={extractAll}
                    disabled={isExtracting}
                    className="gap-1.5 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Failed ({pendingCount})
                  </Button>
                )}
                <Button
                  onClick={importAll}
                  disabled={importableCount === 0}
                  className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Import {importableCount} Policies
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Step 3: Import Progress / Results ── */}
        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {isImporting ? (
              <div className="space-y-4 py-8 text-center" role="status" aria-live="polite">
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium">
                    Creating policies from documents...
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Auto-creating customers and uploading PDFs
                  </p>
                </div>
                <Progress value={importProgress} className="mx-auto max-w-xs" />
                <p className="text-xs text-muted-foreground">{importProgress}%</p>
              </div>
            ) : importResults ? (
              <div className="space-y-4 py-6">
                <div className="text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-green-400" />
                  <p className="mt-2 text-lg font-bold">Bulk Import Complete</p>
                  <div className="mt-2 flex items-center justify-center gap-4">
                    <Badge className="bg-green-500/20 text-green-400">
                      {importResults.success} imported
                    </Badge>
                    {importResults.failed > 0 && (
                      <Badge className="bg-red-500/20 text-red-400">
                        {importResults.failed} failed
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Import results detail */}
                <ScrollArea className="max-h-62.5">
                  <div className="space-y-1">
                    {entries
                      .filter((e) => e.status === "imported" || e.status === "import-error")
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            {entry.status === "imported" ? (
                              <CheckCircle2 className="h-4 w-4 text-green-400" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-400" />
                            )}
                            <div>
                              <p className="text-sm font-medium">
                                {entry.file.name}
                              </p>
                              {entry.policyNumber && (
                                <p className="text-xs text-muted-foreground">
                                  Policy: {entry.policyNumber}
                                  {entry.autoCreatedCustomer && (
                                    <> &bull; Customer: {entry.autoCreatedCustomer.uid}</>
                                  )}
                                  {entry.matchedCustomer && entry.customerAction === "matched" && (
                                    <> &bull; Linked: {entry.matchedCustomer.uid}</>
                                  )}
                                </p>
                              )}
                              {entry.status === "import-error" && (
                                <p className="text-xs text-red-400">{entry.error}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </ScrollArea>

                <div className="flex justify-center">
                  <Button
                    onClick={handleClose}
                    className="bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : null}
          </motion.div>
        )}
      </DialogContent>
    </Dialog>
  );
}
