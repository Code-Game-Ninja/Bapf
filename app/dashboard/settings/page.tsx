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
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { settingsService } from "@/lib/mock/services";
import { auditLogService } from "@/lib/mock/services";
import { friendlyError } from "@/lib/utils/friendly-error";
import {
  useSettings,
  invalidateSettings,
} from "@/lib/hooks/use-settings";
import {
  settingSchema,
  type SettingFormData,
  SETTINGS_CATEGORIES,
} from "@/lib/validations/settings";
import {
  Settings,
  Plus,
  Loader2,
  Shield,
  Pencil,
  Trash2,
  Save,
  X,
  Building2,
  Lock,
  Bell,
  FileText,
  CalendarDays,
  GitBranch,
  Wallet,
  CalendarHeart,
  ListFilter,
  Stamp,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  general: Building2,
  policy: FileText,
  attendance: CalendarDays,
  branches: GitBranch,
  notifications: Bell,
  commissions: Wallet,
  holidays: CalendarHeart,
  security: Lock,
  dropdowns: ListFilter,
  company_templates: Stamp,
};

export default function SettingsPage() {
  const { user: dbUser } = useAuth();
  const { data: settings, isLoading } = useSettings();

  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [tab, setTab] = useState("general");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; key: string } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<SettingFormData>({
    resolver: zodResolver(settingSchema),
    defaultValues: { key: "", value: "", category: "general", description: "" },
  });

  const categoryVal = watch("category");

  if (!dbUser || dbUser.role !== "admin") {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin access required</p>
      </div>
    );
  }

  // Group by category
  const grouped: Record<string, typeof settings> = {};
  for (const cat of SETTINGS_CATEGORIES) {
    grouped[cat.value] = (settings || []).filter((s) => s.category === cat.value);
  }

  const onAddSetting = async (data: SettingFormData) => {
    try {
      setSaving(true);
      await settingsService.upsert(data.key, data.value, data.category, data.description);
      toast.success("Setting saved");
      invalidateSettings();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "config_change", "settings",
          `Added/updated setting: ${data.key} = [REDACTED]`
        ).catch(() => {});
      }
      setAddOpen(false);
      reset();
    } catch (err) {
      toast.error(friendlyError(err, "Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  const onInlineUpdate = async (id: string, key: string, category: string) => {
    try {
      await settingsService.update(id, {
        value: editValue,
      } as never);
      toast.success(`"${key}" updated`);
      invalidateSettings();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "config_change", "settings",
          `Inline-updated setting: ${key} = [REDACTED]`
        ).catch(() => {});
      }
      setEditingId(null);
    } catch (err) {
      toast.error(friendlyError(err, "Failed to update"));
    }
  };

  const onDelete = async (id: string, key: string) => {
    try {
      await settingsService.delete(id);
      toast.success("Setting deleted");
      invalidateSettings();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "delete", "settings",
          `Deleted setting: ${key}`
        ).catch(() => {});
      }
    } catch (err) {
      toast.error(friendlyError(err, "Failed to delete"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Settings
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            System configuration and preferences
          </p>
        </div>

        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Setting
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card-elevated border-border-strong">
            <DialogHeader>
              <DialogTitle className="text-foreground">
                New Setting
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit(onAddSetting)} className="space-y-4">
              <div>
                <Label className="text-foreground">Key</Label>
                <Input
                  {...register("key")}
                  placeholder="e.g., company_name"
                  className="bg-background border-border-strong text-foreground"
                />
                {errors.key && (
                  <p className="text-red-400 text-sm mt-1">{errors.key.message}</p>
                )}
              </div>
              <div>
                <Label className="text-foreground">Value</Label>
                <Input
                  {...register("value")}
                  placeholder="Setting value"
                  className="bg-background border-border-strong text-foreground"
                />
                {errors.value && (
                  <p className="text-red-400 text-sm mt-1">{errors.value.message}</p>
                )}
              </div>
              <div>
                <Label className="text-foreground">Category</Label>
                <Select
                  value={categoryVal}
                  onValueChange={(v) => setValue("category", v)}
                >
                  <SelectTrigger className="bg-background border-border-strong text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card-elevated border-border-strong">
                    {SETTINGS_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value} className="text-foreground">
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-foreground">
                  Description <span className="text-muted-foreground text-xs">(optional)</span>
                </Label>
                <Input
                  {...register("description")}
                  placeholder="What this setting controls"
                  className="bg-background border-border-strong text-foreground"
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground"
                  onClick={() => setAddOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-background border border-border-strong flex-wrap h-auto gap-1 p-1">
          {SETTINGS_CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.value] || Settings;
            return (
              <TabsTrigger
                key={c.value}
                value={c.value}
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-muted-foreground"
              >
                <Icon className="h-4 w-4 mr-1.5" />
                {c.label}
                {((grouped[c.value] || []).length > 0) && (
                  <Badge variant="secondary" className="ml-1.5 h-5 text-xs bg-skeleton text-foreground">
                    {grouped[c.value]?.length}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {SETTINGS_CATEGORIES.map((c) => (
          <TabsContent key={c.value} value={c.value}>
            <Card className="bg-card-elevated border-border-strong">
              <CardHeader className="pb-3">
                <CardTitle className="text-foreground text-lg">
                  {c.label} Settings
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  {c.value === "general" && "Company info, branding, and defaults"}
                  {c.value === "policy" && "Policy management rules and thresholds"}
                  {c.value === "attendance" && "Working hours, leave rules, and holidays"}
                  {c.value === "security" && "Session timeouts, password rules, and access"}
                  {c.value === "notifications" && "Notification behavior and channels"}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : !(grouped[c.value] || []).length ? (
                  <div className="text-center py-12">
                    <Settings className="h-10 w-10 text-border-strong mx-auto mb-3" />
                    <p className="text-muted-foreground">
                      No {c.label.toLowerCase()} settings configured
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border-strong">
                        <TableHead className="text-muted-foreground">Key</TableHead>
                        <TableHead className="text-muted-foreground">Value</TableHead>
                        <TableHead className="text-muted-foreground">Description</TableHead>
                        <TableHead className="text-muted-foreground">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(grouped[c.value] || []).map((s) => (
                        <TableRow key={s.id} className="border-border-strong">
                          <TableCell className="text-primary font-mono text-sm">
                            {s.key}
                          </TableCell>
                          <TableCell>
                            {editingId === s.id ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  value={editValue}
                                  onChange={(e) =>
                                    setEditValue(e.target.value)
                                  }
                                  className="h-8 bg-background border-border-strong text-foreground text-sm"
                                />
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-green-400"
                                  aria-label="Save setting"
                                  onClick={() =>
                                    onInlineUpdate(s.id, s.key, s.category)
                                  }
                                >
                                  <Save className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-muted-foreground hover:text-red-400"
                                  aria-label="Cancel editing"
                                  onClick={() => setEditingId(null)}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-foreground text-sm">
                                {String(s.value)}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {s.description || "—"}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                aria-label="Edit setting"
                                onClick={() => {
                                  setEditingId(s.id);
                                  setEditValue(String(s.value));
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-400 hover:text-red-300"
                                aria-label="Delete setting"
                                onClick={() => setDeleteTarget({ id: s.id, key: s.key })}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card-elevated border-border-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete Setting</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Are you sure you want to delete <strong className="text-foreground">{deleteTarget?.key}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border-strong text-foreground">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (deleteTarget) onDelete(deleteTarget.id, deleteTarget.key);
                setDeleteTarget(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
