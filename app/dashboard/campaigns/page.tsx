"use client";

import { useState } from "react";
import { useAuth } from "@/lib/context/auth-context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { campaignService } from "@/lib/firebase/services/campaign.service";
import {
  useCampaigns,
  useCampaignStats,
  invalidateCampaigns,
} from "@/lib/hooks/use-campaigns";
import {
  createCampaignSchema,
  type CreateCampaignFormData,
  CAMPAIGN_CHANNELS,
  CAMPAIGN_STATUSES,
  getCampaignStatusConfig,
} from "@/lib/validations/campaign";
import {
  Megaphone,
  Plus,
  Search,
  Loader2,
  Shield,
  Pencil,
  Trash2,
  DollarSign,
  BarChart3,
  TrendingUp,
  Hash,
  Link2,
  Percent,
} from "lucide-react";
import { Campaign } from "@/lib/types";
import { Timestamp } from "firebase/firestore";

export default function CampaignsPage() {
  const { user: dbUser } = useAuth();
  const isAdmin = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: campaigns, isLoading } = useCampaigns();
  const { data: stats } = useCampaignStats();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editCampaign, setEditCampaign] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-[#333] mb-3" />
        <p className="text-[#5D5D5D]">Admin or Manager access required</p>
      </div>
    );
  }

  // Filter
  const filtered = (campaigns || []).filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.channel.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === "all" || (c.status || "draft") === statusFilter;
    const matchesChannel =
      channelFilter === "all" || c.channel === channelFilter;
    return matchesSearch && matchesStatus && matchesChannel;
  });

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this campaign?")) return;
    setDeleting(id);
    try {
      await campaignService.delete(id);
      toast.success("Campaign deleted");
      invalidateCampaigns();
    } catch {
      toast.error("Failed to delete");
    } finally {
      setDeleting(null);
    }
  };

  const channelLabel = (ch: string) =>
    CAMPAIGN_CHANNELS.find((c) => c.value === ch)?.label || ch;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F4F4] font-[family-name:var(--font-cabin)]">
            Campaigns
          </h1>
          <p className="text-[#5D5D5D] text-sm mt-1">
            Manage marketing campaigns and track performance
          </p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#EEAE9D] text-[#161616] hover:bg-[#e8a08f]">
              <Plus className="h-4 w-4 mr-2" />
              New Campaign
            </Button>
          </DialogTrigger>
          <CampaignDialog
            onClose={() => setAddOpen(false)}
            userId={dbUser?.id || ""}
          />
        </Dialog>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Hash className="h-4 w-4" />
                <span className="text-xs">Total</span>
              </div>
              <p className="text-2xl font-bold text-[#F5F4F4] mt-1">
                {stats.total}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <TrendingUp className="h-4 w-4" />
                <span className="text-xs">Active</span>
              </div>
              <p className="text-2xl font-bold text-[#EEAE9D] mt-1">
                {stats.byStatus["active"] || 0}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <DollarSign className="h-4 w-4" />
                <span className="text-xs">Total Budget</span>
              </div>
              <p className="text-2xl font-bold text-[#F5F4F4] mt-1">
                ₹{stats.totalBudget.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Link2 className="h-4 w-4" />
                <span className="text-xs">Linked Policies</span>
              </div>
              <p className="text-2xl font-bold text-[#F5F4F4] mt-1">
                {stats.totalLinkedPolicies || 0}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <BarChart3 className="h-4 w-4" />
                <span className="text-xs">Premium Generated</span>
              </div>
              <p className="text-2xl font-bold text-green-400 mt-1">
                ₹{(stats.totalPremiumGenerated || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-[#5D5D5D]">
                <Percent className="h-4 w-4" />
                <span className="text-xs">Overall ROI</span>
              </div>
              <p className={`text-2xl font-bold mt-1 ${(stats.overallROI || 0) >= 0 ? "text-green-400" : "text-red-400"}`}>
                {(stats.overallROI || 0).toFixed(1)}%
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5D5D5D]" />
          <Input
            placeholder="Search campaigns..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-[#161616] border-[#333] text-[#F5F4F4]"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px] bg-[#161616] border-[#333] text-[#F5F4F4]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a1a1a] border-[#333]">
            <SelectItem value="all" className="text-[#F5F4F4]">All Status</SelectItem>
            {CAMPAIGN_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value} className="text-[#F5F4F4]">
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={channelFilter} onValueChange={setChannelFilter}>
          <SelectTrigger className="w-[150px] bg-[#161616] border-[#333] text-[#F5F4F4]">
            <SelectValue placeholder="All Channels" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a1a1a] border-[#333]">
            <SelectItem value="all" className="text-[#F5F4F4]">All Channels</SelectItem>
            {CAMPAIGN_CHANNELS.map((c) => (
              <SelectItem key={c.value} value={c.value} className="text-[#F5F4F4]">
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="bg-[#1a1a1a] border-[#333]">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-[#EEAE9D]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16">
              <Megaphone className="h-10 w-10 mx-auto text-[#333] mb-3" />
              <p className="text-[#5D5D5D] text-sm">No campaigns found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-[#333] hover:bg-transparent">
                  <TableHead className="text-[#5D5D5D]">Name</TableHead>
                  <TableHead className="text-[#5D5D5D]">Channel</TableHead>
                  <TableHead className="text-[#5D5D5D]">Budget</TableHead>
                  <TableHead className="text-[#5D5D5D]">Policies</TableHead>
                  <TableHead className="text-[#5D5D5D]">Premium</TableHead>
                  <TableHead className="text-[#5D5D5D]">ROI</TableHead>
                  <TableHead className="text-[#5D5D5D]">Status</TableHead>
                  <TableHead className="text-[#5D5D5D] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const stCfg = getCampaignStatusConfig(c.status || "draft");
                  return (
                    <TableRow key={c.id} className="border-[#333] hover:bg-[#222]">
                      <TableCell className="text-[#F5F4F4] font-medium">
                        {c.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-[#333] text-[#F5F4F4]">
                          {channelLabel(c.channel)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[#F5F4F4]">
                        ₹{c.budget.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-[#F5F4F4]">
                        {c.linked_policies_count || 0}
                      </TableCell>
                      <TableCell className="text-green-400">
                        ₹{(c.total_premium_generated || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {c.budget > 0 ? (
                          <Badge
                            variant="outline"
                            className={`${(c.roi || 0) >= 0 ? "text-green-400 border-green-400/30" : "text-red-400 border-red-400/30"}`}
                          >
                            {(c.roi || 0).toFixed(1)}%
                          </Badge>
                        ) : (
                          <span className="text-[#5D5D5D]">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          style={{
                            backgroundColor: stCfg?.color + "20",
                            color: stCfg?.color,
                            borderColor: stCfg?.color + "40",
                          }}
                          variant="outline"
                        >
                          {stCfg?.label || c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-[#5D5D5D] hover:text-[#F5F4F4]"
                          onClick={() => setEditCampaign(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-[#5D5D5D] hover:text-red-400"
                          disabled={deleting === c.id}
                          onClick={() => handleDelete(c.id)}
                        >
                          {deleting === c.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      {editCampaign && (
        <Dialog open={!!editCampaign} onOpenChange={() => setEditCampaign(null)}>
          <CampaignDialog
            campaign={editCampaign}
            onClose={() => setEditCampaign(null)}
            userId={dbUser?.id || ""}
          />
        </Dialog>
      )}
    </div>
  );
}

// ---- Campaign Dialog (Create / Edit) ----

function CampaignDialog({
  campaign,
  onClose,
  userId,
}: {
  campaign?: Campaign;
  onClose: () => void;
  userId: string;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateCampaignFormData>({
    resolver: zodResolver(createCampaignSchema),
    defaultValues: campaign
      ? {
          name: campaign.name,
          channel: campaign.channel,
          budget: campaign.budget,
          status: campaign.status || "draft",
          start_date: campaign.start_date
            ? campaign.start_date.toDate().toISOString().split("T")[0]
            : "",
          end_date: campaign.end_date
            ? campaign.end_date.toDate().toISOString().split("T")[0]
            : "",
        }
      : { status: "draft", budget: 0 },
  });

  const onSubmit = async (data: CreateCampaignFormData) => {
    try {
      const payload: Record<string, unknown> = {
        name: data.name,
        channel: data.channel,
        budget: data.budget,
        status: data.status,
        created_by: userId,
      };
      if (data.start_date) {
        payload.start_date = Timestamp.fromDate(new Date(data.start_date));
      }
      if (data.end_date) {
        payload.end_date = Timestamp.fromDate(new Date(data.end_date));
      }

      if (campaign) {
        await campaignService.update(campaign.id, payload as Partial<Campaign>);
        toast.success("Campaign updated");
      } else {
        await campaignService.create(payload as Omit<Campaign, "id" | "createdAt" | "updatedAt">);
        toast.success("Campaign created");
      }
      invalidateCampaigns();
      onClose();
    } catch {
      toast.error("Failed to save campaign");
    }
  };

  return (
    <DialogContent className="bg-[#1a1a1a] border-[#333] text-[#F5F4F4] max-w-lg">
      <DialogHeader>
        <DialogTitle className="text-[#F5F4F4]">
          {campaign ? "Edit Campaign" : "New Campaign"}
        </DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label className="text-[#5D5D5D]">Campaign Name</Label>
          <Input
            {...register("name")}
            className="bg-[#161616] border-[#333] text-[#F5F4F4]"
            placeholder="e.g. Summer Health Insurance Drive"
          />
          {errors.name && (
            <p className="text-red-400 text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-[#5D5D5D]">Channel</Label>
            <Select
              value={watch("channel") || ""}
              onValueChange={(v) => setValue("channel", v)}
            >
              <SelectTrigger className="bg-[#161616] border-[#333] text-[#F5F4F4]">
                <SelectValue placeholder="Select channel" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a1a] border-[#333]">
                {CAMPAIGN_CHANNELS.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="text-[#F5F4F4]">
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.channel && (
              <p className="text-red-400 text-xs">{errors.channel.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-[#5D5D5D]">Status</Label>
            <Select
              value={watch("status") || "draft"}
              onValueChange={(v) =>
                setValue("status", v as "draft" | "active" | "completed")
              }
            >
              <SelectTrigger className="bg-[#161616] border-[#333] text-[#F5F4F4]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a1a] border-[#333]">
                {CAMPAIGN_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value} className="text-[#F5F4F4]">
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-[#5D5D5D]">Budget (₹)</Label>
          <Input
            type="number"
            {...register("budget", { valueAsNumber: true })}
            className="bg-[#161616] border-[#333] text-[#F5F4F4]"
            placeholder="0"
          />
          {errors.budget && (
            <p className="text-red-400 text-xs">{errors.budget.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-[#5D5D5D]">Start Date</Label>
            <Input
              type="date"
              {...register("start_date")}
              className="bg-[#161616] border-[#333] text-[#F5F4F4]"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[#5D5D5D]">End Date</Label>
            <Input
              type="date"
              {...register("end_date")}
              className="bg-[#161616] border-[#333] text-[#F5F4F4]"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="text-[#5D5D5D]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-[#EEAE9D] text-[#161616] hover:bg-[#e8a08f]"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {campaign ? "Update" : "Create"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
