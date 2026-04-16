"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Upload,
  Users,
  Phone,
  Mail,
  MapPin,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Copy,
  Check,
  Loader2,
  ChevronDown,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { useAuth } from "@/lib/context/auth-context";
import { useCustomers, invalidateCustomers } from "@/lib/hooks/use-customers";
import { customerService } from "@/lib/services/customer.service";
import { auditLogService } from "@/lib/services/audit-log.service";

import { Customer } from "@/lib/types";
import { hoverLift, pageTransition, staggerContainer, staggerItem } from "@/lib/helpers/animations";
import { useIsMobile } from "@/lib/hooks/use-media-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerLookup } from "@/components/customers/customer-lookup";
import { CustomerBulkImport } from "@/components/customers/customer-bulk-import";

// ---- Items per page ----
const PAGE_SIZE = 20;

export default function CustomersPage() {
  const { role } = useAuth();

  // Employee sees only UID lookup
  if (role === "employee") {
    return <CustomerLookup />;
  }

  return <CustomerListView />;
}

function CustomerListView() {
  const router = useRouter();
  const { role, session, user } = useAuth();
  const { data: customers, isLoading } = useCustomers();
  const isMobile = useIsMobile();

  const [searchQuery, setSearchQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedUID, setCopiedUID] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter by search
  const filtered = useMemo(() => {
    if (!customers) return [];
    if (!searchQuery.trim()) return customers;
    const q = searchQuery.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.city?.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const withEmailCount = useMemo(
    () => filtered.filter((customer) => Boolean(customer.email)).length,
    [filtered]
  );

  const cityCoverage = useMemo(
    () => new Set(filtered.map((customer) => customer.city).filter(Boolean)).size,
    [filtered]
  );

  const handleCopyUID = async (uid: string) => {
    await navigator.clipboard.writeText(uid);
    setCopiedUID(uid);
    toast.success(`UID ${uid} copied`);
    setTimeout(() => setCopiedUID(null), 2000);
  };

  const handleDelete = async () => {
    if (!deleteCustomer || !user) return;
    setDeleting(true);
    try {
      // 1. Deactivate portal account via API (disables Supabase Auth login)
      try {
        const token = session?.access_token;
        if (token) {
          await fetch(`/api/customers/${deleteCustomer.id}/deactivate`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
        }
      } catch {
        // API deactivation is best-effort; soft delete below still happens
        console.warn("Portal deactivation API failed");
      }

      // 2. Soft delete with cascade: deactivate customer + cancel policies/premiums/commissions/renewals
      const cascade = await customerService.deleteWithCascade(deleteCustomer.id, user.id);
      const parts = [
        cascade.cancelledPolicies && `${cascade.cancelledPolicies} policy(ies)`,
        cascade.cancelledPremiums && `${cascade.cancelledPremiums} premium(s)`,
        cascade.rejectedCommissions && `${cascade.rejectedCommissions} commission(s)`,
        cascade.lostRenewals && `${cascade.lostRenewals} renewal(s)`,
        cascade.deletedDocuments && `${cascade.deletedDocuments} document(s)`,
      ].filter(Boolean);
      const cascadeMsg = parts.length ? ` — also affected ${parts.join(", ")}` : "";
      await auditLogService.logAction(
        user.id,
        user.name,
        "deactivate",
        "customer",
        `Deactivated customer: ${deleteCustomer.name} (${deleteCustomer.uid})${cascadeMsg}`
      );
      toast.success(`Customer deactivated${cascadeMsg}`);
      invalidateCustomers();
    } catch {
      toast.error("Failed to deactivate customer");
    } finally {
      setDeleting(false);
      setDeleteCustomer(null);
    }
  };

  const handleEdit = (customer: Customer) => {
    setEditCustomer(customer);
    setFormOpen(true);
  };

  const handleAddNew = () => {
    setEditCustomer(null);
    setFormOpen(true);
  };

  const canEdit = role === "admin" || role === "manager";
  const canDelete = role === "admin";

  return (
    <motion.div
      className="max-w-7xl mx-auto space-y-5"
      initial={pageTransition.initial}
      animate={pageTransition.animate}
      transition={pageTransition.transition}
    >
      {/* Header */}
      <section className="rounded-[2rem] border border-border bg-card/85 p-6 shadow-[0_12px_28px_rgba(47,62,64,0.05)] backdrop-blur">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Customer Registry</p>
            <h1 className="mt-2 text-3xl font-heading font-bold tracking-tight text-foreground">
              Customers
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {filtered.length} customer{filtered.length !== 1 ? "s" : ""} {searchQuery && "found"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {role === "admin" && (
              <motion.div {...hoverLift}>
                <Button
                  variant="outline"
                  onClick={() => setBulkImportOpen(true)}
                  className="gap-2 border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Upload className="w-4 h-4" />
                  Bulk Import
                </Button>
              </motion.div>
            )}
            {canEdit && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <motion.div {...hoverLift}>
                    <Button className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
                      <Plus className="w-4 h-4" />
                      Add Customer
                      <ChevronDown className="w-4 h-4 opacity-50" />
                    </Button>
                  </motion.div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[220px] border-border bg-card/95 backdrop-blur shadow-xl">
                  <DropdownMenuItem onClick={handleAddNew} className="gap-3 py-3 cursor-pointer">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <Plus className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-semibold text-sm">Quick Add</span>
                      <span className="text-[10px] text-muted-foreground line-clamp-1">Basic fields modal</span>
                    </div>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border/50" />
                  <DropdownMenuItem 
                    onClick={() => router.push("/dashboard/customers/new")} 
                    className="gap-3 py-3 cursor-pointer"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                      <UserPlus className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-semibold text-sm">Detailed Manual Add</span>
                      <span className="text-[10px] text-muted-foreground line-clamp-1">Full profile with docs & members</span>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </section>

      {/* Search bar */}
      <section className="rounded-2xl border border-border bg-card/90 p-3 shadow-[0_8px_18px_rgba(47,62,64,0.04)]">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, UID, phone, email..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="border-border bg-muted/35 pl-10"
          />
        </div>
      </section>

      <motion.div variants={staggerItem} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <motion.div {...hoverLift} className="rounded-xl border border-border bg-card/85 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Visible Customers</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">{filtered.length}</p>
        </motion.div>
        <motion.div {...hoverLift} className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">With Email</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-primary">{withEmailCount}</p>
        </motion.div>
        <motion.div {...hoverLift} className="rounded-xl border border-accent/40 bg-accent/20 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/75">City Coverage</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">{cityCoverage}</p>
        </motion.div>
        <motion.div {...hoverLift} className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-300">Filtered</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-300">{searchQuery ? "Search Active" : "All Data"}</p>
        </motion.div>
      </motion.div>

      {/* Loading skeleton */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl bg-skeleton" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center gap-4 rounded-[2rem] border border-border bg-card/90 py-16">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Users className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">
            {searchQuery
              ? "No customers match your search."
              : "No customers yet. Add your first customer!"}
          </p>
          {canEdit && !searchQuery && (
            <Button onClick={handleAddNew} variant="outline" className="gap-2">
              <Plus className="w-4 h-4" /> Add Customer
            </Button>
          )}
        </div>
      ) : isMobile ? (
        /* Mobile: Card view */
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="space-y-3"
        >
          {paginated.map((customer) => (
            <motion.div
              key={customer.id}
              variants={staggerItem}
              {...hoverLift}
              className="space-y-3 rounded-2xl border border-border bg-card/90 p-4 shadow-[0_8px_18px_rgba(47,62,64,0.04)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-heading font-bold text-foreground">
                    {customer.name}
                  </p>
                  <button
                    onClick={() => handleCopyUID(customer.uid)}
                    className="flex items-center gap-1 mt-0.5"
                  >
                    <Badge
                      variant="secondary"
                      className="text-primary bg-primary/10 font-mono text-xs"
                    >
                      {customer.uid}
                    </Badge>
                    {copiedUID === customer.uid ? (
                      <Check className="w-3 h-3 text-green-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-muted-foreground" />
                    )}
                  </button>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Customer actions">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() =>
                        router.push(`/dashboard/customers/${customer.id}`)
                      }
                    >
                      <Eye className="w-4 h-4 mr-2" /> View
                    </DropdownMenuItem>
                    {canEdit && (
                      <DropdownMenuItem onClick={() => handleEdit(customer)}>
                        <Pencil className="w-4 h-4 mr-2" /> Edit
                      </DropdownMenuItem>
                    )}
                    {canDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeleteCustomer(customer)}
                          className="text-red-400 focus:text-red-400"
                        >
                          <Trash2 className="w-4 h-4 mr-2" /> Deactivate
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5" />
                  {customer.phone}
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5" />
                  {customer.email}
                </div>
                {customer.city && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5" />
                    {customer.city}
                    {customer.state ? `, ${customer.state}` : ""}
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* Desktop: Table view */
        <div className="overflow-hidden rounded-[1.75rem] border border-border bg-card/90 shadow-[0_10px_22px_rgba(47,62,64,0.04)]">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/55 hover:bg-transparent">
                <TableHead className="font-heading uppercase tracking-wider text-xs w-25">
                  UID
                </TableHead>
                <TableHead className="font-heading uppercase tracking-wider text-xs">
                  Name
                </TableHead>
                <TableHead className="font-heading uppercase tracking-wider text-xs">
                  Phone
                </TableHead>
                <TableHead className="font-heading uppercase tracking-wider text-xs">
                  Email
                </TableHead>
                <TableHead className="font-heading uppercase tracking-wider text-xs">
                  City
                </TableHead>
                <TableHead className="font-heading uppercase tracking-wider text-xs w-20">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((customer) => (
                <TableRow
                  key={customer.id}
                  className="group cursor-pointer hover:bg-muted/45"
                  onClick={() =>
                    router.push(`/dashboard/customers/${customer.id}`)
                  }
                >
                  <TableCell>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyUID(customer.uid);
                      }}
                      className="flex items-center gap-1"
                    >
                      <Badge
                        variant="secondary"
                        className="text-primary bg-primary/10 font-mono text-xs"
                      >
                        {customer.uid}
                      </Badge>
                      {copiedUID === customer.uid ? (
                        <Check className="w-3 h-3 text-green-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100" />
                      )}
                    </button>
                  </TableCell>
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>{customer.phone}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {customer.email}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {customer.city || "—"}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Customer actions"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(
                              `/dashboard/customers/${customer.id}`
                            );
                          }}
                        >
                          <Eye className="w-4 h-4 mr-2" /> View
                        </DropdownMenuItem>
                        {canEdit && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(customer);
                            }}
                          >
                            <Pencil className="w-4 h-4 mr-2" /> Edit
                          </DropdownMenuItem>
                        )}
                        {canDelete && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteCustomer(customer);
                              }}
                              className="text-red-400 focus:text-red-400"
                            >
                              <Trash2 className="w-4 h-4 mr-2" /> Deactivate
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
            <Button
              variant="outline"
              size="sm"
              className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Customer form dialog */}
      <CustomerForm
        open={formOpen}
        onOpenChange={setFormOpen}
        editData={editCustomer}
        onSuccess={({ uid }) => {
          setSearchQuery(uid);
          setCurrentPage(1);
        }}
      />

      {/* Bulk import dialog (admin only) */}
      {role === "admin" && (
        <CustomerBulkImport open={bulkImportOpen} onOpenChange={setBulkImportOpen} />
      )}

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteCustomer}
        onOpenChange={() => setDeleteCustomer(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading uppercase tracking-wider">
              Deactivate Customer
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to deactivate{" "}
              <strong>{deleteCustomer?.name}</strong> ({deleteCustomer?.uid})?
              This will also cancel their active policies, pending premiums,
              pending commissions, and due renewals. Their portal login will be
              disabled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
