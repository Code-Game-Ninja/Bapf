"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Target,
  Phone,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  UserCheck,
  Loader2,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

import { useAuth } from "@/lib/context/auth-context";
import { useLeads, invalidateLeads } from "@/lib/hooks/use-leads";
import { useActiveUsers } from "@/lib/hooks/use-settings";
import { deleteLead } from "@/lib/services/lead.service";
import { auditLogService } from "@/lib/services/audit-log.service";
import { SalesLead, LeadStatus, LeadSource, LeadPriority } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import {
  LEAD_STATUS_OPTIONS,
  LEAD_SOURCE_OPTIONS,
  LEAD_PRIORITY_OPTIONS,
} from "@/lib/validations/lead";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { LeadForm } from "@/components/sales-leads/lead-form";
import { LeadStatusBadge, LeadPriorityBadge, LeadSourceBadge } from "@/components/sales-leads/lead-status-badge";

const PAGE_SIZE = 20;

export default function SalesLeadsPage() {
  const router = useRouter();
  const { user, role } = useAuth();
  const { data: leads, isLoading } = useLeads(
    role === "employee" && user
      ? [{ field: "assigned_to", operator: "==" as const, value: user.id }]
      : undefined
  );
  const { data: users } = useActiveUsers();
  const isMobile = useIsMobile();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editLead, setEditLead] = useState<SalesLead | null>(null);
  const [deletingLead, setDeletingLead] = useState<SalesLead | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter leads
  const filtered = useMemo(() => {
    if (!leads) return [];
    return leads.filter((lead) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesSearch =
          lead.customer_name.toLowerCase().includes(q) ||
          lead.lead_number.toLowerCase().includes(q) ||
          lead.mobile.includes(q) ||
          lead.email?.toLowerCase().includes(q) ||
          lead.assigned_to_name?.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      // Status filter
      if (statusFilter !== "all" && lead.status !== statusFilter) return false;
      // Source filter
      if (sourceFilter !== "all" && lead.source !== sourceFilter) return false;
      // Priority filter
      if (priorityFilter !== "all" && lead.priority !== priorityFilter) return false;
      return true;
    });
  }, [leads, searchQuery, statusFilter, sourceFilter, priorityFilter]);

  // Pagination
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleDelete = async () => {
    if (!deletingLead || !user) return;
    setDeleting(true);
    try {
      await deleteLead(deletingLead.id, user.id);
      await auditLogService.logAction(
        user.id,
        user.name,
        "delete",
        "sales-leads",
        `Deleted lead: ${deletingLead.lead_number} — ${deletingLead.customer_name}`
      );
      toast.success("Lead deleted");
      invalidateLeads();
    } catch {
      toast.error("Failed to delete lead");
    } finally {
      setDeleting(false);
      setDeletingLead(null);
    }
  };

  const handleEdit = (lead: SalesLead) => {
    setEditLead(lead);
    setFormOpen(true);
  };

  const handleAddNew = () => {
    setEditLead(null);
    setFormOpen(true);
  };

  const canEdit = role === "admin" || role === "manager" || role === "employee";
  const canDelete = role === "admin";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">
            Sales Leads
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {filtered.length} lead{filtered.length !== 1 ? "s" : ""}{" "}
            {searchQuery && "found"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <Button onClick={handleAddNew} className="gap-2">
              <Plus className="w-4 h-4" />
              Add Lead
            </Button>
          )}
        </div>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, lead #, phone..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {LEAD_STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {LEAD_SOURCE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            {LEAD_PRIORITY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
            <Target className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-sm">
            {searchQuery || statusFilter !== "all" || sourceFilter !== "all" || priorityFilter !== "all"
              ? "No leads match your filters."
              : "No leads yet. Add your first lead!"}
          </p>
          {canEdit && !searchQuery && statusFilter === "all" && (
            <Button onClick={handleAddNew} variant="outline" className="gap-2">
              <Plus className="w-4 h-4" /> Add Lead
            </Button>
          )}
        </div>
      ) : isMobile ? (
        /* Mobile: Card view */
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-3">
          {paginated.map((lead) => (
            <motion.div
              key={lead.id}
              variants={staggerItem}
              className="bg-card border border-border rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-cabin font-bold text-foreground">{lead.customer_name}</p>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{lead.lead_number}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Lead actions">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => router.push(`/dashboard/sales-leads/${lead.id}`)}>
                      <Eye className="w-4 h-4 mr-2" /> View
                    </DropdownMenuItem>
                    {canEdit && (
                      <DropdownMenuItem onClick={() => handleEdit(lead)}>
                        <Pencil className="w-4 h-4 mr-2" /> Edit
                      </DropdownMenuItem>
                    )}
                    {canDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setDeletingLead(lead)} className="text-red-400 focus:text-red-400">
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="flex flex-wrap gap-2">
                <LeadStatusBadge status={lead.status} />
                <LeadPriorityBadge priority={lead.priority} />
                <LeadSourceBadge source={lead.source} />
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5" /> {lead.mobile}
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5" /> {lead.assigned_to_name || "Unassigned"}
                </div>
                {lead.follow_up_date && (
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-3.5 h-3.5" />
                    {format(new Date(lead.follow_up_date), "dd MMM yyyy")}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* Desktop: Table view */
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[100px]">Lead #</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Mobile</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Source</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Assigned To</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Priority</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Follow-Up</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((lead) => (
                <TableRow
                  key={lead.id}
                  className="group cursor-pointer hover:bg-muted/30"
                  onClick={() => router.push(`/dashboard/sales-leads/${lead.id}`)}
                >
                  <TableCell className="font-mono text-xs text-primary">{lead.lead_number}</TableCell>
                  <TableCell className="font-medium">{lead.customer_name}</TableCell>
                  <TableCell>{lead.mobile}</TableCell>
                  <TableCell><LeadSourceBadge source={lead.source} /></TableCell>
                  <TableCell className="text-muted-foreground">{lead.assigned_to_name || "—"}</TableCell>
                  <TableCell><LeadPriorityBadge priority={lead.priority} /></TableCell>
                  <TableCell><LeadStatusBadge status={lead.status} /></TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {lead.follow_up_date
                      ? format(new Date(lead.follow_up_date), "dd MMM yyyy")
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()} aria-label="Lead actions">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/sales-leads/${lead.id}`); }}>
                          <Eye className="w-4 h-4 mr-2" /> View
                        </DropdownMenuItem>
                        {canEdit && (
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleEdit(lead); }}>
                            <Pencil className="w-4 h-4 mr-2" /> Edit
                          </DropdownMenuItem>
                        )}
                        {canDelete && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => { e.stopPropagation(); setDeletingLead(lead); }}
                              className="text-red-400 focus:text-red-400"
                            >
                              <Trash2 className="w-4 h-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Lead form dialog */}
      <LeadForm open={formOpen} onOpenChange={setFormOpen} editData={editLead} />

      {/* Delete confirmation */}
      <AlertDialog open={!!deletingLead} onOpenChange={() => setDeletingLead(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-cabin uppercase tracking-wider">Delete Lead</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <strong>{deletingLead?.lead_number}</strong> — {deletingLead?.customer_name}?
              This action can be undone by an administrator.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-red-600 hover:bg-red-700">
              {deleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
