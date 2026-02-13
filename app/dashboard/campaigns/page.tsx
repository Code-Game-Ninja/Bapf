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
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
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
  const isAdminOrManager = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: campaigns, isLoading } = useCampaigns();
  const { data: stats } = useCampaignStats();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editCampaign, setEditCampaign] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  if (!isAdminOrManager) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin or Manager access required</p>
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
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "delete", "campaigns",
          `Deleted campaign ${id}`
        ).catch(() => {});
      }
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
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Campaigns
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage marketing campaigns and track performance
          </p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4 mr-2" />
              New Campaign
            </Button>
          </DialogTrigger>
          <CampaignDialog
            onClose={() => setAddOpen(false)}
            userId={dbUser?.id || ""}
            userName={dbUser?.name || ""}
          />
        </Dialog>
      </div>

      {/* ... (omitted) ... */}

      {/* Edit Dialog */}
      {editCampaign && (
        <Dialog open={!!editCampaign} onOpenChange={() => setEditCampaign(null)}>
          <CampaignDialog
            campaign={editCampaign}
            onClose={() => setEditCampaign(null)}
            userId={dbUser?.id || ""}
            userName={dbUser?.name || ""}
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
  userName,
}: {
  campaign?: Campaign;
  onClose: () => void;
  userId: string;
  userName: string;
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
      // Audit log: campaign create/update
      auditLogService.logAction(
        userId, userName, campaign ? "update" : "create", "campaigns",
        `${campaign ? "Updated" : "Created"} campaign: ${data.name}`
      ).catch(() => {});
      onClose();
    } catch {
      toast.error("Failed to save campaign");
    }
  };

  return (
    <DialogContent className="bg-card-elevated border-border-strong text-foreground max-w-lg">
      <DialogHeader>
        <DialogTitle className="text-foreground">
          {campaign ? "Edit Campaign" : "New Campaign"}
        </DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label className="text-muted-foreground">Campaign Name</Label>
          <Input
            {...register("name")}
            className="bg-background border-border-strong text-foreground"
            placeholder="e.g. Summer Health Insurance Drive"
          />
          {errors.name && (
            <p className="text-red-400 text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-muted-foreground">Channel</Label>
            <Select
              value={watch("channel") || ""}
              onValueChange={(v) => setValue("channel", v)}
            >
              <SelectTrigger className="bg-background border-border-strong text-foreground">
                <SelectValue placeholder="Select channel" />
              </SelectTrigger>
              <SelectContent className="bg-card-elevated border-border-strong">
                {CAMPAIGN_CHANNELS.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="text-foreground">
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
            <Label className="text-muted-foreground">Status</Label>
            <Select
              value={watch("status") || "draft"}
              onValueChange={(v) =>
                setValue("status", v as "draft" | "active" | "completed")
              }
            >
              <SelectTrigger className="bg-background border-border-strong text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card-elevated border-border-strong">
                {CAMPAIGN_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value} className="text-foreground">
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-muted-foreground">Budget (₹)</Label>
          <Input
            type="number"
            {...register("budget", { valueAsNumber: true })}
            className="bg-background border-border-strong text-foreground"
            placeholder="0"
          />
          {errors.budget && (
            <p className="text-red-400 text-xs">{errors.budget.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-muted-foreground">Start Date</Label>
            <Input
              type="date"
              {...register("start_date")}
              className="bg-background border-border-strong text-foreground"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-muted-foreground">End Date</Label>
            <Input
              type="date"
              {...register("end_date")}
              className="bg-background border-border-strong text-foreground"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="text-muted-foreground"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {campaign ? "Update" : "Create"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
