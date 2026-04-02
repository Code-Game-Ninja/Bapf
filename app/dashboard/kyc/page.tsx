"use client";

import { useState } from "react";
import { Search, FileCheck, CheckCircle, XCircle, Clock, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuth } from "@/lib/context/auth-context";
import { usePendingKYCCount } from "@/lib/hooks/use-kyc";
import { kycService } from "@/lib/services/kyc.service";
import { MiniStat } from "@/components/dashboard/mini-stat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/lib/supabase/client";
import useSWR from "swr";

export default function KYCPage() {
  const { user, role } = useAuth();
  const { data: pendingCount } = usePendingKYCCount();
  const [searchQuery, setSearchQuery] = useState("");
  const isAdmin = role === "admin" || role === "manager";

  // Fetch all KYC documents for admin view
  const { data: allDocs, isLoading, mutate } = useSWR("all-kyc-docs", async () => {
    const { data, error } = await (supabase.from("kyc_documents") as any).select("*, customers(name)").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

  const filtered = (allDocs ?? []).filter((d: any) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (d.customers?.name?.toLowerCase() || "").includes(q) || (d.document_type?.toLowerCase() || "").includes(q) || (d.document_number?.toLowerCase() || "").includes(q);
  });

  const handleVerify = async (id: string) => {
    if (!user) return;
    try { await kycService.verify(id, user.id); toast.success("KYC verified"); mutate(); }
    catch { toast.error("Failed"); }
  };

  const handleReject = async (id: string) => {
    if (!user) return;
    try { await kycService.reject(id, user.id, "Does not meet requirements"); toast.success("KYC rejected"); mutate(); }
    catch { toast.error("Failed"); }
  };

  const handleViewDocument = async (filePath: string) => {
    try {
      const url = await kycService.getSignedUrl(filePath);
      window.open(url, "_blank");
    } catch {
      toast.error("Could not load document preview.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">KYC Documents</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} document{filtered.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <MiniStat icon={Clock} label="Pending Verification" value={pendingCount ?? 0} color="text-amber-400" />
        <MiniStat icon={CheckCircle} label="Verified" value={(allDocs ?? []).filter((d: any) => d.status === "verified").length} color="text-green-400" />
        <MiniStat icon={XCircle} label="Rejected" value={(allDocs ?? []).filter((d: any) => d.status === "rejected").length} color="text-red-400" />
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search customer, document type..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" />
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><Shield className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">No KYC documents found.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Customer</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Document Type</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Document #</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">File</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Status</TableHead>
              <TableHead className="font-cabin uppercase tracking-wider text-xs">Uploaded</TableHead>
              {isAdmin && <TableHead className="font-cabin uppercase tracking-wider text-xs w-[120px]">Actions</TableHead>}
            </TableRow></TableHeader>
            <TableBody>
              {filtered.map((doc: any) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.customers?.name || "—"}</TableCell>
                  <TableCell className="capitalize">{(doc.document_type || "").replace(/_/g, " ")}</TableCell>
                  <TableCell className="font-mono text-xs">{doc.document_number || "—"}</TableCell>
                  <TableCell>
                    {doc.file_path ? (
                      <button 
                        onClick={() => handleViewDocument(doc.file_path)} 
                        className="text-primary text-xs hover:underline text-left"
                      >
                        {doc.file_name || "View"}
                      </button>
                    ) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs ${doc.status === "verified" ? "bg-green-500/10 text-green-400" : doc.status === "rejected" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400"}`}>
                      {doc.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">{format(new Date(doc.created_at), "dd MMM yyyy")}</TableCell>
                  {isAdmin && (
                    <TableCell>
                      {doc.status === "pending" && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleVerify(doc.id)} className="text-green-400 hover:text-green-300 h-7 px-2"><CheckCircle className="w-3.5 h-3.5 mr-1" /> Verify</Button>
                          <Button variant="ghost" size="sm" onClick={() => handleReject(doc.id)} className="text-red-400 hover:text-red-300 h-7 px-2"><XCircle className="w-3.5 h-3.5 mr-1" /> Reject</Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
