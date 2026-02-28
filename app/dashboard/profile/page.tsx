"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { userService } from "@/lib/services/user.service";
import { auditLogService } from "@/lib/services/audit-log.service";

import { AuditLog } from "@/lib/types";
import {
  UserCircle,
  Pencil,
  Mail,
  Phone,
  Building2,
  Shield,
  Clock,
  Loader2,
  Save,
  Activity,
  LogIn,
  LogOut,
  FileText,
  UserPlus,
  Settings,
} from "lucide-react";

// ---- Profile Update Schema ----

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().optional(),
  bio: z.string().max(500, "Bio must be under 500 characters").optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user: dbUser, refreshUser } = useAuth();
  const { settings } = useAppSettings();
  const [editOpen, setEditOpen] = useState(false);
  const [activityLogs, setActivityLogs] = useState<AuditLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  // Fetch recent activity logs for this user
  useEffect(() => {
    if (!dbUser) return;
    setLogsLoading(true);
    auditLogService
      .getByUser(dbUser.id)
      .then((logs) => {
        // Show only most recent 15
        setActivityLogs(logs.slice(0, 15));
      })
      .catch(() => {})
      .finally(() => setLogsLoading(false));
  }, [dbUser]);

  if (!dbUser) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const roleBadgeColor =
    dbUser.role === "admin"
      ? "#ef4444"
      : dbUser.role === "manager"
      ? "#3b82f6"
      : "#10b981";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
          My Profile
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          View and manage your account details
        </p>
      </div>

      {/* Profile Card */}
      <Card className="bg-card-elevated border-border-strong">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              {/* Avatar / Initials */}
              <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center">
                {dbUser.avatarUrl ? (
                  <img
                    src={dbUser.avatarUrl}
                    alt={dbUser.name}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-bold text-primary">
                    {dbUser.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2)}
                  </span>
                )}
              </div>
              <div>
                <CardTitle className="text-foreground text-xl">
                  {dbUser.name}
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  {dbUser.email}
                </CardDescription>
                <div className="flex items-center gap-2 mt-2">
                  <Badge
                    style={{
                      backgroundColor: roleBadgeColor + "20",
                      color: roleBadgeColor,
                      borderColor: roleBadgeColor + "40",
                    }}
                    variant="outline"
                  >
                    {dbUser.role}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      dbUser.status === "active"
                        ? "border-green-600/40 bg-green-600/10 text-green-400"
                        : "border-border-strong text-muted-foreground"
                    }
                  >
                    {dbUser.status}
                  </Badge>
                </div>
              </div>
            </div>

            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-primary hover:text-primary/90 hover:bg-primary/10"
                >
                  <Pencil className="h-4 w-4 mr-1" />
                  Edit
                </Button>
              </DialogTrigger>
              <ProfileEditDialog
                user={dbUser}
                onClose={() => setEditOpen(false)}
                onSaved={refreshUser}
              />
            </Dialog>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 border-t border-border-strong pt-5">
          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DetailRow
              icon={Mail}
              label="Email"
              value={dbUser.email}
            />
            <DetailRow
              icon={Phone}
              label="Phone"
              value={dbUser.phone || "Not set"}
            />
            <DetailRow
              icon={Shield}
              label="Role"
              value={dbUser.role.charAt(0).toUpperCase() + dbUser.role.slice(1)}
            />
            {settings.multi_branch_enabled && (
              <DetailRow
                icon={Building2}
                label="Branch"
                value={dbUser.branch_id || "Not assigned"}
              />
            )}
            <DetailRow
              icon={Clock}
              label="Last Login"
              value={
                dbUser.lastLoginAt
                  ? dbUser.lastLoginAt.toDate().toLocaleString("en-IN")
                  : "Never"
              }
            />
            <DetailRow
              icon={Clock}
              label="Member Since"
              value={
                dbUser.createdAt
                  ? dbUser.createdAt.toDate().toLocaleDateString("en-IN")
                  : "—"
              }
            />
          </div>

          {/* Bio */}
          {dbUser.bio && (
            <div className="pt-2 border-t border-border-strong">
              <p className="text-xs text-muted-foreground mb-1">Bio</p>
              <p className="text-foreground text-sm whitespace-pre-wrap">
                {dbUser.bio}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Activity Log */}
      <Card className="bg-card-elevated border-border-strong">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <CardTitle className="text-foreground text-lg">
              Recent Activity
            </CardTitle>
          </div>
          <CardDescription className="text-muted-foreground">
            Your recent login timestamps and actions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : activityLogs.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-6">
              No activity recorded yet
            </p>
          ) : (
            <div className="space-y-2">
              {activityLogs.map((log) => {
                const actionIcon = getActivityIcon(log.action);
                const ts = log.createdAt;
                const timeStr =
                  ts && typeof ts === "object" && "toDate" in ts && ts.toDate
                    ? ts.toDate().toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—";

                return (
                  <div
                    key={log.id}
                    className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      {actionIcon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">
                        {log.action.replace(/_/g, " ").toUpperCase()}
                        {log.module ? (
                          <span className="text-muted-foreground"> — {log.module}</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {log.details || "—"}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                      {timeStr}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---- Activity Icon Helper ----

function getActivityIcon(action: string) {
  switch (action) {
    case "login":
      return <LogIn className="h-4 w-4 text-green-400" />;
    case "logout":
      return <LogOut className="h-4 w-4 text-muted-foreground" />;
    case "create":
      return <UserPlus className="h-4 w-4 text-blue-400" />;
    case "update":
      return <Settings className="h-4 w-4 text-amber-400" />;
    case "delete":
      return <FileText className="h-4 w-4 text-red-400" />;
    default:
      return <Activity className="h-4 w-4 text-primary" />;
  }
}

// ---- Detail Row ----

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-9 w-9 rounded-lg bg-background flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

// ---- Profile Edit Dialog ----

function ProfileEditDialog({
  user,
  onClose,
  onSaved,
}: {
  user: { id: string; name: string; phone?: string; bio?: string };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone || "",
      bio: user.bio || "",
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    try {
      await userService.update(user.id, {
        name: data.name,
        phone: data.phone || undefined,
        bio: data.bio || undefined,
      });
      toast.success("Profile updated");
      auditLogService.logAction(
        user.id, user.name || "", "update", "profile",
        `Updated profile: name=${data.name}`
      ).catch(() => {});
      if (onSaved) onSaved();
      onClose();
    } catch {
      toast.error("Failed to update profile");
    }
  };

  return (
    <DialogContent className="bg-card-elevated border-border-strong text-foreground max-w-md">
      <DialogHeader>
        <DialogTitle className="text-foreground">Edit Profile</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label className="text-muted-foreground">Full Name</Label>
          <Input
            {...register("name")}
            className="bg-background border-border-strong text-foreground"
          />
          {errors.name && (
            <p className="text-red-400 text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-muted-foreground">Phone</Label>
          <Input
            {...register("phone")}
            className="bg-background border-border-strong text-foreground"
            placeholder="+91 XXXXX XXXXX"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-muted-foreground">Bio</Label>
          <Textarea
            {...register("bio")}
            rows={4}
            className="bg-background border-border-strong text-foreground resize-none"
            placeholder="A short bio about yourself..."
          />
          {errors.bio && (
            <p className="text-red-400 text-xs">{errors.bio.message}</p>
          )}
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
            <Save className="h-4 w-4 mr-1" />
            Save
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
