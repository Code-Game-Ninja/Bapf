"use client";

import { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { formatCurrency } from "@/lib/utils";
import {
  DollarSign,
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Eye,
  BarChart3,
  Loader2,
  RefreshCw,
  TrendingUp,
  Shield,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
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

import { ExportButton } from "@/components/global";
import {
  PremiumStatusBadge,
  PremiumStatusDialog,
  PremiumQuickActions,
} from "@/components/premiums/premium-actions";
import { PremiumChart } from "@/components/premiums/premium-chart-lazy";
import {
  usePremiums,
  usePremiumStats,
  invalidatePremiums,
} from "@/lib/hooks/use-premiums";
import { premiumService } from "@/lib/services/premium.service";
import { policyService } from "@/lib/services/policy.service";
import { auditLogService } from "@/lib/services/audit-log.service";


import { useAuth } from "@/lib/context/auth-context";
import { PREMIUM_STATUSES } from "@/lib/validations/premium";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import type { Premium, PremiumStatus } from "@/lib/types";

const PAGE_SIZE = 20;

export default function PremiumsPage() {
  const router = useRouter();
  const { user: dbUser } = useAuth();
  const isAdminOrManager =
    dbUser?.role === "admin" || dbUser?.role === "manager";

  // ---- State (must be before any early return to satisfy Rules of Hooks) ----
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showChart, setShowChart] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Status dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Premium | null>(null);
  const [selectedPremium, setSelectedPremium] = useState<Premium | null>(null);

  // ---- Data ----
  const {
    data: premiums,
    isLoading,
    error,
  } = usePremiums(
    statusFilter !== "all" ? (statusFilter as PremiumStatus) : undefined
  );

  const { data: stats } = usePremiumStats();

  // ---- Memoized: filter + search + paginate ----
  const filtered = useMemo(() => {
    if (!premiums) return [];
    if (!search.trim()) return premiums;

    const term = search.toLowerCase();
    return premiums.filter(
      (p) =>
        (p.period || "").toLowerCase().includes(term) ||
        (p.policy_id || "").toLowerCase().includes(term) ||
        (p.policy_number || "").toLowerCase().includes(term) ||
        (p.customer_name || "").toLowerCase().includes(term) ||
        (p.notes || "").toLowerCase().includes(term)
    );
  }, [premiums, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  // ---- Handlers ----
  const handleGenerateAll = useCallback(async () => {
    if (!dbUser) return;
    setGenerating(true);
    try {
      // Get all active policies and generate premiums for each
      const policies = await policyService.getAll(
        [{ field: "status", operator: "==", value: "active" }],
        "createdAt",
        "desc"
      );

      let totalCreated = 0;
      let totalSkipped = 0;

      for (const policy of policies) {
        try {
          const result = await premiumService.generateForPolicy(
            policy.id,
            dbUser.id
          );
          totalCreated += result.created;
          totalSkipped += result.skipped;
        } catch {
          totalSkipped++;
        }
      }

      toast.success(
        `Generated ${totalCreated} premiums (${totalSkipped} skipped)`
      );
      invalidatePremiums();
    } catch (err) {
      toast.error("Failed to generate premiums");
    } finally {
      setGenerating(false);
    }
  }, [dbUser]);

  // ---- Role guard (after all hooks) ----
  if (!isAdminOrManager) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin or Manager access required</p>
      </div>
    );
  }

  // ---- Render ----
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={staggerContainer}
      className="space-y-6"
    >
      {/* Header */}
      <motion.div
        variants={staggerItem}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-primary" />
            Premium Tracking
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track premium collections and payment status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            data={filtered.map((p) => ({
              period: p.period || "",
              policy: p.policy_number || p.policy_id || "",
              customer: p.customer_name || "",
              amount: p.amount ?? 0,
              status: p.status,
              notes: p.notes || "",
            }))}
            filename="premiums"
            columns={{
              period: "Period",
              policy: "Policy",
              customer: "Customer",
              amount: "Amount (₹)",
              status: "Status",
              notes: "Notes",
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowChart(!showChart)}
            className="border-secondary text-foreground"
          >
            <BarChart3 className="h-4 w-4 sm:mr-1" />
            <span className="hidden sm:inline">{showChart ? "Hide" : "Show"} Chart</span>
          </Button>

          {isAdminOrManager && (
            <Button
              onClick={handleGenerateAll}
              disabled={generating}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 sm:mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 sm:mr-2" />
              )}
              <span className="hidden sm:inline">Auto-Generate</span>
            </Button>
          )}
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div
        variants={staggerItem}
        className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        {[
          {
            label: "Collected",
            value: stats?.totalCollected ?? 0,
            amount: stats?.amountCollected ?? 0,
            icon: CheckCircle2,
            color: "#4ade80",
          },
          {
            label: "Pending",
            value: stats?.totalPending ?? 0,
            amount: stats?.amountPending ?? 0,
            icon: Clock,
            color: "#EEAE9D",
          },
          {
            label: "Overdue",
            value: stats?.totalOverdue ?? 0,
            amount: stats?.amountOverdue ?? 0,
            icon: AlertCircle,
            color: "#f87171",
          },
        ].map((stat) => (
          <Card
            key={stat.label}
            className="bg-card-elevated border-secondary col-span-1 md:col-span-1 lg:col-span-2"
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p
                    className="text-xl font-bold"
                    style={{ color: stat.color }}
                  >
                    {stat.value}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatCurrency(stat.amount)}
                  </p>
                </div>
                <stat.icon
                  className="h-8 w-8 opacity-20"
                  style={{ color: stat.color }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {/* Chart */}
      {showChart && (
        <motion.div variants={staggerItem}>
          <PremiumChart />
        </motion.div>
      )}

      {/* Filters */}
      <motion.div
        variants={staggerItem}
        className="flex flex-col md:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by period, policy, customer, notes..."
            className="pl-9 bg-card-elevated border-secondary text-foreground"
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full md:w-[180px] bg-card-elevated border-secondary text-foreground">
            <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent className="bg-card-elevated border-secondary">
            <SelectItem value="all">All Statuses</SelectItem>
            {PREMIUM_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                <span style={{ color: s.color }}>{s.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </motion.div>

      {/* Table */}
      <motion.div variants={staggerItem}>
        <Card className="bg-card-elevated border-secondary overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-secondary" />
              ))}
            </div>
          ) : error ? (
            <div className="p-12 text-center text-red-400">
              <AlertCircle className="h-8 w-8 mx-auto mb-2" />
              Failed to load premiums
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-40" />
              No premiums found
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-secondary hover:bg-transparent">
                      <TableHead className="text-muted-foreground">Period</TableHead>
                      <TableHead className="text-muted-foreground">
                        Policy ID
                      </TableHead>
                      <TableHead className="text-muted-foreground text-right">
                        Amount
                      </TableHead>
                      <TableHead className="text-muted-foreground">Status</TableHead>
                      <TableHead className="text-muted-foreground">Notes</TableHead>
                      <TableHead className="text-muted-foreground text-right">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginated.map((premium) => (
                      <TableRow
                        key={premium.id}
                        className="border-secondary hover:bg-muted"
                      >
                        <TableCell className="text-foreground font-medium">
                          {premium.period || "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {premium.policy_number || premium.policy_id || "—"}
                        </TableCell>
                        <TableCell className="text-foreground text-right font-medium">
                          {formatCurrency(premium.amount ?? 0)}
                        </TableCell>
                        <TableCell>
                          <PremiumStatusBadge status={premium.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs max-w-[200px] truncate">
                          {premium.notes || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <PremiumQuickActions premium={premium} />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                              aria-label="View premium details"
                              onClick={() => {
                                setSelectedPremium(premium);
                                setDialogOpen(true);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {dbUser?.role === "admin" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                title="Delete Premium"
                                onClick={() => setDeleteTarget(premium)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-secondary">
                {paginated.map((premium) => (
                  <div
                    key={premium.id}
                    className="p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-foreground font-medium">
                        {premium.period || "—"}
                      </span>
                      <PremiumStatusBadge status={premium.status} />
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Policy</span>
                      <span className="text-foreground text-sm">
                        {premium.policy_number || premium.policy_id || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Amount</span>
                      <span className="text-foreground font-medium">
                        {formatCurrency(premium.amount ?? 0)}
                      </span>
                    </div>
                    {premium.notes && (
                      <p className="text-xs text-muted-foreground truncate">
                        {premium.notes}
                      </p>
                    )}
                    <div className="flex justify-end gap-1 pt-1">
                      <PremiumQuickActions premium={premium} />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setSelectedPremium(premium);
                          setDialogOpen(true);
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t border-secondary">
                  <span className="text-xs text-muted-foreground">
                    Page {page} of {totalPages} · {filtered.length} total
                  </span>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="h-7 border-secondary text-foreground"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page === totalPages}
                      className="h-7 border-secondary text-foreground"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </motion.div>

      {/* Status Dialog */}
      <PremiumStatusDialog
        premium={selectedPremium}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card-elevated border-border-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete Premium</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to delete this premium{deleteTarget?.period ? ` for ${deleteTarget.period}` : ""}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border-strong text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={async () => {
                if (!deleteTarget || !dbUser) return;
                try {
                  await premiumService.delete(deleteTarget.id);
                  toast.success("Premium deleted");
                  invalidatePremiums();
                  auditLogService.logAction(
                    dbUser.uid || dbUser.id, dbUser.name || "", "delete", "premiums",
                    `Deleted premium ${deleteTarget.id} (${deleteTarget.period})`
                  ).catch((err) => {
                    console.error(`[AuditLog] Failed to log delete for premium ${deleteTarget.id} by user ${dbUser.uid || dbUser.id}:`, err);
                  });
                } catch {
                  toast.error("Failed to delete premium");
                }
                setDeleteTarget(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
