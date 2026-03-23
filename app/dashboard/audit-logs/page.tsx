"use client";

import { useState } from "react";
import { useAuth } from "@/lib/context/auth-context";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useAuditLogs,
  useAuditStats,
} from "@/lib/hooks/use-audit-logs";
import {
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  getActionConfig,
  getModuleLabel,
} from "@/lib/validations/audit-log";
import {
  ActionBadge,
  ActionIcon,
  ModuleBadge,
  LogTimestamp,
} from "@/components/audit-logs/audit-log-badges";
import { ExportButton } from "@/components/global";
import {
  Shield,
  Search,
  Loader2,
  Activity,
  Clock,
  Users,
  FileText,
  Eye,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { AuditLog } from "@/lib/types";

export default function AuditLogsPage() {
  const { role } = useAuth();
  const isAdminOrManager = role === "admin" || role === "manager";

  const { data: logs, isLoading } = useAuditLogs();
  const { data: stats } = useAuditStats();

  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const PAGE_SIZE = 20;

  if (!isAdminOrManager) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin or Manager access required</p>
      </div>
    );
  }

  // Filter
  const filtered = (logs || []).filter((log) => {
    const details = log.details || "";
    const matchesSearch =
      !search ||
      (log.user_name || "").toLowerCase().includes(search.toLowerCase()) ||
      details.toLowerCase().includes(search.toLowerCase()) ||
      log.module.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase());

    const matchesAction =
      actionFilter === "all" || log.action === actionFilter;

    const matchesModule =
      moduleFilter === "all" || log.module === moduleFilter;

    const matchesDate = (() => {
      if (!dateFrom && !dateTo) return true;
      if (!log.createdAt) return false;
      const logDate = new Date(log.createdAt);
      if (dateFrom && logDate < new Date(dateFrom)) return false;
      if (dateTo) {
        const endDate = new Date(dateTo);
        endDate.setHours(23, 59, 59, 999);
        if (logDate > endDate) return false;
      }
      return true;
    })();

    return matchesSearch && matchesAction && matchesModule && matchesDate;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page on filter change
  const handleFilterChange = (setter: (v: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  // Export data
  const exportColumns = {
    timestamp: "Timestamp",
    user_name: "User",
    action: "Action",
    module: "Module",
    details: "Details",
  };
  const exportData = filtered.map((log) => ({
    timestamp: log.createdAt ? new Date(log.createdAt).toLocaleString("en-IN") : "",
    user_name: log.user_name || log.user_id,
    action: log.action,
    module: log.module,
    details: log.details || "",
  }));

  // Top actors from stats
  const topModules = stats
    ? Object.entries(stats.byModule)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
          Audit Logs
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Immutable activity trail — all system actions are recorded
        </p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Activity className="h-4 w-4" />
                <span className="text-xs">Total Logs</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-1">
                {stats.total}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span className="text-xs">Today</span>
              </div>
              <p className="text-2xl font-bold text-primary mt-1">
                {stats.todayCount}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <FileText className="h-4 w-4" />
                <span className="text-xs">Actions</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-1">
                {Object.keys(stats.byAction).length}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Users className="h-4 w-4" />
                <span className="text-xs">Top Module</span>
              </div>
              <p className="text-lg font-bold text-foreground mt-1 truncate">
                {topModules[0] ? getModuleLabel(topModules[0][0]) : "—"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Action breakdown */}
      {stats && Object.keys(stats.byAction).length > 0 && (
        <Card className="bg-card-elevated border-border-strong">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-sm">Action Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {Object.entries(stats.byAction)
                .sort(([, a], [, b]) => b - a)
                .map(([action, count]) => {
                  const cfg = getActionConfig(action);
                  return (
                    <div
                      key={action}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-strong bg-background"
                    >
                      <ActionIcon action={action} className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-foreground text-sm truncate">
                        {cfg?.label || action}
                      </span>
                      <Badge
                        variant="secondary"
                        className="h-5 text-xs bg-skeleton text-foreground ml-auto shrink-0"
                      >
                        {count}
                      </Badge>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3">
        {/* Search + Action Filter + Module Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by user, details, module..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-10 bg-background border-border-strong text-foreground"
            />
          </div>
          <Select value={actionFilter} onValueChange={(v) => handleFilterChange(setActionFilter, v)}>
            <SelectTrigger className="w-full bg-background border-border-strong text-foreground">
              <SelectValue placeholder="All Actions" />
            </SelectTrigger>
            <SelectContent className="bg-card-elevated border-border-strong">
              <SelectItem value="all" className="text-foreground">
                All Actions
              </SelectItem>
              {AUDIT_ACTIONS.map((a) => (
                <SelectItem
                  key={a.value}
                  value={a.value}
                  className="text-foreground"
                >
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={moduleFilter} onValueChange={(v) => handleFilterChange(setModuleFilter, v)}>
            <SelectTrigger className="w-full bg-background border-border-strong text-foreground">
              <SelectValue placeholder="All Modules" />
            </SelectTrigger>
            <SelectContent className="bg-card-elevated border-border-strong">
              <SelectItem value="all" className="text-foreground">
                All Modules
              </SelectItem>
              {AUDIT_MODULES.map((m) => (
                <SelectItem
                  key={m.value}
                  value={m.value}
                  className="text-foreground"
                >
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {/* Date Range + Export */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <CalendarDays className="h-4 w-4 text-muted-foreground hidden sm:block" />
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="flex-1 sm:flex-none sm:w-[140px] bg-background border-border-strong text-foreground text-sm"
              placeholder="From"
            />
            <span className="text-muted-foreground text-sm">to</span>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="flex-1 sm:flex-none sm:w-[140px] bg-background border-border-strong text-foreground text-sm"
              placeholder="To"
            />
            {(dateFrom || dateTo) && (
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => { setDateFrom(""); setDateTo(""); setPage(1); }}>
                Clear
              </Button>
            )}
          </div>
          <ExportButton data={exportData} columns={exportColumns} filename="audit-logs" />
        </div>
      </div>

      {/* Results count */}
      <p className="text-muted-foreground text-sm">
        Showing {Math.min((page - 1) * PAGE_SIZE + 1, filtered.length)}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} logs
        {filtered.length !== (logs || []).length && ` (${(logs || []).length} total)`}
      </p>

      {/* Logs Table */}
      <Card className="bg-card-elevated border-border-strong">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !filtered.length ? (
            <div className="text-center py-16">
              <Shield className="h-12 w-12 text-border-strong mx-auto mb-3" />
              <p className="text-muted-foreground">No audit logs found</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border-strong">
                      <TableHead className="text-muted-foreground w-[50px]" />
                      <TableHead className="text-muted-foreground">Timestamp</TableHead>
                      <TableHead className="text-muted-foreground">User</TableHead>
                      <TableHead className="text-muted-foreground">Action</TableHead>
                      <TableHead className="text-muted-foreground">Module</TableHead>
                      <TableHead className="text-muted-foreground">Details</TableHead>
                      <TableHead className="text-muted-foreground w-[50px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginated.map((log) => (
                      <TableRow key={log.id} className="border-border-strong hover:bg-background">
                        <TableCell>
                          <ActionIcon action={log.action} />
                        </TableCell>
                        <TableCell>
                          {log.createdAt && (
                            <LogTimestamp timestamp={log.createdAt} />
                          )}
                        </TableCell>
                        <TableCell className="text-foreground text-sm font-medium">
                          {log.user_name || log.user_id}
                        </TableCell>
                        <TableCell>
                          <ActionBadge action={log.action} />
                        </TableCell>
                        <TableCell>
                          <ModuleBadge module={log.module} />
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm max-w-[300px] truncate">
                          {log.details || "-"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            aria-label="View log details"
                            onClick={() => setSelectedLog(log)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-border-strong">
                {paginated.map((log) => (
                  <div key={log.id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ActionIcon action={log.action} />
                        <ActionBadge action={log.action} />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => setSelectedLog(log)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">User</span>
                        <span className="text-foreground font-medium truncate max-w-[60%]">
                          {log.user_name || log.user_id}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Module</span>
                        <ModuleBadge module={log.module} />
                      </div>
                      {log.createdAt && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Time</span>
                          <LogTimestamp timestamp={log.createdAt} />
                        </div>
                      )}
                    </div>
                    {log.details && (
                      <p className="text-xs text-muted-foreground line-clamp-2 pt-2 border-t border-border-strong/50">
                        {log.details}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="border-border-strong text-foreground"
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="border-border-strong text-foreground"
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedLog}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent className="bg-card-elevated border-border-strong max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Log Details
            </DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <DetailRow label="Record ID" value={selectedLog.id} mono />
              <DetailRow
                label="Timestamp"
                value={
                  selectedLog.createdAt
                    ? new Date(selectedLog.createdAt).toLocaleString("en-IN")
                    : "—"
                }
              />
              <DetailRow
                label="User"
                value={selectedLog.user_name || selectedLog.user_id}
              />
              <DetailRow label="User ID" value={selectedLog.user_id} mono />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Action</span>
                <ActionBadge action={selectedLog.action} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">Module</span>
                <ModuleBadge module={selectedLog.module} />
              </div>
              <div>
                <span className="text-sm text-muted-foreground block mb-1">Details</span>
                <div className="bg-background border border-border-strong rounded-lg p-3 text-sm text-foreground whitespace-pre-wrap break-words font-mono">
                  {selectedLog.details || "-"}
                </div>
              </div>
              {selectedLog.ip_address && (
                <DetailRow label="IP Address" value={selectedLog.ip_address} mono />
              )}
              {selectedLog.pdfUploaded && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">PDF Upload</span>
                  <Badge className="bg-green-500/15 text-green-400 border-green-500/40">
                    Yes
                  </Badge>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Helper ----

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span
        className={`text-sm text-foreground text-right truncate ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
