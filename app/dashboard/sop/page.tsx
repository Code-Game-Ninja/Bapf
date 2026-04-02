"use client";

import { useState } from "react";
import { BookOpen, Plus, Search, MoreHorizontal, CheckCircle, Archive, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/context/auth-context";
import { useSOPs } from "@/lib/hooks/use-sop";
import { sopService } from "@/lib/services/sop.service";
import type { SOP } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const CATEGORIES = ["claims", "renewals", "onboarding", "compliance", "operations", "hr", "finance", "it", "other"];

export default function SOPPage() {
  const { user, role } = useAuth();
  const { data: sops, isLoading, mutate } = useSOPs();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [viewSOP, setViewSOP] = useState<SOP | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({ title: "", category: "operations", content: "", version: "1.0" });
  const isAdmin = role === "admin" || role === "manager";

  const filtered = (sops ?? []).filter(s => {
    if (searchQuery.trim() && !s.title.toLowerCase().includes(searchQuery.toLowerCase()) && !s.category.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (categoryFilter !== "all" && s.category !== categoryFilter) return false;
    return true;
  });

  const handleCreate = async () => {
    if (!user || !formData.title || !formData.content) return;
    setSaving(true);
    try {
      await sopService.create({ ...formData, version: parseFloat(formData.version) || 1, created_by: user.id, created_by_name: user.name } as any);
      toast.success("SOP created");
      setFormOpen(false);
      setFormData({ title: "", category: "operations", content: "", version: "1.0" });
      mutate();
    } catch { toast.error("Failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Standard Operating Procedures</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} SOP{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && <Button onClick={() => setFormOpen(true)} className="gap-2"><Plus className="w-4 h-4" /> Add SOP</Button>}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search SOPs..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[150px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><BookOpen className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">No SOPs found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(sop => (
            <div key={sop.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-colors cursor-pointer" onClick={() => setViewSOP(sop)}>
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-cabin font-bold text-foreground truncate">{sop.title}</h3>
                  <div className="flex items-center gap-2 mt-1.5">
                    <Badge variant="outline" className="capitalize text-xs">{sop.category}</Badge>
                    <Badge variant="outline" className={`text-xs ${sop.status === "active" ? "bg-green-500/10 text-green-400 border-green-500/20" : sop.status === "draft" ? "bg-gray-500/10 text-gray-400" : "bg-orange-500/10 text-orange-400"}`}>{sop.status}</Badge>
                    <span className="text-xs text-muted-foreground">v{sop.version}</span>
                  </div>
                </div>
                {isAdmin && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" onClick={e => e.stopPropagation()}><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {sop.status === "draft" && <DropdownMenuItem onClick={async (e) => { e.stopPropagation(); if(user) { await sopService.approve(sop.id, user.id); toast.success("SOP approved"); mutate(); } }}><CheckCircle className="w-4 h-4 mr-2 text-green-400" /> Approve</DropdownMenuItem>}
                      {sop.status === "active" && <DropdownMenuItem onClick={async (e) => { e.stopPropagation(); await sopService.archive(sop.id); toast.success("SOP archived"); mutate(); }}><Archive className="w-4 h-4 mr-2" /> Archive</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-3 line-clamp-2">{sop.content.substring(0, 150)}...</p>
              <p className="text-xs text-muted-foreground mt-2">By {sop.created_by_name || "Unknown"}</p>
            </div>
          ))}
        </div>
      )}

      {/* View SOP Dialog */}
      <Dialog open={!!viewSOP} onOpenChange={() => setViewSOP(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-cabin uppercase tracking-wider">{viewSOP?.title}</DialogTitle>
            <DialogDescription className="capitalize">{viewSOP?.category} — v{viewSOP?.version}</DialogDescription>
          </DialogHeader>
          <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap">{viewSOP?.content}</div>
        </DialogContent>
      </Dialog>

      {/* Create SOP Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="font-cabin uppercase tracking-wider">New SOP</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Title *</Label><Input value={formData.title} onChange={e => setFormData(d => ({ ...d, title: e.target.value }))} /></div>
            <div className="space-y-2"><Label>Category</Label>
              <Select value={formData.category} onValueChange={v => setFormData(d => ({ ...d, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Version</Label><Input value={formData.version} onChange={e => setFormData(d => ({ ...d, version: e.target.value }))} /></div>
            <div className="space-y-2 col-span-full"><Label>Content *</Label><Textarea rows={12} value={formData.content} onChange={e => setFormData(d => ({ ...d, content: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !formData.title || !formData.content}>{saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Create SOP</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
