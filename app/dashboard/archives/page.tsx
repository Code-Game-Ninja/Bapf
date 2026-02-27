"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/auth-context";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { archiveService } from "@/lib/services/campaign.service";
import { auditLogService } from "@/lib/services/audit-log.service";
import {
  useArchives,
  useArchivedPolicies,
  useCancelledPolicies,
  useExpiredPolicies,
  useArchiveStats,
  invalidateArchives,
} from "@/lib/hooks/use-campaigns";
import {
  ARCHIVE_STATUSES,
  getArchiveStatusConfig,
} from "@/lib/validations/campaign";
import {
  Archive,
  Search,
  Loader2,
  RotateCcw,
  FileX,
  Clock,
  XCircle,
  AlertTriangle,
  Hash,
} from "lucide-react";
import { Policy } from "@/lib/types";

export default function ArchivesPage() {
  const { user: dbUser } = useAuth();
  const router = useRouter();
  const isAdminOrManager =
    dbUser?.role === "admin" || dbUser?.role === "manager";
  const { data: allInactive, isLoading: loadingAll } = useArchives();
  const { data: archived, isLoading: loadingArchived } = useArchivedPolicies();
  const { data: cancelled, isLoading: loadingCancelled } =
    useCancelledPolicies();
  const { data: expired, isLoading: loadingExpired } = useExpiredPolicies();
  const { data: stats } = useArchiveStats();

  const [search, setSearch] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [tab, setTab] = useState("all");
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);

  const handleRestore = async (id: string) => {
    if (!isAdminOrManager) {
      toast.error("Only admins and managers can restore policies");
      return;
    }
    setRestoringId(id);
    try {
      await archiveService.restorePolicy(id);
      toast.success("Policy restored to active");
      invalidateArchives();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "update", "archives",
          `Restored policy ${id} to active status`
        ).catch(() => {});
      }
    } catch {
      toast.error("Failed to restore policy");
    } finally {
      setRestoringId(null);
    }
  };

  const filterPolicies = (list: Policy[] | undefined) => {
    if (!list) return [];
    if (!search) return list;
    const q = search.toLowerCase();
    return list.filter(
      (p) =>
        p.policy_number.toLowerCase().includes(q) ||
        p.customer_name.toLowerCase().includes(q) ||
        p.policy_type.toLowerCase().includes(q) ||
        (p.insurer_name || "").toLowerCase().includes(q),
    );
  };

  const currentData =
    tab === "all"
      ? allInactive
      : tab === "archived"
        ? archived
        : tab === "cancelled"
          ? cancelled
          : expired;

  const currentLoading =
    tab === "all"
      ? loadingAll
      : tab === "archived"
        ? loadingArchived
        : tab === "cancelled"
          ? loadingCancelled
          : loadingExpired;

  const filteredData = filterPolicies(currentData);

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
              Archives
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              View archived, cancelled and expired policies
            </p>
          </div>
          <ExportButton
            data={filteredData.map((p) => ({
              policy_number: p.policy_number,
              customer_name: p.customer_name,
              policy_type: p.policy_type,
              insurer_name: p.insurer_name || "",
              status: p.status,
              end_date: p.end_date?.toDate().toLocaleDateString("en-IN") || "",
            }))}
            filename="archives"
            columns={{
              policy_number: "Policy #",
              customer_name: "Customer",
              policy_type: "Type",
              insurer_name: "Insurer",
              status: "Status",
              end_date: "End Date",
            }}
          />
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="bg-card-elevated border-border-strong">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Hash className="h-4 w-4" />
                  <span className="text-xs">Total Inactive</span>
                </div>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {stats.total}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card-elevated border-border-strong">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Archive className="h-4 w-4" />
                  <span className="text-xs">Archived</span>
                </div>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {stats.archived}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card-elevated border-border-strong">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <XCircle className="h-4 w-4" />
                  <span className="text-xs">Cancelled</span>
                </div>
                <p className="text-2xl font-bold text-red-400 mt-1">
                  {stats.cancelled}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card-elevated border-border-strong">
              <CardContent className="pt-4 pb-3 px-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-xs">Expired</span>
                </div>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  {stats.expired}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tabs + Search */}
        <Tabs value={tab} onValueChange={setTab} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <TabsList className="bg-card-elevated border border-border-strong">
              <TabsTrigger
                value="all"
                className="data-[state=active]:bg-skeleton data-[state=active]:text-foreground text-muted-foreground"
              >
                All ({stats?.total || 0})
              </TabsTrigger>
              <TabsTrigger
                value="archived"
                className="data-[state=active]:bg-skeleton data-[state=active]:text-foreground text-muted-foreground"
              >
                Archived ({stats?.archived || 0})
              </TabsTrigger>
              <TabsTrigger
                value="cancelled"
                className="data-[state=active]:bg-skeleton data-[state=active]:text-foreground text-muted-foreground"
              >
                Cancelled ({stats?.cancelled || 0})
              </TabsTrigger>
              <TabsTrigger
                value="expired"
                className="data-[state=active]:bg-skeleton data-[state=active]:text-foreground text-muted-foreground"
              >
                Expired ({stats?.expired || 0})
              </TabsTrigger>
            </TabsList>

            <div className="relative w-full sm:w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search policies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 bg-background border-border-strong text-foreground"
              />
            </div>
          </div>

          {/* Content (same table for all tabs) */}
          {["all", "archived", "cancelled", "expired"].map((t) => (
            <TabsContent key={t} value={t}>
              <PolicyArchiveTable
                policies={filteredData}
                isLoading={currentLoading}
                onRestore={setRestoreTarget}
                restoringId={restoringId}
                isAdminOrManager={isAdminOrManager}
                onRowClick={(id) => router.push(`/dashboard/policies/${id}`)}
              />
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Restore Confirmation Dialog */}
      <AlertDialog
        open={!!restoreTarget}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
      >
        <AlertDialogContent className="bg-card-elevated border-border-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">
              Restore Policy
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to restore this policy to active status?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border-strong text-foreground">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => {
                if (restoreTarget) handleRestore(restoreTarget);
                setRestoreTarget(null);
              }}
            >
              Restore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ---- Archive Table ----

