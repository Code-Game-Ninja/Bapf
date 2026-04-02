"use client";

import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, Plus, Receipt, Eye, MoreHorizontal, Loader2, X, DollarSign, Clock, CheckCircle2, AlertTriangle, ChevronsUpDown, Check } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { useAuth } from "@/lib/context/auth-context";
import { useInvoices, useInvoiceStats } from "@/lib/hooks/use-invoices";
import { invoiceService } from "@/lib/services/invoice.service";
import { useSettings } from "@/lib/hooks/use-settings";
import { MiniStat } from "@/components/dashboard/mini-stat";
import type { Invoice, InvoiceStatus } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/helpers/animations";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { formatCurrency, cn } from "@/lib/utils";
import { useCustomers } from "@/lib/hooks/use-customers";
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

const STATUS_CONFIG: Record<InvoiceStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: "bg-gray-500/10 text-gray-400 border-gray-500/20" },
  sent: { label: "Sent", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  paid: { label: "Paid", color: "bg-green-500/10 text-green-400 border-green-500/20" },
  partially_paid: { label: "Partial", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  overdue: { label: "Overdue", color: "bg-red-500/10 text-red-400 border-red-500/20" },
  cancelled: { label: "Cancelled", color: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
  refunded: { label: "Refunded", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
};

const PAGE_SIZE = 20;

export default function InvoicesPage() {
  const router = useRouter();
  const { user, role } = useAuth();
  const { data: invoices, isLoading, mutate } = useInvoices();
  const { data: stats } = useInvoiceStats();
  const { data: settings } = useSettings();
  const isMobile = useIsMobile();
  const { data: customers } = useCustomers();

  // Derive settings values
  const settingsMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const s of settings || []) m[s.key] = String(s.value ?? "");
    return m;
  }, [settings]);
  const invoicePrefix = settingsMap["invoice_prefix"] || "INV";
  const dueDays = parseInt(settingsMap["default_invoice_due_days"] || "15", 10);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ invoice_number: "", customer_name: "", subtotal: "", tax_rate: "18", due_date: "", notes: "", terms: "" });
  const isAdmin = role === "admin" || role === "manager";

  // Customer selector state
  const [customerOpen, setCustomerOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  // Auto-fill customer name when selected
  useEffect(() => {
    if (selectedCustomer) {
      setFormData(prev => ({
        ...prev,
        customer_name: selectedCustomer.name,
      }));
    }
  }, [selectedCustomer]);

  // Auto-fill invoice_number + due_date when dialog opens
  useEffect(() => {
    if (!formOpen) return;
    invoiceService.getNextNumber(invoicePrefix).then((num) => {
      const dueDate = invoiceService.calcDueDate(dueDays);
      setFormData((d) => ({ ...d, invoice_number: num, due_date: dueDate }));
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen]);

  const filtered = useMemo(() => {
    if (!invoices) return [];
    return invoices.filter((inv) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!inv.customer_name.toLowerCase().includes(q) && !inv.invoice_number.toLowerCase().includes(q)) return false;
      }
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      return true;
    });
  }, [invoices, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleCreate = async () => {
    if (!user || !formData.customer_name || !formData.subtotal) return;
    setSaving(true);
    try {
      await invoiceService.create({
        invoice_number: formData.invoice_number || undefined,
        customer_name: formData.customer_name,
        subtotal: parseFloat(formData.subtotal),
        tax_rate: parseFloat(formData.tax_rate || "18"),
        due_date: formData.due_date || undefined,
        notes: formData.notes || undefined,
        terms: formData.terms || undefined,
        created_by: user.id,
      });
      toast.success("Invoice created");
      setFormOpen(false);
      setFormData({ invoice_number: "", customer_name: "", subtotal: "", tax_rate: "18", due_date: "", notes: "", terms: "" });
      mutate();
    } catch { toast.error("Failed to create invoice"); }
    finally { setSaving(false); }
  };

  const handleMarkPaid = async (inv: Invoice) => {
    try {
      await invoiceService.markAsPaid(inv.id);
      toast.success("Invoice marked as paid");
      mutate();
    } catch { toast.error("Failed to update"); }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Invoices</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} invoice{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && <Button onClick={() => setFormOpen(true)} className="gap-2"><Plus className="w-4 h-4" /> New Invoice</Button>}
      </div>

      {stats && isAdmin && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MiniStat icon={Receipt} label="Total Invoices" value={stats.total} color="text-blue-400" />
          <MiniStat icon={DollarSign} label="Total Amount" value={formatCurrency(stats.totalAmount)} color="text-indigo-400" />
          <MiniStat icon={CheckCircle2} label="Paid" value={formatCurrency(stats.paidAmount)} color="text-green-400" />
          <MiniStat icon={AlertTriangle} label="Pending" value={formatCurrency(stats.pendingAmount)} color="text-red-400" />
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search invoice #, customer..." value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="w-full sm:w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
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
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><Receipt className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">{searchQuery ? "No invoices match." : "No invoices yet."}</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="font-cabin uppercase tracking-wider text-xs w-[110px]">Invoice #</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Subtotal</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Tax</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Total</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs text-right">Balance</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Due Date</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs w-[60px]"></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {paginated.map(inv => (
                <TableRow key={inv.id} className="cursor-pointer hover:bg-muted/30" onClick={() => router.push(`/dashboard/invoices/${inv.id}`)}>
                  <TableCell className="font-mono text-xs text-primary">{inv.invoice_number}</TableCell>
                  <TableCell className="font-medium">{inv.customer_name}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{formatCurrency(inv.subtotal)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{formatCurrency(inv.tax_amount || 0)}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(inv.total_amount)}</TableCell>
                  <TableCell className="text-right">{inv.balance_due && inv.balance_due > 0 ? <span className="text-red-400">{formatCurrency(inv.balance_due)}</span> : <span className="text-green-400">Paid</span>}</TableCell>
                  <TableCell><Badge variant="outline" className={`text-xs ${STATUS_CONFIG[inv.status]?.color}`}>{STATUS_CONFIG[inv.status]?.label}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{inv.due_date ? format(new Date(inv.due_date), "dd MMM yyyy") : "—"}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" onClick={e => e.stopPropagation()}><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={e => { e.stopPropagation(); router.push(`/dashboard/invoices/${inv.id}`); }}><Eye className="w-4 h-4 mr-2" /> View</DropdownMenuItem>
                        {inv.status !== "paid" && inv.status !== "cancelled" && <DropdownMenuItem onClick={e => { e.stopPropagation(); handleMarkPaid(inv); }}><CheckCircle2 className="w-4 h-4 mr-2" /> Mark Paid</DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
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
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="font-cabin uppercase tracking-wider">New Invoice</DialogTitle><DialogDescription>Select customer and enter invoice details</DialogDescription></DialogHeader>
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

            <div className="space-y-2">
              <Label>Invoice Number</Label>
              <Input value={formData.invoice_number} onChange={e => setFormData(d => ({ ...d, invoice_number: e.target.value }))} className="font-mono text-sm" />
              <p className="text-xs text-muted-foreground">Auto-generated from prefix: <strong>{invoicePrefix}</strong></p>
            </div>
            <div className="space-y-2"><Label>Customer Name *</Label><Input value={formData.customer_name} onChange={e => setFormData(d => ({ ...d, customer_name: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Subtotal *</Label><Input type="number" value={formData.subtotal} onChange={e => setFormData(d => ({ ...d, subtotal: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Tax Rate (%)</Label><Input type="number" value={formData.tax_rate} onChange={e => setFormData(d => ({ ...d, tax_rate: e.target.value }))} /></div>
            <div className="space-y-2">
              <Label>Due Date</Label>
              <Input type="date" value={formData.due_date} onChange={e => setFormData(d => ({ ...d, due_date: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Default: {dueDays} days from today</p>
            </div>
            <div className="space-y-2 col-span-full"><Label>Notes</Label><Textarea value={formData.notes} onChange={e => setFormData(d => ({ ...d, notes: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !formData.customer_name || !formData.subtotal}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Create Invoice</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
