"use client";

import { useState, useMemo, useEffect } from "react";
import { Search, Plus, FileCheck, CheckCircle, XCircle, MoreHorizontal, Loader2, X, Eye, ChevronsUpDown, Check } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuth } from "@/lib/context/auth-context";
import { useEndorsements } from "@/lib/hooks/use-endorsements";
import { endorsementService } from "@/lib/services/endorsement.service";
import type { Endorsement, EndorsementStatus } from "@/lib/types";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { formatCurrency, cn } from "@/lib/utils";
import { usePolicies } from "@/lib/hooks/use-policies";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STATUS_CONFIG: Record<EndorsementStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  approved: { label: "Approved", color: "bg-green-500/10 text-green-400 border-green-500/20" },
  rejected: { label: "Rejected", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  processed: { label: "Processed", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
};

const TYPES = ["name_change", "address_change", "sum_insured_change", "nominee_change", "coverage_change", "vehicle_change", "addition", "deletion", "other"];

const PAGE_SIZE = 20;

export default function EndorsementsPage() {
  const { user, role } = useAuth();
  const { data: endorsements, isLoading, mutate } = useEndorsements();
  const isMobile = useIsMobile();
  const { data: policies } = usePolicies();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ customer_name: "", policy_number: "", endorsement_type: "other", changes: "", premium_difference: "", remarks: "" });
  const isAdmin = role === "admin" || role === "manager";

  // Policy selector state
  const [policyOpen, setPolicyOpen] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<any>(null);

  // Filter active policies only
  const activePolicies = useMemo(() => {
    if (!policies) return [];
    return policies.filter(p => p.status === "active");
  }, [policies]);

  // Auto-fill when policy selected
  useEffect(() => {
    if (selectedPolicy) {
      setFormData(prev => ({
        ...prev,
        policy_number: selectedPolicy.policy_number || "",
        customer_name: selectedPolicy.customer_name || "",
      }));
    }
  }, [selectedPolicy]);

  const filtered = useMemo(() => {
    if (!endorsements) return [];
    return endorsements.filter(e => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!(e.customer_name?.toLowerCase() || "").includes(q) && !(e.endorsement_number?.toLowerCase() || "").includes(q) && !(e.policy_number?.toLowerCase() || "").includes(q)) return false;
      }
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      return true;
    });
  }, [endorsements, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleCreate = async () => {
    if (!user || !formData.customer_name) return;
    setSaving(true);
    try {
      await endorsementService.create({
        ...formData,
        premium_difference: formData.premium_difference ? parseFloat(formData.premium_difference) : undefined,
        created_by: user.id,
      } as Partial<Endorsement>);
      toast.success("Endorsement created");
      setFormOpen(false);
      mutate();
    } catch { toast.error("Failed"); }
    finally { setSaving(false); }
  };

  const handleApprove = async (id: string) => {
    if (!user) return;
    try { await endorsementService.approve(id, user.id); toast.success("Endorsed approved"); mutate(); }
    catch { toast.error("Failed"); }
  };

  const handleReject = async (id: string) => {
    if (!user) return;
    try { await endorsementService.reject(id, user.id, "Rejected by manager"); toast.success("Endorsement rejected"); mutate(); }
    catch { toast.error("Failed"); }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Endorsements</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} endorsement{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="gap-2"><Plus className="w-4 h-4" /> New Endorsement</Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search..." value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([v,c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><FileCheck className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">No endorsements found.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="font-cabin uppercase tracking-wider text-xs w-[110px]">Endo #</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Policy #</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Type</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Premium Diff</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Date</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs w-[60px]"></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {paginated.map(e => (
                <TableRow key={e.id} className="hover:bg-muted/30">
                  <TableCell className="font-mono text-xs text-primary">{e.endorsement_number}</TableCell>
                  <TableCell className="font-medium">{e.customer_name}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{e.policy_number || "—"}</TableCell>
                  <TableCell className="capitalize text-muted-foreground">{(e.endorsement_type || "").replace(/_/g, " ")}</TableCell>
                  <TableCell className="text-right">{e.premium_difference ? formatCurrency(e.premium_difference) : "—"}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-xs ${STATUS_CONFIG[e.status]?.color}`}>{STATUS_CONFIG[e.status]?.label}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{format(new Date(e.createdAt), "dd MMM yyyy")}</TableCell>
                  <TableCell>
                    {isAdmin && e.status === "pending" && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleApprove(e.id)}><CheckCircle className="w-4 h-4 mr-2 text-green-400" /> Approve</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleReject(e.id)}><XCircle className="w-4 h-4 mr-2 text-red-400" /> Reject</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p-1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p+1)}>Next</Button>
          </div>
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="font-cabin uppercase tracking-wider">New Endorsement</DialogTitle><DialogDescription>Select policy and request changes</DialogDescription></DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Policy Selector */}
            <div className="space-y-2 col-span-full">
              <Label>Select Policy *</Label>
              <Popover open={policyOpen} onOpenChange={setPolicyOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" aria-expanded={policyOpen} className="w-full justify-between">
                    {selectedPolicy ? `${selectedPolicy.policy_number} - ${selectedPolicy.customer_name}` : "Search policy..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search policy..." />
                    <CommandList className="max-h-[300px]">
                      <CommandEmpty>No active policy found.</CommandEmpty>
                      <CommandGroup>
                        {activePolicies?.map((policy) => (
                          <CommandItem
                            key={policy.id}
                            value={`${policy.policy_number} ${policy.customer_name} ${policy.policy_type}`}
                            onSelect={() => {
                              setSelectedPolicy(policy);
                              setPolicyOpen(false);
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", selectedPolicy?.id === policy.id ? "opacity-100" : "opacity-0")} />
                            <div className="flex flex-col">
                              <span className="font-medium">{policy.policy_number}</span>
                              <span className="text-xs text-muted-foreground">{policy.customer_name} • {policy.policy_type}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2"><Label>Customer Name *</Label><Input value={formData.customer_name} onChange={e => setFormData(d => ({ ...d, customer_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Policy Number</Label><Input value={formData.policy_number} onChange={e => setFormData(d => ({ ...d, policy_number: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Type</Label>
              <Select value={formData.endorsement_type} onValueChange={v => setFormData(d => ({ ...d, endorsement_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Premium Difference</Label><Input type="number" value={formData.premium_difference} onChange={e => setFormData(d => ({ ...d, premium_difference: e.target.value }))} /></div>
            <div className="space-y-2 col-span-full"><Label>Changes</Label><Textarea value={formData.changes} onChange={e => setFormData(d => ({ ...d, changes: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !formData.customer_name}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
