"use client";

import { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  Wallet,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Calculator,
  Settings,
  DollarSign,
  Shield,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import { formatCurrency } from "@/lib/utils";
import {
  CommissionStatusBadge,
  CommissionStatusDialog,
  CommissionQuickActions,
} from "@/components/commissions/commission-actions";
import { CommissionRuleFormDialog } from "@/components/commissions/commission-rule-form";
import {
  useCommissions,
  useCommissionStats,
  useCommissionRules,
  invalidateCommissions,
} from "@/lib/hooks/use-commissions";
import { commissionService, commissionRuleService } from "@/lib/services/commission.service";
import { auditLogService } from "@/lib/services/audit-log.service";

import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { COMMISSION_STATUSES } from "@/lib/validations/commission";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import type { Commission, CommissionRule, CommissionStatus } from "@/lib/types";

const PAGE_SIZE = 20;

export default function CommissionsPage() {
  const { user: dbUser } = useAuth();
  const { settings } = useAppSettings();
  const isAdminOrManager =
    dbUser?.role === "admin" || dbUser?.role === "manager";

  // ---- State (must be before any early return to satisfy Rules of Hooks) ----
  const [tab, setTab] = useState<"commissions" | "rules">("commissions");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [calculating, setCalculating] = useState(false);

  // Status dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteRuleTarget, setDeleteRuleTarget] = useState<string | null>(null);
  const [deleteCommTarget, setDeleteCommTarget] = useState<string | null>(null);
  const [selectedCommission, setSelectedCommission] =
    useState<Commission | null>(null);

  // ---- Data ----
  const { data: commissions, isLoading } = useCommissions(
    statusFilter !== "all" ? (statusFilter as CommissionStatus) : undefined
  );
  const { data: stats } = useCommissionStats();
  const { data: rules, isLoading: rulesLoading } = useCommissionRules();

  // ---- Memoized ----
  const filtered = useMemo(() => {
    if (!commissions) return [];
    if (!search.trim()) return commissions;

    const term = search.toLowerCase();
    return commissions.filter(
      (c) =>
        (c.policy_number || "").toLowerCase().includes(term) ||
        (c.user_name || "").toLowerCase().includes(term)
    );
  }, [commissions, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  // ---- Handlers ----
  const handleBulkCalculate = useCallback(async () => {
    if (!dbUser) return;
    setCalculating(true);
    try {
      const result = await commissionService.bulkCalculate(
        dbUser.id,
        dbUser.name
      );
      toast.success(
        `Created ${result.created} commissions (${result.skipped} skipped, ${result.noRule} no matching rules)`
      );
      invalidateCommissions();
      auditLogService.logAction(
        dbUser.uid || dbUser.id, dbUser.name || "", "create", "commissions",
        `Bulk calculated commissions: ${result.created} created, ${result.skipped} skipped`
      ).catch(() => {});
    } catch {
      toast.error("Failed to calculate commissions");
    } finally {
      setCalculating(false);
    }
  }, [dbUser]);

  const handleToggleRule = async (rule: CommissionRule) => {
    try {
      await commissionRuleService.toggleActive(rule.id, !rule.isActive);
      toast.success(rule.isActive ? "Rule disabled" : "Rule enabled");
      invalidateCommissions();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "update", "commissions",
          `${rule.isActive ? "Disabled" : "Enabled"} commission rule ${rule.id}`
        ).catch(() => {});
      }
    } catch {
      toast.error("Failed to toggle rule");
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    try {
      await commissionRuleService.delete(ruleId);
      toast.success("Rule deleted");
      invalidateCommissions();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "delete", "commissions",
          `Deleted commission rule ${ruleId}`
        ).catch(() => {});
      }
    } catch {
      toast.error("Failed to delete rule");
    }
  };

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
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            Commission Tracking
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage commissions and commission rules
            {settings.commission_payout_day > 0 && (
              <span className="ml-2 text-xs text-muted-foreground/70">
                · Payout: {settings.commission_payout_day}{settings.commission_payout_day === 1 ? "st" : settings.commission_payout_day === 2 ? "nd" : settings.commission_payout_day === 3 ? "rd" : "th"} of each month
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {tab === "commissions" && (
            <ExportButton
              data={filtered.map((c) => ({
                policy_number: c.policy_number || "",
                user_name: c.user_name || "",
                amount: c.amount,
                status: c.status,
              }))}
              filename="commissions"
              columns={{
                policy_number: "Policy #",
                user_name: "Agent",
                amount: "Amount (₹)",
                status: "Status",
              }}
            />
          )}
          {isAdminOrManager && tab === "commissions" && (
            <Button
              onClick={handleBulkCalculate}
              disabled={calculating}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {calculating ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Calculator className="h-4 w-4 mr-2" />
              )}
              Calculate All
            </Button>
          )}
          {isAdminOrManager && tab === "rules" && (
            <CommissionRuleFormDialog />
          )}
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div
        variants={staggerItem}
        className="grid grid-cols-2 md:grid-cols-4 gap-3"
      >
        {[
          {
            label: "Pending",
            count: stats?.totalPending ?? 0,
            amount: stats?.amountPending ?? 0,
            icon: Clock,
            color: "#EEAE9D",
          },
          {
            label: "Approved",
            count: stats?.totalApproved ?? 0,
            amount: stats?.amountApproved ?? 0,
            icon: CheckCircle2,
            color: "#60a5fa",
          },
          {
            label: "Paid",
            count: stats?.totalPaid ?? 0,
            amount: stats?.amountPaid ?? 0,
            icon: Wallet,
            color: "#4ade80",
          },
          {
            label: "Total",
            count:
              (stats?.totalPending ?? 0) +
              (stats?.totalApproved ?? 0) +
              (stats?.totalPaid ?? 0),
            amount: stats?.totalAmount ?? 0,
            icon: DollarSign,
            color: "#F5F4F4",
          },
        ].map((stat) => (
          <Card key={stat.label} className="bg-card-elevated border-secondary">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p
                    className="text-xl font-bold"
                    style={{ color: stat.color }}
                  >
                    {stat.count}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatCurrency(Number(stat.amount ?? 0))}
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

      {/* Tabs: Commissions / Rules */}
      <motion.div variants={staggerItem}>
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "commissions" | "rules")}
        >
          <TabsList className="bg-card-elevated border border-secondary">
            <TabsTrigger
              value="commissions"
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Wallet className="h-4 w-4 mr-1" />
              Commissions
            </TabsTrigger>
            <TabsTrigger
              value="rules"
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Settings className="h-4 w-4 mr-1" />
              Rules
            </TabsTrigger>
          </TabsList>

          {/* Commission List Tab */}
          <TabsContent value="commissions" className="mt-4 space-y-4">
            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by policy number or agent..."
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
                  {COMMISSION_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      <span style={{ color: s.color }}>{s.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Table */}
            <Card className="bg-card-elevated border-secondary overflow-hidden">
              {isLoading ? (
                <div className="p-6 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full bg-secondary" />
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  <Wallet className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  No commissions found
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-secondary hover:bg-transparent">
                          <TableHead className="text-muted-foreground">
                            Policy #
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            Agent
                          </TableHead>
                          <TableHead className="text-muted-foreground text-right">
                            Amount
                          </TableHead>
                          <TableHead className="text-muted-foreground">
                            Status
                          </TableHead>
                          <TableHead className="text-muted-foreground text-right">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginated.map((commission) => (
                          <TableRow
                            key={commission.id}
                            className="border-secondary hover:bg-muted"
                          >
                            <TableCell className="text-foreground font-medium font-mono text-sm">
                              {commission.policy_number || "—"}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {commission.user_name || "—"}
                            </TableCell>
                            <TableCell className="text-foreground text-right font-medium">
                              {formatCurrency(commission.amount ?? 0)}
                            </TableCell>
                            <TableCell>
                              <CommissionStatusBadge
                                status={commission.status}
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <CommissionQuickActions
                                  commission={commission}
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                  aria-label="View commission details"
                                  onClick={() => {
                                    setSelectedCommission(commission);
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
                                    title="Delete Commission"
                                    onClick={() => setDeleteCommTarget(commission.id)}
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
                    {paginated.map((commission) => (
                      <div key={commission.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-foreground font-medium font-mono text-sm">
                            {commission.policy_number || "—"}
                          </span>
                          <CommissionStatusBadge status={commission.status} />
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {commission.user_name || "—"}
                          </span>
                          <span className="text-foreground font-medium">
                            {formatCurrency(commission.amount ?? 0)}
                          </span>
                        </div>
                        <div className="flex justify-end gap-1 pt-1">
                          <CommissionQuickActions commission={commission} />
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
          </TabsContent>

          {/* Rules Tab */}
          <TabsContent value="rules" className="mt-4">
            <Card className="bg-card-elevated border-secondary overflow-hidden">
              {rulesLoading ? (
                <div className="p-6 space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full bg-secondary" />
                  ))}
                </div>
              ) : !rules || rules.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  <Settings className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p>No commission rules configured</p>
                  <p className="text-xs mt-1">
                    Add rules to auto-calculate commissions
                  </p>
                </div>
              ) : (
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-secondary hover:bg-transparent">
                        <TableHead className="text-muted-foreground">
                          Policy Type
                        </TableHead>
                        <TableHead className="text-muted-foreground">Type</TableHead>
                        <TableHead className="text-muted-foreground text-right">
                          Value
                        </TableHead>
                        <TableHead className="text-muted-foreground">
                          Premium Range
                        </TableHead>
                        <TableHead className="text-muted-foreground">
                          Insurer
                        </TableHead>
                        <TableHead className="text-muted-foreground">Active</TableHead>
                        <TableHead className="text-muted-foreground text-right">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules.map((rule) => (
                        <TableRow
                          key={rule.id}
                          className="border-secondary hover:bg-muted"
                        >
                          <TableCell className="text-foreground capitalize font-medium">
                            {rule.policy_type}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="text-xs border-secondary text-muted-foreground"
                            >
                              {rule.commission_type === "percentage"
                                ? "%"
                                : "₹"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-primary text-right font-medium">
                            {rule.commission_type === "percentage"
                              ? `${Number(rule.value ?? 0)}%`
                              : formatCurrency(Number(rule.value ?? 0))}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {rule.min_premium || rule.max_premium
                              ? `${formatCurrency(Number(rule.min_premium ?? 0))} — ${formatCurrency(Number(rule.max_premium ?? 0))}`
                              : "Any"}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {rule.insurer_name || "All"}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={rule.isActive}
                              onCheckedChange={() => handleToggleRule(rule)}
                              className="data-[state=checked]:bg-primary"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <CommissionRuleFormDialog
                                rule={rule}
                                onSaved={() => invalidateCommissions()}
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-red-500/30 text-red-400 hover:bg-red-500/10"
                                onClick={() => handleDeleteRule(rule.id)}
                              >
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Mobile rules view */}
              {rules && rules.length > 0 && (
                <div className="md:hidden divide-y divide-secondary">
                  {rules.map((rule) => (
                    <div key={rule.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-foreground capitalize font-medium">
                          {rule.policy_type}
                        </span>
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={() => handleToggleRule(rule)}
                          className="data-[state=checked]:bg-primary"
                        />
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {rule.commission_type === "percentage"
                            ? "Percentage"
                            : "Flat"}
                        </span>
                        <span className="text-primary font-medium">
                          {rule.commission_type === "percentage"
                            ? `${Number(rule.value ?? 0)}%`
                            : formatCurrency(Number(rule.value ?? 0))}
                        </span>
                      </div>
                      {rule.insurer_name && (
                        <p className="text-xs text-muted-foreground">
                          Insurer: {rule.insurer_name}
                        </p>
                      )}
                      <div className="flex justify-end gap-1 pt-1">
                        <CommissionRuleFormDialog
                          rule={rule}
                          onSaved={() => invalidateCommissions()}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs border-red-500/30 text-red-400 hover:bg-red-500/10"
                          onClick={() => handleDeleteRule(rule.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Status Dialog */}
      <CommissionStatusDialog
        commission={selectedCommission}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />

      {/* Delete Rule AlertDialog */}
      <AlertDialog open={!!deleteRuleTarget} onOpenChange={(open) => !open && setDeleteRuleTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Commission Rule</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this commission rule? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={async () => { if (deleteRuleTarget) await handleDeleteRule(deleteRuleTarget); setDeleteRuleTarget(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Commission AlertDialog */}
      <AlertDialog open={!!deleteCommTarget} onOpenChange={(open) => !open && setDeleteCommTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Commission</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this commission? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={async () => {
              if (deleteCommTarget && dbUser) {
                try {
                  await commissionService.delete(deleteCommTarget);
                  toast.success("Commission deleted");
                  invalidateCommissions();
                  auditLogService.logAction(dbUser.uid || dbUser.id, dbUser.name || "", "delete", "commissions", `Deleted commission ${deleteCommTarget}`).catch(() => {});
                } catch { toast.error("Failed to delete commission"); }
              }
              setDeleteCommTarget(null);
            }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
