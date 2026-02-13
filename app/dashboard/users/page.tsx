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
  Dialog,
  DialogContent,
  DialogDescription,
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
  useUsers,
  invalidateUsers,
} from "@/lib/hooks/use-settings";
import { userService } from "@/lib/firebase/services/user.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
import { friendlyError } from "@/lib/utils/friendly-error";
import {
  createUserSchema,
  type CreateUserFormData,
  ROLE_CONFIG,
  STATUS_CONFIG,
} from "@/lib/validations/settings";
import {
  UserCog,
  UserPlus,
  Search,
  Loader2,
  Users,
  Shield,
  UserCheck,
  UserX,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

export default function UserManagementPage() {
  const { user: dbUser, firebaseUser } = useAuth();
  const { data: users, isLoading } = useUsers();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "employee",
      phone: "",
    },
  });

  const selectedRole = watch("role");

  if (!dbUser || dbUser.role !== "admin") {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto text-border-strong mb-3" />
        <p className="text-muted-foreground">Admin access required</p>
      </div>
    );
  }

  // Filter users
  const filtered = (users || []).filter((u) => {
    const matchesSearch =
      !search ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole =
      roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  // Stats
  const totalActive = (users || []).filter((u) => u.status === "active").length;
  const totalInactive = (users || []).filter((u) => u.status === "inactive").length;
  const admins = (users || []).filter((u) => u.role === "admin").length;

  const onCreateUser = async (data: CreateUserFormData) => {
    try {
      setCreating(true);
      const token = await firebaseUser?.getIdToken();
      const res = await fetch("/api/users/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to create user");

      toast.success(`User "${data.name}" created successfully`);
      invalidateUsers();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "create", "users",
          `Created user: ${data.name} (${data.email}, role: ${data.role})`
        ).catch(() => {});
      }
      setCreateOpen(false);
      reset();
    } catch (err) {
      toast.error(friendlyError(err, "Failed to create user"));
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    try {
      await userService.setStatus(userId, newStatus);
      toast.success(`User ${newStatus === "active" ? "activated" : "deactivated"}`);
      invalidateUsers();
      if (dbUser) {
        auditLogService.logAction(
          dbUser.uid || dbUser.id, dbUser.name || "", "update", "users",
          `${newStatus === "active" ? "Activated" : "Deactivated"} user ${userId}`
        ).catch(() => {});
      }
    } catch (err) {
      toast.error(friendlyError(err, "Failed to update status"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            User Management
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage team members and their access roles
          </p>
        </div>

        {/* Create User Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card-elevated border-border-strong">
            <DialogHeader>
              <DialogTitle className="text-foreground">
                Create New User
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Creates a Firebase Auth account and Firestore profile.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={handleSubmit(onCreateUser)}
              className="space-y-4"
            >
              <div>
                <Label className="text-foreground">Name</Label>
                <Input
                  {...register("name")}
                  placeholder="Full name"
                  className="bg-background border-border-strong text-foreground"
                />
                {errors.name && (
                  <p className="text-red-400 text-sm mt-1">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-foreground">Email</Label>
                <Input
                  {...register("email")}
                  type="email"
                  placeholder="user@example.com"
                  className="bg-background border-border-strong text-foreground"
                />
                {errors.email && (
                  <p className="text-red-400 text-sm mt-1">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-foreground">Password</Label>
                <Input
                  {...register("password")}
                  type="password"
                  placeholder="Min 6 characters"
                  className="bg-background border-border-strong text-foreground"
                />
                {errors.password && (
                  <p className="text-red-400 text-sm mt-1">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <Label className="text-foreground">Role</Label>
                <Select
                  value={selectedRole}
                  onValueChange={(v) =>
                    setValue("role", v as CreateUserFormData["role"])
                  }
                >
                  <SelectTrigger className="bg-background border-border-strong text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card-elevated border-border-strong">
                    {Object.entries(ROLE_CONFIG).map(([key, cfg]) => (
                      <SelectItem
                        key={key}
                        value={key}
                        className="text-foreground"
                      >
                        {cfg.label} â€” {cfg.description}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-foreground">
                  Phone{" "}
                  <span className="text-muted-foreground text-xs">(optional)</span>
                </Label>
                <Input
                  {...register("phone")}
                  placeholder="+91 XXXXX XXXXX"
                  className="bg-background border-border-strong text-foreground"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground"
                  onClick={() => setCreateOpen(false)}
                  disabled={creating}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {creating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4 mr-2" />
                  )}
                  Create User
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="bg-card-elevated border-border-strong">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-4 w-4" />
              <span className="text-xs">Total Users</span>
            </div>
            <p className="text-2xl font-bold text-foreground mt-1">
              {(users || []).length}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card-elevated border-border-strong">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserCheck className="h-4 w-4" />
              <span className="text-xs">Active</span>
            </div>
            <p className="text-2xl font-bold text-green-400 mt-1">
              {totalActive}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card-elevated border-border-strong">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserX className="h-4 w-4" />
              <span className="text-xs">Inactive</span>
            </div>
            <p className="text-2xl font-bold text-muted-foreground mt-1">
              {totalInactive}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card-elevated border-border-strong">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Shield className="h-4 w-4" />
              <span className="text-xs">Admins</span>
            </div>
            <p className="text-2xl font-bold text-red-400 mt-1">
              {admins}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-background border-border-strong text-foreground"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[160px] bg-background border-border-strong text-foreground">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent className="bg-card-elevated border-border-strong">
            <SelectItem value="all" className="text-foreground">
              All Roles
            </SelectItem>
            {Object.entries(ROLE_CONFIG).map(([key, cfg]) => (
              <SelectItem
                key={key}
                value={key}
                className="text-foreground"
              >
                {cfg.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Users Table */}
      <Card className="bg-card-elevated border-border-strong">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !filtered.length ? (
            <div className="text-center py-16">
              <UserCog className="h-12 w-12 text-border-strong mx-auto mb-3" />
              <p className="text-muted-foreground">No users found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border-strong">
                    <TableHead className="text-muted-foreground">Name</TableHead>
                    <TableHead className="text-muted-foreground">Email</TableHead>
                    <TableHead className="text-muted-foreground">Role</TableHead>
                    <TableHead className="text-muted-foreground">Status</TableHead>
                    <TableHead className="text-muted-foreground">Phone</TableHead>
                    <TableHead className="text-muted-foreground">Last Login</TableHead>
                    <TableHead className="text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => {
                    const roleCfg =
                      ROLE_CONFIG[u.role as keyof typeof ROLE_CONFIG];
                    const statusCfg =
                      STATUS_CONFIG[
                        u.status as keyof typeof STATUS_CONFIG
                      ];

                    return (
                      <TableRow key={u.id} className="border-border-strong">
                        <TableCell className="text-foreground font-medium">
                          {u.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {u.email}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            style={{
                              borderColor: `${roleCfg?.color}60`,
                              color: roleCfg?.color,
                              backgroundColor: `${roleCfg?.color}15`,
                            }}
                          >
                            {roleCfg?.label || u.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            style={{
                              borderColor: `${statusCfg?.color}60`,
                              color: statusCfg?.color,
                              backgroundColor: `${statusCfg?.color}15`,
                            }}
                          >
                            {statusCfg?.label || u.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {u.phone || "â€”"}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {u.lastLoginAt
                            ? u.lastLoginAt
                                .toDate()
                                .toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                })
                            : "Never"}
                        </TableCell>
                        <TableCell>
                          {u.id !== dbUser.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={() =>
                                toggleStatus(u.id, u.status)
                              }
                            >
                              {u.status === "active" ? (
                                <ToggleRight className="h-4 w-4 mr-1 text-green-400" />
                              ) : (
                                <ToggleLeft className="h-4 w-4 mr-1 text-muted-foreground" />
                              )}
                              {u.status === "active"
                                ? "Deactivate"
                                : "Activate"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
