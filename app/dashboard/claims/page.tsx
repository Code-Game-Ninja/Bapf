"use client";

import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search, Plus, ShieldAlert, Eye, MoreHorizontal, Loader2, X,
  FileUp, DollarSign, Clock, AlertTriangle, CheckCircle2, ChevronsUpDown, Check,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

import { useAuth } from "@/lib/context/auth-context";
import { useClaims, useClaimStats } from "@/lib/hooks/use-claims";
import { claimService } from "@/lib/services/claim.service";
import { useSettings } from "@/lib/hooks/use-settings";
import { MiniStat } from "@/components/dashboard/mini-stat";
import type { Claim, ClaimStatus, ClaimType } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { formatCurrency, cn } from "@/lib/utils";
import { useCustomers } from "@/lib/hooks/use-customers";
import { usePolicies } from "@/lib/hooks/use-policies";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STATUS_CONFIG: Record<ClaimStatus, { label: string; color: string }> = {
  registered: { label: "Registered", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  documents_pending: { label: "Docs Pending", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  under_review: { label: "Under Review", color: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" },
  surveyor_appointed: { label: "Surveyor", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  assessment_done: { label: "Assessment Done", color: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20" },
  approved: { label: "Approved", color: "bg-green-500/10 text-green-400 border-green-500/20" },
  settled: { label: "Settled", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  rejected: { label: "Rejected", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  withdrawn: { label: "Withdrawn", color: "bg-gray-500/10 text-gray-400 border-gray-500/20" },
  closed: { label: "Closed", color: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
};

const CLAIM_TYPES: { value: ClaimType; label: string }[] = [
  { value: "own_damage", label: "Own Damage" }, { value: "third_party", label: "Third Party" },
  { value: "death", label: "Death" }, { value: "health", label: "Health" },
  { value: "fire", label: "Fire" }, { value: "theft", label: "Theft" },
  { value: "natural_disaster", label: "Natural Disaster" }, { value: "accident", label: "Accident" },
  { value: "liability", label: "Liability" }, { value: "other", label: "Other" },
];

const PAGE_SIZE = 20;

export default function ClaimsPage() {
  const router = useRouter();
  const { user, role } = useAuth();
  const { data: claims, isLoading, mutate } = useClaims();
  const { data: stats } = useClaimStats();
  const { data: settings } = useSettings();
  const isMobile = useIsMobile();
  const { data: customers } = useCustomers();
  const { data: policies } = usePolicies();

  // Derive SLA days from settings
  const slaDays = useMemo(() => {
    const m: Record<string, string> = {};
    for (const s of settings || []) m[s.key] = String(s.value ?? "");
    return parseInt(m["claim_sla_days"] || "14", 10);
  }, [settings]);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Customer and Policy selector states
  const [customerOpen, setCustomerOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedPolicy, setSelectedPolicy] = useState<any>(null);

  const [formData, setFormData] = useState({
    policy_number: "", customer_name: "", claim_type: "other" as ClaimType,
    claim_amount: "", incident_date: "", incident_description: "",
    incident_location: "", insurer_name: "", hospital_name: "", department: "", remarks: "",
  });

  const isAdmin = role === "admin" || role === "manager";

  // Filter policies by selected customer
  const customerPolicies = useMemo(() => {
    if (!selectedCustomer || !policies) return [];
    return policies.filter(p => p.customer_id === selectedCustomer.id && p.status === "active");
  }, [selectedCustomer, policies]);

  // Auto-fill when customer selected
  useEffect(() => {
    if (selectedCustomer) {
      setFormData(prev => ({
        ...prev,
        customer_name: selectedCustomer.name,
      }));
      setSelectedPolicy(null); // Reset policy when customer changes
    }
  }, [selectedCustomer]);

  // Auto-fill when policy selected
  useEffect(() => {
    if (selectedPolicy) {
      setFormData(prev => ({
        ...prev,
        policy_number: selectedPolicy.policy_number || "",
        insurer_name: selectedPolicy.insurer_name || "",
      }));
    }
  }, [selectedPolicy]);

  const filtered = useMemo(() => {
    if (!claims) return [];
    return claims.filter((c) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!c.customer_name.toLowerCase().includes(q) &&
            !c.claim_number.toLowerCase().includes(q) &&
            !(c.policy_number?.toLowerCase() || "").includes(q)) return false;
      }
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (typeFilter !== "all" && c.claim_type !== typeFilter) return false;
      return true;
    });
  }, [claims, searchQuery, statusFilter, typeFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleCreate = async () => {
    if (!user || !formData.customer_name || !formData.claim_amount) return;
    setSaving(true);
    try {
      await claimService.create({
        ...formData,
        claim_amount: parseFloat(formData.claim_amount),
        customer_id: user.id, // Will need actual customer_id
        policy_id: user.id, // Will need actual policy_id
        assigned_to: user.id,
        assigned_to_name: user.name,
        created_by: user.id,
      });
      toast.success("Claim registered");
      setFormOpen(false);
      mutate();
    } catch {
      toast.error("Failed to register claim");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Claims</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} claim{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="gap-2"><Plus className="w-4 h-4" /> Register Claim</Button>
      </div>

      {/* Stats */}
      {stats && isAdmin && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat icon={ShieldAlert} label="Total Claims" value={stats.totalClaims} color="text-blue-400" />
          <MiniStat icon={Clock} label="Pending" value={stats.pendingClaims} color="text-amber-400" />
          <MiniStat icon={CheckCircle2} label="Settled" value={stats.settledClaims} color="text-green-400" />
          <MiniStat icon={DollarSign} label="Claim Ratio" value={`${stats.claimRatio}%`} color="text-red-400" />
        </div>
      )}

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search claim #, customer, policy..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {CLAIM_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><ShieldAlert className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">{searchQuery ? "No claims match your filters." : "No claims registered yet."}</p>
        </div>
      ) : isMobile ? (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-3">
          {paginated.map((c) => (
            <motion.div key={c.id} variants={staggerItem} className="bg-card border border-border rounded-xl p-4 space-y-3 cursor-pointer hover:border-primary/30" onClick={() => router.push(`/dashboard/claims/${c.id}`)}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-cabin font-bold">{c.customer_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{c.claim_number}</p>
                </div>
                <div className="flex flex-col gap-1 items-end">
                  <Badge variant="outline" className={STATUS_CONFIG[c.status]?.color}>{STATUS_CONFIG[c.status]?.label}</Badge>
                  {claimService.isOverSLA(c, slaDays) && (
                    <Badge variant="outline" className="text-[10px] bg-orange-500/10 text-orange-400 border-orange-500/20">SLA Breach</Badge>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                <span className="capitalize">{c.claim_type.replace(/_/g, " ")}</span>
                <span className="text-primary font-medium">{formatCurrency(c.claim_amount)}</span>
                {c.insurer_name && <span>{c.insurer_name}</span>}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[110px]">Claim #</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Policy #</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Type</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Amount</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Settled</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Date</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((c) => (
                <TableRow key={c.id} className="cursor-pointer hover:bg-muted/30" onClick={() => router.push(`/dashboard/claims/${c.id}`)}>
                  <TableCell className="font-mono text-xs text-primary">{c.claim_number}</TableCell>
                  <TableCell className="font-medium">{c.customer_name}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{c.policy_number || "—"}</TableCell>
                  <TableCell className="capitalize text-muted-foreground">{c.claim_type.replace(/_/g, " ")}</TableCell>
                  <TableCell className="text-right">{formatCurrency(c.claim_amount)}</TableCell>
                  <TableCell className="text-right">{c.settled_amount ? formatCurrency(c.settled_amount) : "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className={`text-xs ${STATUS_CONFIG[c.status]?.color}`}>{STATUS_CONFIG[c.status]?.label}</Badge>
                      {claimService.isOverSLA(c, slaDays) && (
                        <Badge variant="outline" className="text-[10px] bg-orange-500/10 text-orange-400 border-orange-500/20">SLA Breach</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">{format(new Date(c.claim_date), "dd MMM yyyy")}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/claims/${c.id}`); }}><Eye className="w-4 h-4 mr-2" /> View Details</DropdownMenuItem>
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
          <p className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Create Claim Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-cabin uppercase tracking-wider">Register Claim</DialogTitle>
            <DialogDescription>Select customer and policy, then enter claim details</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Customer Selector */}
            <div className="space-y-2 col-span-full">
              <Label>Select Customer *</Label>
              <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" aria-expanded={customerOpen} className="w-full justify-between">
                    {selectedCustomer ? `${selectedCustomer.name} - ${selectedCustomer.phone}` : "Search customer..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search customer..." />
                    <CommandList className="max-h-[300px]">
                      <CommandEmpty>No customer found.</CommandEmpty>
                      <CommandGroup>
                        {customers?.map((customer) => (
                          <CommandItem
                            key={customer.id}
                            value={`${customer.name} ${customer.phone} ${customer.email}`}
                            onSelect={() => {
                              setSelectedCustomer(customer);
                              setCustomerOpen(false);
                            }}
                          >
                            <Check className={cn("mr-2 h-4 w-4", selectedCustomer?.id === customer.id ? "opacity-100" : "opacity-0")} />
                            <div className="flex flex-col">
                              <span className="font-medium">{customer.name}</span>
                              <span className="text-xs text-muted-foreground">{customer.phone} • {customer.email}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Policy Selector - Only show when customer selected */}
            {selectedCustomer && customerPolicies.length > 0 && (
              <div className="space-y-2 col-span-full">
                <Label>Select Policy (Optional)</Label>
                <Popover open={policyOpen} onOpenChange={setPolicyOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" aria-expanded={policyOpen} className="w-full justify-between">
                      {selectedPolicy ? `${selectedPolicy.policyNumber} - ${selectedPolicy.policyType}` : "Search policy..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search policy..." />
                      <CommandList className="max-h-[300px]">
                        <CommandEmpty>No policy found.</CommandEmpty>
                        <CommandGroup>
                          {customerPolicies.map((policy) => (
                            <CommandItem
                              key={policy.id}
                              value={`${policy.policy_number} ${policy.policy_type} ${policy.insurer_name}`}
                              onSelect={() => {
                                setSelectedPolicy(policy);
                                setPolicyOpen(false);
                              }}
                            >
                              <Check className={cn("mr-2 h-4 w-4", selectedPolicy?.id === policy.id ? "opacity-100" : "opacity-0")} />
                              <div className="flex flex-col">
                                <span className="font-medium">{policy.policy_number}</span>
                                <span className="text-xs text-muted-foreground">{policy.policy_type} • {policy.insurer_name}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            )}

            <div className="space-y-2"><Label>Customer Name *</Label><Input value={formData.customer_name} onChange={e => setFormData(d => ({ ...d, customer_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Policy Number</Label><Input value={formData.policy_number} onChange={e => setFormData(d => ({ ...d, policy_number: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Claim Type *</Label>
              <Select value={formData.claim_type} onValueChange={v => setFormData(d => ({ ...d, claim_type: v as ClaimType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CLAIM_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Claim Amount *</Label><Input type="number" value={formData.claim_amount} onChange={e => setFormData(d => ({ ...d, claim_amount: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Incident Date</Label><Input type="date" value={formData.incident_date} onChange={e => setFormData(d => ({ ...d, incident_date: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Insurer</Label><Input value={formData.insurer_name} onChange={e => setFormData(d => ({ ...d, insurer_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Hospital Name</Label><Input value={formData.hospital_name} onChange={e => setFormData(d => ({ ...d, hospital_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Department</Label><Input value={formData.department} onChange={e => setFormData(d => ({ ...d, department: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Incident Location</Label><Input value={formData.incident_location} onChange={e => setFormData(d => ({ ...d, incident_location: e.target.value }))} /></div>
            <div className="space-y-2 col-span-full"><Label>Incident Description</Label><Textarea value={formData.incident_description} onChange={e => setFormData(d => ({ ...d, incident_description: e.target.value }))} /></div>
            <div className="space-y-2 col-span-full"><Label>Remarks</Label><Textarea value={formData.remarks} onChange={e => setFormData(d => ({ ...d, remarks: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !formData.customer_name || !formData.claim_amount}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Register Claim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
