"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import Papa from "papaparse";
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  Download,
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

import { csvPolicyRowSchema, type CSVPolicyRow } from "@/lib/validations/policy";
import { policyService } from "@/lib/firebase/services/policy.service";
import { customerService } from "@/lib/firebase/services/customer.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { useAuth } from "@/lib/context/auth-context";
import { invalidatePolicies } from "@/lib/hooks/use-policies";

// ---- Types ----

interface BulkImportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

interface ParsedRow {
  raw: Record<string, string>;
  mapped: Partial<CSVPolicyRow>;
  errors: string[];
  status: "pending" | "success" | "error";
}

const REQUIRED_FIELDS = [
  { key: "policy_type", label: "Policy Type" },
  { key: "customer_name", label: "Customer Name" },
  { key: "start_date", label: "Start Date" },
  { key: "end_date", label: "End Date" },
  { key: "premium_amount", label: "Premium Amount" },
] as const;

const OPTIONAL_FIELDS = [
  { key: "policy_number", label: "Policy Number" },
  { key: "customer_phone", label: "Customer Phone" },
  { key: "customer_email", label: "Customer Email" },
  { key: "sum_insured", label: "Sum Insured" },
  { key: "insurer_name", label: "Insurer Name" },
  { key: "payment_frequency", label: "Payment Frequency" },
] as const;

const ALL_FIELDS = [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS];

// ---- Component ----