function PolicyArchiveTable({
  policies,
  isLoading,
  onRestore,
  restoringId,
  isAdminOrManager,
  onRowClick,
}: {
  policies: Policy[];
  isLoading: boolean;
  onRestore: (id: string) => void;
  restoringId: string | null;
  isAdminOrManager: boolean;
  onRowClick: (id: string) => void;
}) {
  if (isLoading) {
    return (
      <Card className="bg-card-elevated border-border-strong">
        <CardContent className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (policies.length === 0) {
    return (
      <Card className="bg-card-elevated border-border-strong">
        <CardContent className="text-center py-16">
          <FileX className="h-10 w-10 mx-auto text-border-strong mb-3" />
          <p className="text-muted-foreground text-sm">No policies found</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border-strong hover:bg-transparent">
              <TableHead className="text-muted-foreground">Policy #</TableHead>
              <TableHead className="text-muted-foreground">Customer</TableHead>
              <TableHead className="text-muted-foreground">Type</TableHead>
              <TableHead className="text-muted-foreground">Insurer</TableHead>
              <TableHead className="text-muted-foreground">Status</TableHead>
              <TableHead className="text-muted-foreground">End Date</TableHead>
              {isAdminOrManager && (
                <TableHead className="text-muted-foreground text-right">
                  Action
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {policies.map((p) => {
              const stCfg = getArchiveStatusConfig(p.status);
              return (
                <TableRow
                  key={p.id}
                  className="border-border-strong hover:bg-muted cursor-pointer"
                  onClick={() => onRowClick(p.id)}
                >
                  <TableCell className="text-foreground font-medium font-mono text-sm">
                    {p.policy_number}
                  </TableCell>
                  <TableCell className="text-foreground">
                    {p.customer_name}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="border-border-strong text-foreground"
                    >
                      {p.policy_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.insurer_name || "—"}
                  </TableCell>
                  <TableCell>
                    {stCfg ? (
                      <Badge
                        style={{
                          backgroundColor: stCfg.color + "20",
                          color: stCfg.color,
                          borderColor: stCfg.color + "40",
                        }}
                        variant="outline"
                      >
                        {stCfg.label}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-border-strong text-foreground"
                      >
                        {p.status}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {p.end_date
                      ? p.end_date.toDate().toLocaleDateString("en-IN")
                      : "—"}
                  </TableCell>
                  {isAdminOrManager && (
                    <TableCell className="text-right">
                      {(p.status === "archived" ||
                        p.status === "cancelled") && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-primary hover:text-primary/90 hover:bg-primary/10"
                          disabled={restoringId === p.id}
                          onClick={(e) => { e.stopPropagation(); onRestore(p.id); }}
                        >
                          {restoringId === p.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          )}
                          Restore
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
