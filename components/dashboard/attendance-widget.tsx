"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Clock, LogIn, LogOut, Loader2, CalendarDays, ClockArrowDown } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { attendanceService } from "@/lib/services/attendance.service";
import { auditLogService } from "@/lib/services/audit-log.service";

import {
  useTodayAttendance,
  useMyTodayEarlyCheckout,
  invalidateAttendance,
} from "@/lib/hooks/use-attendance";
import { toast } from "sonner";
import { friendlyError } from "@/lib/helpers/friendly-error";
import { useState } from "react";

function formatTime(ts: Date | string | null | undefined): string {
  if (!ts) return "—";
  try {
    const date = typeof ts === "string" ? new Date(ts) : ts;
    return format(date, "hh:mm a");
  } catch {
    return "—";
  }
}

export function AttendanceWidget() {
  const { user: dbUser } = useAuth();
  const { settings } = useAppSettings();
  const { data: todayRecords, isLoading, mutate: revalidate } = useTodayAttendance(
    dbUser?.id || null
  );
  const { data: earlyCheckoutRequests } = useMyTodayEarlyCheckout(dbUser?.id || null);
  const todayRecord = todayRecords?.[0] ?? null;
  const [loading, setLoading] = useState(false);

  const isCheckedIn = !!todayRecord?.check_in;
  const isCheckedOut = !!todayRecord?.check_out;

  // Check if there's a pending early checkout request
  const pendingEarlyCheckout = earlyCheckoutRequests?.find(
    (req) => req.status === "pending"
  );
  const approvedEarlyCheckout = earlyCheckoutRequests?.find(
    (req) => req.status === "approved"
  );

  const handleAction = async () => {
    if (!dbUser) return;
    try {
      setLoading(true);
      if (!isCheckedIn) {
        const result = await attendanceService.checkIn(
          dbUser.id,
          dbUser.name || dbUser.email
        );
        if (result.check_in && todayRecord) {
          toast.info("Already checked in today");
        } else {
          toast.success("Checked in successfully");
          auditLogService
            .logAction(
              dbUser.id,
              dbUser.name || dbUser.email,
              "create",
              "attendance",
              `Checked in for ${dbUser.name || dbUser.email}`
            )
            .catch(() => {});
        }
      } else if (!isCheckedOut) {
        await attendanceService.checkOut(dbUser.id);
        toast.success("Checked out successfully");
        auditLogService
          .logAction(
            dbUser.id,
            dbUser.name || dbUser.email,
            "update",
            "attendance",
            `Checked out for ${dbUser.name || dbUser.email}`
          )
          .catch(() => {});
      }
      // Directly revalidate this hook's SWR cache
      await revalidate();
      // Also invalidate other attendance-related hooks (stats, etc.)
      invalidateAttendance();
    } catch (err) {
      toast.error(friendlyError(err, "Action failed"));
    } finally {
      setLoading(false);
    }
  };

  if (!dbUser) return null;

  return (
    <Card className="bg-card-elevated border-border-strong">
      <CardHeader className="pb-2">
        <CardTitle className="text-foreground text-sm font-[family-name:var(--font-cabin)] uppercase tracking-wider flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          Attendance
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Office hours from settings */}
        <p className="text-[10px] text-muted-foreground">
          Office: {settings.office_start_time} – {settings.office_end_time}
        </p>

        {/* Status and times */}
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground space-y-1">
            {isCheckedIn ? (
              <>
                <p className="flex items-center gap-1.5">
                  <span className="text-green-400 font-medium">Checked In</span>{" "}
                  at {formatTime(todayRecord?.check_in)}
                  {todayRecord?.status === "late" && (
                    <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Late</Badge>
                  )}
                  {todayRecord?.status === "present" && (
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-green-500 text-green-500">On Time</Badge>
                  )}
                </p>
                {isCheckedOut && (
                  <p>
                    <span className="text-amber-400 font-medium">
                      Checked Out
                    </span>{" "}
                    at {formatTime(todayRecord?.check_out)}
                  </p>
                )}
                {todayRecord?.worked_hours != null && (
                  <p className="text-foreground/70">
                    Worked: {todayRecord.worked_hours}h
                  </p>
                )}
              </>
            ) : (
              <p className="text-foreground/60">Not checked in yet</p>
            )}
          </div>

          {/* Action button */}
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : isCheckedIn && isCheckedOut ? (
            <Button disabled variant="outline" size="sm">
              <LogOut className="h-4 w-4 mr-2" />
              Day Complete
            </Button>
          ) : isCheckedIn && pendingEarlyCheckout ? (
            <div className="flex flex-col items-end gap-1">
              <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-amber-500 text-amber-500">
                <ClockArrowDown className="h-3 w-3 mr-1" />
                Early Leave Pending
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                {formatTime(pendingEarlyCheckout.createdAt)}
              </span>
            </div>
          ) : isCheckedIn && approvedEarlyCheckout && !isCheckedOut ? (
            <div className="flex flex-col items-end gap-1">
              <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-green-500 text-green-500">
                <ClockArrowDown className="h-3 w-3 mr-1" />
                Early Leave Approved
              </Badge>
              <Button
                onClick={handleAction}
                disabled={loading}
                variant="destructive"
                size="sm"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4 mr-2" />
                )}
                Check Out
              </Button>
            </div>
          ) : (
            <Button
              onClick={handleAction}
              disabled={loading}
              variant={isCheckedIn ? "destructive" : "default"}
              size="sm"
              className={
                !isCheckedIn
                  ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                  : ""
              }
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : isCheckedIn ? (
                <LogOut className="h-4 w-4 mr-2" />
              ) : (
                <LogIn className="h-4 w-4 mr-2" />
              )}
              {isCheckedIn ? "Check Out" : "Check In"}
            </Button>
          )}
        </div>

        {/* Link to full attendance page */}
        <Link
          href="/dashboard/attendance"
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors pt-1 border-t border-border"
        >
          <CalendarDays className="h-3.5 w-3.5" />
          View full attendance
        </Link>
      </CardContent>
    </Card>
  );
}
