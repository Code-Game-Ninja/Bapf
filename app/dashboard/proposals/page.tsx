"use client";

import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search, Plus, GitBranch, Eye, Trash2, MoreHorizontal,
  Loader2, X, ArrowRight, CheckCircle2, Clock, ChevronsUpDown, Check,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

import { useAuth } from "@/lib/context/auth-context";
import { useProposals, useProposalStats } from "@/lib/hooks/use-proposals";
import { proposalService } from "@/lib/services/proposal.service";
import { useSettings } from "@/lib/hooks/use-settings";
import { useCustomers } from "@/lib/hooks/use-customers";
import { usePolicies } from "@/lib/hooks/use-policies";
import { MiniStat } from "@/components/dashboard/mini-stat";
import type { Proposal, ProposalStatus, Customer, Policy } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { formatCurrency, cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";

const STATUS_CONFIG: Record<ProposalStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: "bg-gray-500/10 text-gray-400 border-gray-500/20" },
  submitted: { label: "Submitted", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  under_review: { label: "Under Review", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  quote_received: { label: "Quote Received", color: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" },
  approved: { label: "Approved", color: "bg-green-500/10 text-green-400 border-green-500/20" },
  rejected: { label: "Rejected", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  converted: { label: "Converted", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  expired: { label: "Expired", color: "bg-orange-500/10 text-orange-400 border-orange-500/20" },
};

const PAGE_SIZE = 20;

export default function ProposalsPage() {
  const router = useRouter();
  const { user, role } = useAuth();
  const { data: proposals, isLoading, mutate } = useProposals();
  const { data: stats } = useProposalStats();
  const { data: settings } = useSettings();
  const { data: customers } = useCustomers();
  const { data: allPolicies } = usePolicies();
  const isMobile = useIsMobile();

  // Derive settings values
  const settingsMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const s of settings || []) m[s.key] = String(s.value ?? "");
    return m;
  }, [settings]);
  const proposalPrefix = settingsMap["proposal_prefix"] || "PRP";
  const validityDays = parseInt(settingsMap["proposal_validity_days"] || "30", 10);
  const policyTypesRaw = settingsMap["policy_types"] || "";
  const policyTypes = policyTypesRaw
    ? policyTypesRaw.split(",").map((t) => t.trim().toLowerCase().replace(/ /g, "_")).filter(Boolean)
    : ["motor","health","life","fire","marine","burglary","liability","workmen_compensation","car_ear","surety_bond","travel","other"];

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<Proposal | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Customer selector state
  const [customerComboOpen, setCustomerComboOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  // Policy selector state
  const [policyComboOpen, setPolicyComboOpen] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);
  const [policySearchQuery, setPolicySearchQuery] = useState("");

  // Get policies for selected customer
  const customerPolicies = useMemo(() => {
    if (!selectedCustomer || !allPolicies) return [];
    return allPolicies.filter(p => p.customer_id === selectedCustomer.id && p.status === "active");
  }, [selectedCustomer, allPolicies]);

  // Form state
  const [formData, setFormData] = useState({
    proposal_number: "", customer_name: "", customer_email: "", customer_phone: "",
    policy_type: "motor", insurer_name: "", sum_insured: "",
    premium_quoted: "", coverage_details: "", notes: "", valid_until: "",
  });
  const [saving, setSaving] = useState(false);

  const isAdmin = role === "admin" || role === "manager";

  // Auto-fill form defaults from settings when dialog opens
  useEffect(() => {
    if (!formOpen) return;
    proposalService.getNextNumber(proposalPrefix).then((num) => {
      const validUntil = proposalService.calcValidUntil(validityDays);
      setFormData((d) => ({
        ...d,
        proposal_number: num,
        valid_until: validUntil,
        policy_type: policyTypes[0] || "motor",
      }));
    });
    // Reset customer and policy selection when form opens
    setSelectedCustomer(null);
    setSelectedPolicy(null);
    setCustomerSearchQuery("");
    setPolicySearchQuery("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen]);

  // Auto-fill customer details when customer is selected
  useEffect(() => {
    if (selectedCustomer) {
      setFormData((d) => ({
        ...d,
        customer_name: selectedCustomer.name,
        customer_email: selectedCustomer.email || "",
        customer_phone: selectedCustomer.phone || "",
      }));
    }
  }, [selectedCustomer]);

  // Auto-fill policy details when policy is selected
  useEffect(() => {
    if (selectedPolicy) {
      setFormData((d) => ({
        ...d,
        policy_type: selectedPolicy.policy_type || "motor",
        insurer_name: selectedPolicy.insurer_name || "",
        sum_insured: selectedPolicy.sum_insured ? String(selectedPolicy.sum_insured) : "",
        premium_quoted: selectedPolicy.premium_amount ? String(selectedPolicy.premium_amount) : "",
        coverage_details: selectedPolicy.remark || "",
      }));
    }
  }, [selectedPolicy]);

  const filtered = useMemo(() => {
    if (!proposals) return [];
    return proposals.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!p.customer_name.toLowerCase().includes(q) &&
            !p.proposal_number.toLowerCase().includes(q) &&
            !(p.insurer_name?.toLowerCase() || "").includes(q)) return false;
      }
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
  }, [proposals, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleCreate = async () => {
    if (!user || !formData.customer_name) return;
    setSaving(true);
    try {
      await proposalService.create({
        ...formData,
        sum_insured: formData.sum_insured ? parseFloat(formData.sum_insured) : undefined,
        premium_quoted: formData.premium_quoted ? parseFloat(formData.premium_quoted) : undefined,
        assigned_to: user.id,
        assigned_to_name: user.name,
        created_by: user.id,
        created_by_name: user.name,
      });
      toast.success("Proposal created");
      setFormOpen(false);
      setFormData({ proposal_number: "", customer_name: "", customer_email: "", customer_phone: "", policy_type: policyTypes[0] || "motor", insurer_name: "", sum_insured: "", premium_quoted: "", coverage_details: "", notes: "", valid_until: "" });
      mutate();
    } catch {
      toast.error("Failed to create proposal");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await proposalService.delete(deletingItem.id);
      toast.success("Proposal deleted");
      mutate();
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleting(false);
      setDeletingItem(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">
            Proposals
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {filtered.length} proposal{filtered.length !== 1 ? "s" : ""} — Track from creation to policy conversion
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Proposal
        </Button>
      </div>

      {/* Stats */}
      {stats && isAdmin && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat icon={GitBranch} label="Total Proposals" value={stats.total} color="text-blue-400" />
          <MiniStat icon={Clock} label="Pending Review" value={(stats.byStatus["submitted"] || 0) + (stats.byStatus["under_review"] || 0)} color="text-amber-400" />
          <MiniStat icon={CheckCircle2} label="Conversion Rate" value={`${stats.conversionRate}%`} color="text-green-400" />
          <MiniStat icon={ArrowRight} label="Total Quoted" value={formatCurrency(stats.totalQuoted)} color="text-indigo-400" />
        </div>
      )}

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search name, proposal #, insurer..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.entries(STATUS_CONFIG).map(([val, cfg]) => (
              <SelectItem key={val} value={val}>{cfg.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(searchQuery || statusFilter !== "all") && (
          <Button variant="ghost" size="sm" onClick={() => { setSearchQuery(""); setStatusFilter("all"); }} className="gap-1">
            <X className="w-3.5 h-3.5" /> Clear
          </Button>
        )}
      </div>

      {/* Loading / Empty / Table */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
            <GitBranch className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-sm">
            {searchQuery || statusFilter !== "all" ? "No proposals match your filters." : "No proposals yet."}
          </p>
        </div>
      ) : isMobile ? (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-3">
          {paginated.map((p) => (
            <motion.div key={p.id} variants={staggerItem}
              className="bg-card border border-border rounded-xl p-4 space-y-3 cursor-pointer hover:border-primary/30"
              onClick={() => router.push(`/dashboard/proposals/${p.id}`)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-cabin font-bold text-foreground">{p.customer_name}</p>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{p.proposal_number}</p>
                </div>
                <Badge variant="outline" className={STATUS_CONFIG[p.status]?.color}>{STATUS_CONFIG[p.status]?.label}</Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{p.policy_type}</span>
                {p.insurer_name && <span>{p.insurer_name}</span>}
                {p.premium_quoted && <span className="text-primary">{formatCurrency(p.premium_quoted)}</span>}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[110px]">Proposal #</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Type</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Insurer</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Premium</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs">Date</TableHead>
                <TableHead className="font-cabin uppercase tracking-wider text-xs w-[80px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((p) => (
                <TableRow key={p.id} className="group cursor-pointer hover:bg-muted/30" onClick={() => router.push(`/dashboard/proposals/${p.id}`)}>
                  <TableCell className="font-mono text-xs text-primary">{p.proposal_number}</TableCell>
                  <TableCell className="font-medium">{p.customer_name}</TableCell>
                  <TableCell className="capitalize text-muted-foreground">{p.policy_type.replace(/_/g, " ")}</TableCell>
                  <TableCell className="text-muted-foreground">{p.insurer_name || "—"}</TableCell>
                  <TableCell className="text-right">{p.premium_quoted ? formatCurrency(p.premium_quoted) : "—"}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-xs ${STATUS_CONFIG[p.status]?.color}`}>{STATUS_CONFIG[p.status]?.label}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{format(new Date(p.createdAt), "dd MMM yyyy")}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/proposals/${p.id}`); }}><Eye className="w-4 h-4 mr-2" /> View</DropdownMenuItem>
                        {isAdmin && <><DropdownMenuSeparator /><DropdownMenuItem onClick={(e) => { e.stopPropagation(); setDeletingItem(p); }} className="text-red-400"><Trash2 className="w-4 h-4 mr-2" /> Delete</DropdownMenuItem></>}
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
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Create Dialog with Smart Customer & Policy Selection */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-cabin uppercase tracking-wider">New Proposal</DialogTitle>
            <DialogDescription>Fill in the proposal details</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Proposal Number */}
            <div className="space-y-2">
              <Label>Proposal Number</Label>
              <Input value={formData.proposal_number} onChange={(e) => setFormData(d => ({ ...d, proposal_number: e.target.value }))} className="font-mono text-sm" />
              <p className="text-xs text-muted-foreground">Auto-generated from prefix: <strong>{proposalPrefix}</strong></p>
            </div>

            {/* Customer Selector (Combobox) */}
            <div className="space-y-2">
              <Label>Select Customer *</Label>
              <Popover open={customerComboOpen} onOpenChange={setCustomerComboOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={customerComboOpen}
                    className="w-full justify-between font-normal"
                  >
                    {selectedCustomer ? (
                      <span className="truncate">{selectedCustomer.name}</span>
                    ) : (
                      <span className="text-muted-foreground">Search customers...</span>
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput 
                      placeholder="Search customer by name, phone, email..." 
                      value={customerSearchQuery}
                      onValueChange={setCustomerSearchQuery}
                    />
                    <CommandList className="max-h-[300px]">
                      <CommandEmpty>No customer found.</CommandEmpty>
                      <CommandGroup>
                        {customers?.slice(0, 50).map((customer) => (
                          <CommandItem
                            key={customer.id}
                            value={`${customer.name} ${customer.email || ""} ${customer.phone || ""}`}
                            onSelect={() => {
                              setSelectedCustomer(customer);
                              setSelectedPolicy(null);
                              setCustomerComboOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedCustomer?.id === customer.id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span className="font-medium">{customer.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {customer.phone || customer.email || "No contact"}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {selectedCustomer && (
                <p className="text-xs text-muted-foreground">
                  {selectedCustomer.uid} • {customerPolicies.length} active {customerPolicies.length === 1 ? "policy" : "policies"}
                </p>
              )}
            </div>

            {/* Customer Name (editable after selection) */}
            <div className="space-y-2 col-span-full">
              <Label>Customer Name *</Label>
              <Input 
                value={formData.customer_name} 
                onChange={(e) => setFormData(d => ({ ...d, customer_name: e.target.value }))}
                placeholder="Select customer or type name"
              />
            </div>

            {/* Email & Phone (auto-filled) */}
            <div className="space-y-2"><Label>Email</Label><Input type="email" value={formData.customer_email} onChange={(e) => setFormData(d => ({ ...d, customer_email: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Phone</Label><Input value={formData.customer_phone} onChange={(e) => setFormData(d => ({ ...d, customer_phone: e.target.value }))} /></div>

            {/* Policy Selector (only if customer selected and has policies) */}
            {selectedCustomer && customerPolicies.length > 0 && (
              <div className="space-y-2 col-span-full">
                <Label>Based on Existing Policy (Optional)</Label>
                <Popover open={policyComboOpen} onOpenChange={setPolicyComboOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={policyComboOpen}
                      className="w-full justify-between font-normal"
                    >
                      {selectedPolicy ? (
                        <span className="truncate">
                          {selectedPolicy.policy_number} • {selectedPolicy.policy_type?.replace(/_/g, " ")} • {selectedPolicy.insurer_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Select a policy to auto-fill details...</span>
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0" align="start">
                    <Command>
                      <CommandInput 
                        placeholder="Search policy..." 
                        value={policySearchQuery}
                        onValueChange={setPolicySearchQuery}
                      />
                      <CommandList className="max-h-[300px]">
                        <CommandEmpty>No policies found for this customer.</CommandEmpty>
                        <CommandGroup>
                          {customerPolicies.map((policy) => (
                            <CommandItem
                              key={policy.id}
                              value={`${policy.policy_number} ${policy.policy_type} ${policy.insurer_name}`}
                              onSelect={() => {
                                setSelectedPolicy(policy);
                                setPolicyComboOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedPolicy?.id === policy.id ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span className="font-medium font-mono text-xs">{policy.policy_number}</span>
                                <span className="text-xs text-muted-foreground capitalize">
                                  {policy.policy_type?.replace(/_/g, " ")} • {policy.insurer_name}
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <p className="text-xs text-muted-foreground">
                  Selecting a policy will auto-fill: policy type, insurer, sum insured, premium, coverage details
                </p>
              </div>
            )}

            {/* Policy Details (auto-filled if policy selected) */}
            <div className="space-y-2"><Label>Policy Type *</Label>
              <Select value={formData.policy_type} onValueChange={(v) => setFormData(d => ({ ...d, policy_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {policyTypes.map(t => (<SelectItem key={t} value={t} className="capitalize">{t.replace(/_/g, " ")}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Insurer</Label><Input value={formData.insurer_name} onChange={(e) => setFormData(d => ({ ...d, insurer_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Sum Insured</Label><Input type="number" value={formData.sum_insured} onChange={(e) => setFormData(d => ({ ...d, sum_insured: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Premium Quoted</Label><Input type="number" value={formData.premium_quoted} onChange={(e) => setFormData(d => ({ ...d, premium_quoted: e.target.value }))} /></div>
            <div className="space-y-2">
              <Label>Valid Until</Label>
              <Input type="date" value={formData.valid_until} onChange={(e) => setFormData(d => ({ ...d, valid_until: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Default: {validityDays} days from today</p>
            </div>
            <div className="space-y-2 col-span-full"><Label>Coverage Details</Label><Textarea value={formData.coverage_details} onChange={(e) => setFormData(d => ({ ...d, coverage_details: e.target.value }))} rows={3} /></div>
            <div className="space-y-2 col-span-full"><Label>Notes</Label><Textarea value={formData.notes} onChange={(e) => setFormData(d => ({ ...d, notes: e.target.value }))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !formData.customer_name}>
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Create Proposal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingItem} onOpenChange={() => setDeletingItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-cabin uppercase">Delete Proposal</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deletingItem?.proposal_number}</strong> — {deletingItem?.customer_name}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-red-600 hover:bg-red-700">
              {deleting && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
