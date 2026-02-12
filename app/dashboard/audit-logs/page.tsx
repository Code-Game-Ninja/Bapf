"use client";

import { useState } from "react";
import { useAuth } from "@/lib/context/auth-context";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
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
} from "lucide-react";
import { AuditLog } from "@/lib/types";

export default function AuditLogsPage() {
  const { user: dbUser } = useAuth();
  const isAdmin = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: logs, isLoading } = useAuditLogs();
  const { data: stats } = useAuditStats();

  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  if (!isAdmin) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-[#333] mb-3" />
        <p className="text-[#5D5D5D]">Admin or Manager access required</p>
      </div>
    );
  }

  // Filter
  const filtered = (logs || []).filter((log) => {
    const matchesSearch =
      !search ||
      (log.user_name || "").toLowerCase().includes(search.toLowerCase()) ||
      log.details.toLowerCase().includes(search.toLowerCase()) ||
      log.module.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase());

    const matchesAction =
      actionFilter === "all" || log.action === actionFilter;

    const matchesModule =
      moduleFilter === "all" || log.module === moduleFilter;

    return matchesSearch && matchesAction && matchesModule;
  });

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
        <h1 className="text-2xl font-bold text-[#F5F4F4] font-[family-name:var(--font-cabin)]">
          Audit Logs
        </h1>
        <p className="text-[#5D5D5D] text-sm mt-1">
          Immutable activity trail — all system actions are recorded
        </p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Activity className="h-4 w-4" />
                <span className="text-xs">Total Logs</span>
              </div>
              <p className="text-2xl font-bold text-[#F5F4F4] mt-1">
                {stats.total}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Clock className="h-4 w-4" />
                <span className="text-xs">Today</span>
              </div>
              <p className="text-2xl font-bold text-[#EEAE9D] mt-1">
                {stats.todayCount}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <FileText className="h-4 w-4" />
                <span className="text-xs">Actions</span>
              </div>
              <p className="text-2xl font-bold text-[#F5F4F4] mt-1">
                {Object.keys(stats.byAction).length}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Users className="h-4 w-4" />
                <span className="text-xs">Top Module</span>
              </div>
              <p className="text-lg font-bold text-[#F5F4F4] mt-1 truncate">
                {topModules[0] ? getModuleLabel(topModules[0][0]) : "—"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Action breakdown */}
      {stats && Object.keys(stats.byAction).length > 0 && (
        <Card className="bg-[#1a1a1a] border-[#333]">
          <CardHeader className="pb-3">
            <CardTitle className="text-[#F5F4F4] text-sm">Action Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {Object.entries(stats.byAction)
                .sort(([, a], [, b]) => b - a)
                .map(([action, count]) => {
                  const cfg = getActionConfig(action);
                  return (
                    <div
                      key={action}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#333] bg-[#161616]"
                    >
                      <ActionIcon action={action} className="h-3.5 w-3.5" />
                      <span className="text-[#F5F4F4] text-sm">
                        {cfg?.label || action}
                      </span>
                      <Badge
                        variant="secondary"
                        className="h-5 text-xs bg-[#333] text-[#F5F4F4]"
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
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5D5D5D]" />
          <Input
            placeholder="Search by user, details, module..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-[#161616] border-[#333] text-[#F5F4F4]"
          />
        </div>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-[160px] bg-[#161616] border-[#333] text-[#F5F4F4]">
            <SelectValue placeholder="All Actions" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a1a1a] border-[#333]">
            <SelectItem value="all" className="text-[#F5F4F4]">
              All Actions
            </SelectItem>
            {AUDIT_ACTIONS.map((a) => (
              <SelectItem
                key={a.value}
                value={a.value}
                className="text-[#F5F4F4]"
              >
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="w-[160px] bg-[#161616] border-[#333] text-[#F5F4F4]">
            <SelectValue placeholder="All Modules" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a1a1a] border-[#333]">
            <SelectItem value="all" className="text-[#F5F4F4]">
              All Modules
            </SelectItem>
            {AUDIT_MODULES.map((m) => (
              <SelectItem
                key={m.value}
                value={m.value}
                className="text-[#F5F4F4]"
              >
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Results count */}
      <p className="text-[#5D5D5D] text-sm">
        Showing {filtered.length} of {(logs || []).length} logs
      </p>

      {/* Logs Table */}
      <Card className="bg-[#1a1a1a] border-[#333]">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-[#EEAE9D]" />
            </div>
          ) : !filtered.length ? (
            <div className="text-center py-16">
              <Shield className="h-12 w-12 text-[#333] mx-auto mb-3" />
              <p className="text-[#5D5D5D]">No audit logs found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[#333]">
                    <TableHead className="text-[#5D5D5D] w-[50px]" />
                    <TableHead className="text-[#5D5D5D]">Timestamp</TableHead>
                    <TableHead className="text-[#5D5D5D]">User</TableHead>
                    <TableHead className="text-[#5D5D5D]">Action</TableHead>
                    <TableHead className="text-[#5D5D5D]">Module</TableHead>
                    <TableHead className="text-[#5D5D5D]">Details</TableHead>
                    <TableHead className="text-[#5D5D5D] w-[50px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((log) => (
                    <TableRow key={log.id} className="border-[#333] hover:bg-[#161616]">
                      <TableCell>
                        <ActionIcon action={log.action} />
                      </TableCell>
                      <TableCell>
                        {log.createdAt && (
                          <LogTimestamp timestamp={log.createdAt} />
                        )}
                      </TableCell>
                      <TableCell className="text-[#F5F4F4] text-sm font-medium">
                        {log.user_name || log.user_id}
                      </TableCell>
                      <TableCell>
                        <ActionBadge action={log.action} />
                      </TableCell>
                      <TableCell>
                        <ModuleBadge module={log.module} />
                      </TableCell>
                      <TableCell className="text-[#5D5D5D] text-sm max-w-[300px] truncate">
                        {log.details}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-[#5D5D5D] hover:text-[#F5F4F4]"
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
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedLog}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent className="bg-[#1a1a1a] border-[#333] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#F5F4F4] flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#EEAE9D]" />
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
                    ? selectedLog.createdAt.toDate().toLocaleString("en-IN")
                    : "—"
                }
              />
              <DetailRow
                label="User"
                value={selectedLog.user_name || selectedLog.user_id}
              />
              <DetailRow label="User ID" value={selectedLog.user_id} mono />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#5D5D5D]">Action</span>
                <ActionBadge action={selectedLog.action} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[#5D5D5D]">Module</span>
                <ModuleBadge module={selectedLog.module} />
              </div>
              <div>
                <span className="text-sm text-[#5D5D5D] block mb-1">Details</span>
                <div className="bg-[#161616] border border-[#333] rounded-lg p-3 text-sm text-[#F5F4F4] whitespace-pre-wrap break-words font-mono">
                  {selectedLog.details}
                </div>
              </div>
              {selectedLog.ip_address && (
                <DetailRow label="IP Address" value={selectedLog.ip_address} mono />
              )}
              {selectedLog.pdfUploaded && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-[#5D5D5D]">PDF Upload</span>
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
      <span className="text-sm text-[#5D5D5D] shrink-0">{label}</span>
      <span
        className={`text-sm text-[#F5F4F4] text-right truncate ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