export function BulkImport({ open, onOpenChange, onSuccess }: BulkImportProps) {
  const { user } = useAuth();
  const [step, setStep] = useState(1); // 1: Upload, 2: Map, 3: Preview, 4: Import
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [rawData, setRawData] = useState<Record<string, string>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [importProgress, setImportProgress] = useState(0);
  const [importResults, setImportResults] = useState<{
    success: number;
    failed: number;
    total: number;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // ---- Step 1: Parse CSV ----
  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      toast.error("Only CSV files are supported");
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          toast.error(`CSV parse errors: ${results.errors[0].message}`);
          return;
        }

        const headers = results.meta.fields || [];
        const data = results.data as Record<string, string>[];

        if (data.length === 0) {
          toast.error("CSV file is empty");
          return;
        }

        setCsvHeaders(headers);
        setRawData(data);

        // Auto-map columns by fuzzy matching
        const autoMap: Record<string, string> = {};
        for (const field of ALL_FIELDS) {
          const match = headers.find(
            (h) =>
              h.toLowerCase().replace(/[_\s-]/g, "") ===
              field.key.toLowerCase().replace(/[_\s-]/g, "") ||
              h.toLowerCase().includes(field.key.replace(/_/g, " ").toLowerCase())
          );
          if (match) autoMap[field.key] = match;
        }
        setColumnMap(autoMap);

        toast.success(`Loaded ${data.length} rows from CSV`);
        setStep(2);
      },
      error: (err) => {
        toast.error(`Failed to parse CSV: ${err.message}`);
      },
    });
  }, []);

  // ---- Step 2: Validate Mapping ----
  function handleMappingDone() {
    // Validate required fields are mapped
    const missing = REQUIRED_FIELDS.filter((f) => !columnMap[f.key]);
    if (missing.length > 0) {
      toast.error(`Missing required mappings: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }

    // Map + validate rows
    const rows: ParsedRow[] = rawData.map((raw) => {
      const mapped: Partial<CSVPolicyRow> = {};
      for (const [fieldKey, csvHeader] of Object.entries(columnMap)) {
        if (csvHeader && raw[csvHeader] !== undefined) {
          (mapped as any)[fieldKey] = raw[csvHeader];
        }
      }

      // Validate with Zod
      const result = csvPolicyRowSchema.safeParse(mapped);
      const errors: string[] = [];
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push(`${issue.path.join(".")}: ${issue.message}`);
        }
      }

      return { raw, mapped, errors, status: "pending" as const };
    });

    setParsedRows(rows);
    setStep(3);
  }

  // ---- Step 4: Import ----
  async function handleImport() {
    if (!user) return;
    setIsImporting(true);
    setStep(4);
    setImportProgress(0);

    const validRows = parsedRows.filter((r) => r.errors.length === 0);
    let success = 0;
    let failed = 0;

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      try {
        // Find or create customer
        let customerId = "";
        let customerName = row.mapped.customer_name || "";

        if (row.mapped.customer_phone) {
          const existing = await customerService.phoneExists(row.mapped.customer_phone);
          if (existing) {
            const results = await customerService.searchByNameOrPhone(row.mapped.customer_phone);
            if (results.length > 0) {
              customerId = results[0].id!;
              customerName = results[0].name;
            }
          }
        }

        if (!customerId && customerName) {
          // Create new customer
          const result = await customerService.createCustomer({
            name: customerName,
            phone: row.mapped.customer_phone || "",
            email: row.mapped.customer_email || "",
            created_by: user.uid,
          } as any);
          customerId = result.id;
        }

        // Create policy
        await policyService.createPolicy({
          policy_number: row.mapped.policy_number || undefined,
          policy_type: row.mapped.policy_type as any,
          customer_id: customerId,
          customer_name: customerName,
          start_date: new Date(row.mapped.start_date!),
          end_date: new Date(row.mapped.end_date!),
          premium_amount: parseFloat(row.mapped.premium_amount!) || 0,
          sum_insured: row.mapped.sum_insured ? parseFloat(row.mapped.sum_insured) : undefined,
          insurer_name: row.mapped.insurer_name || undefined,
          payment_frequency: row.mapped.payment_frequency as any || undefined,
          status: "active",
          assigned_to: user.uid,
          assigned_to_name: user.name || "",
          lockedForEmployee: false,
          verification_confirmed: false,
          branch_id: user.branch_id || "",
          created_by: user.uid,
        } as any);

        row.status = "success";
        success++;
      } catch (err: any) {
        row.status = "error";
        row.errors.push(err.message || "Import failed");
        failed++;
      }

      setImportProgress(Math.round(((i + 1) / validRows.length) * 100));
    }

    setImportResults({ success, failed, total: validRows.length });
    setIsImporting(false);
    invalidatePolicies();

    // Audit log: bulk import
    if (user && success > 0) {
      auditLogService.logAction(
        user.uid, user.name || "", "bulk_import", "policies",
        `Bulk imported ${success} policies (${failed} failed) from CSV`
      ).catch(() => {});
    }

    if (success > 0) {
      toast.success(`Imported ${success} policies successfully`);
    }
    if (failed > 0) {
      toast.error(`${failed} policies failed to import`);
    }
  }

  // ---- Template Download ----
  function downloadTemplate() {
    const headers = ALL_FIELDS.map((f) => f.key).join(",");
    const sampleRow = [
      "MOT-2025-0001",
      "motor",
      "John Doe",
      "9876543210",
      "john@example.com",
      "2025-01-01",
      "2026-01-01",
      "15000",
      "500000",
      "Bajaj Allianz",
      "annual",
    ].join(",");

    const csv = `${headers}\n${sampleRow}`;
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "policy_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleClose() {
    setStep(1);
    setCsvHeaders([]);
    setRawData([]);
    setColumnMap({});
    setParsedRows([]);
    setImportProgress(0);
    setImportResults(null);
    onOpenChange(false);
    if (importResults && importResults.success > 0) {
      onSuccess?.();
    }
  }

  const validCount = parsedRows.filter((r) => r.errors.length === 0).length;
  const errorCount = parsedRows.filter((r) => r.errors.length > 0).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Bulk CSV Import
          </DialogTitle>
          <DialogDescription>
            Step {step} of 4 â€” {
              step === 1 ? "Upload CSV" :
              step === 2 ? "Map Columns" :
              step === 3 ? "Preview & Validate" :
              "Import"
            }
          </DialogDescription>
        </DialogHeader>

        {/* Step Progress */}
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4].map((s) => (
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
              {s < 4 && (
                <div
                  className={`h-0.5 w-8 transition-colors ${
                    s < step ? "bg-primary" : "bg-muted-foreground/20"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Upload */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <div
              className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-muted-foreground/40 p-10 transition-colors hover:border-primary/60"
              onClick={() => document.getElementById("csv-upload")?.click()}
            >
              <Upload className="h-10 w-10 text-muted-foreground" />
              <div className="text-center">
                <p className="text-sm font-medium">
                  Click to upload CSV file
                </p>
                <p className="text-xs text-muted-foreground">
                  Headers should match field names
                </p>
              </div>
              <input
                id="csv-upload"
                type="file"
                accept=".csv"
                className="hidden"
                aria-label="Upload CSV file"
                onChange={handleFileUpload}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={downloadTemplate}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Download Template
            </Button>
          </motion.div>
        )}

        {/* Step 2: Map Columns */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              Map CSV columns to policy fields. Required fields are marked with *.
            </p>
            <ScrollArea className="max-h-[400px]">
              <div className="space-y-3">
                {ALL_FIELDS.map((field) => {
                  const isRequired = REQUIRED_FIELDS.some(
                    (f) => f.key === field.key
                  );
                  return (
                    <div
                      key={field.key}
                      className="flex items-center gap-3"
                    >
                      <span className="w-36 shrink-0 text-sm">
                        {field.label}
                        {isRequired && (
                          <span className="ml-1 text-red-400">*</span>
                        )}
                      </span>
                      <Select
                        value={columnMap[field.key] || ""}
                        onValueChange={(v) =>
                          setColumnMap((prev) => ({
                            ...prev,
                            [field.key]: v === "__none__" ? "" : v,
                          }))
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select CSV column" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">â€” Skip â€”</SelectItem>
                          {csvHeaders.map((h) => (
                            <SelectItem key={h} value={h}>
                              {h}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Back
              </Button>
              <Button
                onClick={handleMappingDone}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Next <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Preview */}
        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center gap-3">
              <Badge className="bg-green-500/20 text-green-400">
                {validCount} valid
              </Badge>
              {errorCount > 0 && (
                <Badge className="bg-red-500/20 text-red-400">
                  {errorCount} errors
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">
                Only valid rows will be imported
              </span>
            </div>

            <ScrollArea className="max-h-[350px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Premium</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead className="w-20">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedRows.slice(0, 50).map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs">{idx + 1}</TableCell>
                      <TableCell className="text-sm">
                        {row.mapped.customer_name || "â€”"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {row.mapped.policy_type || "â€”"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {row.mapped.premium_amount
                          ? `â‚¹${Number(row.mapped.premium_amount).toLocaleString("en-IN")}`
                          : "â€”"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.mapped.start_date} â†’ {row.mapped.end_date}
                      </TableCell>
                      <TableCell>
                        {row.errors.length === 0 ? (
                          <CheckCircle2 className="h-4 w-4 text-green-400" />
                        ) : (
                          <div className="group relative">
                            <XCircle className="h-4 w-4 text-red-400" />
                            <div className="absolute bottom-full right-0 z-10 mb-1 hidden w-48 rounded-md bg-red-950 p-2 text-xs text-red-300 shadow-lg group-hover:block">
                              {row.errors.join("; ")}
                            </div>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {parsedRows.length > 50 && (
                <p className="py-2 text-center text-xs text-muted-foreground">
                  Showing first 50 of {parsedRows.length} rows
                </p>
              )}
            </ScrollArea>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Back
              </Button>
              <Button
                onClick={handleImport}
                disabled={validCount === 0}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Import {validCount} Policies
                <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 4: Importing */}
        {step === 4 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {isImporting ? (
              <div className="space-y-4 py-8 text-center" role="status" aria-live="polite">
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium">Importing policies...</p>
                  <p className="text-xs text-muted-foreground">
                    Please don&apos;t close this window
                  </p>
                </div>
                <Progress value={importProgress} className="mx-auto max-w-xs" />
                <p className="text-xs text-muted-foreground">{importProgress}%</p>
              </div>
            ) : importResults ? (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-green-400" />
                <div>
                  <p className="text-lg font-bold">Import Complete</p>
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
                <Button
                  onClick={handleClose}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Done
                </Button>
              </div>
            ) : null}
          </motion.div>
        )}
      </DialogContent>
    </Dialog>
  );
}
