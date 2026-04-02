"use client";

import { useState } from "react";
import { UsersRound, Users, UserCheck, ChevronRight, UserPlus, UserMinus, Loader2, Search } from "lucide-react";
import { useAuth } from "@/lib/context/auth-context";
import { useTeamHierarchy } from "@/lib/hooks/use-performance";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { userService } from "@/lib/services/user.service";
import { toast } from "sonner";

type TeamMember = {
  id: string;
  name: string;
  role: string;
  designation?: string;
  mapped_manager_id?: string | null;
  mapped_bqp_id?: string | null;
  status: string;
  branch_id?: string;
};

export default function TeamPage() {
  const { role, user: currentUser } = useAuth();
  const { data: team, isLoading, mutate } = useTeamHierarchy();
  const isAdmin = role === "admin";

  // Assign dialog state
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedManager, setSelectedManager] = useState<TeamMember | null>(null);
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
  const [managerPickerOpen, setManagerPickerOpen] = useState(false);
  const [managerSearch, setManagerSearch] = useState("");

  // Group by role
  const admins = (team ?? []).filter(u => u.role === "admin");
  const managers = (team ?? []).filter(u => u.role === "manager");
  const employees = (team ?? []).filter(u => u.role === "employee");

  // Build manager → employee mapping
  const managerMap: Record<string, TeamMember[]> = {};
  (team ?? []).forEach(u => {
    const managerId = u.mapped_manager_id;
    if (managerId) {
      if (!managerMap[managerId]) managerMap[managerId] = [];
      managerMap[managerId]!.push(u);
    }
  });

  // Get unassigned employees
  const assignedIds = new Set(Object.values(managerMap).flat().map(u => u?.id));
  const unassigned = employees.filter(e => !assignedIds.has(e.id));

  // Handle assign to manager
  const handleAssignToManager = async (employeeId: string, managerId: string) => {
    setAssigningUserId(employeeId);
    try {
      await userService.assignToManager(employeeId, managerId);
      toast.success("Employee assigned to manager");
      mutate(); // Refresh team data
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to assign");
    } finally {
      setAssigningUserId(null);
      setAssignDialogOpen(false);
      setSelectedManager(null);
    }
  };

  // Handle remove from team
  const handleRemoveFromTeam = async (employeeId: string) => {
    setAssigningUserId(employeeId);
    try {
      await userService.assignToManager(employeeId, null);
      toast.success("Employee removed from team");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove");
    } finally {
      setAssigningUserId(null);
    }
  };

  // Filter managers for picker
  const filteredManagers = managers.filter(m =>
    m.name.toLowerCase().includes(managerSearch.toLowerCase())
  );

  // Employee card with assign button
  const EmployeeCard = ({ emp, showAssignButton = false, showRemoveButton = false, managerId }: { emp: TeamMember; showAssignButton?: boolean; showRemoveButton?: boolean; managerId?: string }) => (
    <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-3 group">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground text-xs font-medium flex-shrink-0">{emp.name.charAt(0)}</div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{emp.name}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-[10px] capitalize">{emp.role}</Badge>
            {emp.designation && <Badge variant="outline" className="text-[10px] capitalize">{emp.designation}</Badge>}
          </div>
        </div>
      </div>
      {isAdmin && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {showAssignButton && (
            <Popover open={managerPickerOpen && assignDialogOpen && !selectedManager} onOpenChange={(o) => { if (!o) { setAssignDialogOpen(false); setSelectedManager(null); } }}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => { setAssignDialogOpen(true); setSelectedManager(null); setManagerPickerOpen(true); }}
                  disabled={assigningUserId === emp.id}
                >
                  {assigningUserId === emp.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3 mr-1" />}
                  Assign
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[250px] p-0" align="end">
                <Command>
                  <CommandInput placeholder="Search manager..." value={managerSearch} onValueChange={setManagerSearch} />
                  <CommandList className="max-h-[200px]">
                    <CommandEmpty>No managers found</CommandEmpty>
                    <CommandGroup heading="Managers">
                      {filteredManagers.map(m => (
                        <CommandItem
                          key={m.id}
                          value={m.name}
                          onSelect={() => {
                            handleAssignToManager(emp.id, m.id);
                            setManagerPickerOpen(false);
                          }}
                          className="cursor-pointer"
                        >
                          <div className="w-6 h-6 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 text-xs mr-2">{m.name.charAt(0)}</div>
                          {m.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          )}
          {showRemoveButton && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-red-400 hover:text-red-300"
              onClick={() => handleRemoveFromTeam(emp.id)}
              disabled={assigningUserId === emp.id}
            >
              {assigningUserId === emp.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserMinus className="w-3 h-3 mr-1" />}
              Remove
            </Button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">Team Hierarchy</h1>
          <p className="text-muted-foreground text-sm mt-1">{(team ?? []).length} active members</p>
        </div>
        {isAdmin && unassigned.length > 0 && (
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400 text-xs">
            {unassigned.length} unassigned
          </Badge>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</div>
      ) : (
        <div className="space-y-6">
          {/* Admins */}
          {admins.length > 0 && (
            <div>
              <h2 className="font-cabin font-bold text-foreground text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-red-400" /> Administrators
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {admins.map(u => (
                  <div key={u.id} className="bg-card border border-border rounded-xl p-4 border-l-4 border-l-red-500/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-400 font-bold text-sm">{u.name.charAt(0)}</div>
                      <div>
                        <p className="font-medium text-foreground">{u.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge variant="outline" className="text-xs bg-red-500/10 text-red-400">Admin</Badge>
                          {u.designation && <Badge variant="outline" className="text-xs capitalize">{u.designation}</Badge>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Managers & their teams */}
          {managers.length > 0 && (
            <div>
              <h2 className="font-cabin font-bold text-foreground text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-400" /> Managers & Teams
              </h2>
              <div className="space-y-4">
                {managers.map(mgr => {
                  const teamMembers = managerMap[mgr.id] ?? [];
                  return (
                    <div key={mgr.id} className="bg-card border border-border rounded-xl overflow-hidden">
                      <div className="p-4 border-b border-border border-l-4 border-l-blue-500/50">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold text-sm">{mgr.name.charAt(0)}</div>
                            <div>
                              <p className="font-medium text-foreground">{mgr.name}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-400">Manager</Badge>
                                {mgr.designation && <Badge variant="outline" className="text-xs capitalize">{mgr.designation}</Badge>}
                                <span className="text-xs text-muted-foreground">{teamMembers.length} team member{teamMembers.length !== 1 ? "s" : ""}</span>
                              </div>
                            </div>
                          </div>
                          {isAdmin && unassigned.length > 0 && (
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className="h-8 text-xs">
                                  <UserPlus className="w-3 h-3 mr-1" /> Add Member
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-[280px] p-0" align="end">
                                <Command>
                                  <CommandInput placeholder="Search employee..." />
                                  <CommandList className="max-h-[250px]">
                                    <CommandEmpty>No unassigned employees</CommandEmpty>
                                    <CommandGroup heading="Unassigned Employees">
                                      {unassigned.map(emp => (
                                        <CommandItem
                                          key={emp.id}
                                          value={emp.name}
                                          onSelect={() => handleAssignToManager(emp.id, mgr.id)}
                                          className="cursor-pointer"
                                          disabled={assigningUserId === emp.id}
                                        >
                                          <div className="w-6 h-6 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground text-xs mr-2">{emp.name.charAt(0)}</div>
                                          <div className="flex-1">
                                            <p className="text-sm">{emp.name}</p>
                                            {emp.designation && <p className="text-[10px] text-muted-foreground capitalize">{emp.designation}</p>}
                                          </div>
                                          {assigningUserId === emp.id && <Loader2 className="w-3 h-3 animate-spin" />}
                                        </CommandItem>
                                      ))}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                          )}
                        </div>
                      </div>
                      {teamMembers.length > 0 ? (
                        <div className="divide-y divide-border">
                          {teamMembers.map(emp => (
                            <div key={emp.id} className="flex items-center justify-between gap-3 p-3 pl-12 hover:bg-muted/30 transition-colors group">
                              <div className="flex items-center gap-3 min-w-0">
                                <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                                <div className="w-8 h-8 rounded-full bg-muted/50 flex items-center justify-center text-muted-foreground text-xs font-medium flex-shrink-0">{emp.name.charAt(0)}</div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-foreground truncate">{emp.name}</p>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="text-[10px] capitalize">{emp.role}</Badge>
                                    {emp.designation && <Badge variant="outline" className="text-[10px] capitalize">{emp.designation}</Badge>}
                                  </div>
                                </div>
                              </div>
                              {isAdmin && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs text-red-400 hover:text-red-300 opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={() => handleRemoveFromTeam(emp.id)}
                                  disabled={assigningUserId === emp.id}
                                >
                                  {assigningUserId === emp.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserMinus className="w-3 h-3" />}
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 text-center text-muted-foreground text-sm">
                          No team members assigned
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unassigned Employees */}
          {unassigned.length > 0 && (
            <div>
              <h2 className="font-cabin font-bold text-foreground text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                <UsersRound className="w-4 h-4 text-yellow-400" /> Unassigned Employees
                <Badge variant="outline" className="ml-2 bg-yellow-500/10 text-yellow-400 text-[10px]">{unassigned.length}</Badge>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {unassigned.map(emp => (
                  <EmployeeCard key={emp.id} emp={emp} showAssignButton={isAdmin} />
                ))}
              </div>
            </div>
          )}

          {/* Empty state */}
          {admins.length === 0 && managers.length === 0 && employees.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No active team members found</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
