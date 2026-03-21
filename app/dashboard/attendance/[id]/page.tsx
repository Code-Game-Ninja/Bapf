"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { useAuth } from "@/lib/context/auth-context";
import { useAppSettings } from "@/lib/context/app-settings-context";
import { attendanceService } from "@/lib/services/attendance.service";
import { useRealtimeSubscription } from "@/lib/hooks/use-realtime";
import { Attendance } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import {
  AttendanceStatusBadge,
  OverrideDialog,
} from "@/components/attendance/attendance-actions";
import {
  ArrowLeft,
  Clock,
  User,
  Calendar,
  MapPin,
  Shield,
  Loader2,
} from "lucide-react";

export default function AttendanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user: dbUser } = useAuth();
  const { settings } = useAppSettings();
  const router = useRouter();
  const isAdminOrManager = dbUser?.role === "admin" || dbUser?.role === "manager";

  const attendanceSwr = useSWR<Attendance | null>(
    `attendance-detail-${id}`,
    () => attendanceService.getById(id),
    { revalidateOnFocus: true }
  );
  useRealtimeSubscription(attendanceSwr, "attendance", `id=eq.${id}`);
  const { data: record, isLoading } = attendanceSwr;

  const formatTime = (ts?: string | Date | null) => {
    if (!ts) return "—";
    const d = typeof ts === "string" ? new Date(ts) : ts;
    return d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr + "T00:00:00"), "EEEE, dd MMMM yyyy");
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!record) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Record not found</p>
        <Button
          variant="ghost"
          className="mt-4 text-primary"
          onClick={() => router.push("/dashboard/attendance")}
        >
          Back to Attendance
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard/attendance")}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Attendance Detail
          </h1>
          <p className="text-muted-foreground text-sm">{formatDate(record.date)}</p>
        </div>
        <AttendanceStatusBadge status={record.status} />
        {isAdminOrManager && (
          <OverrideDialog
            attendance={record}
            adminId={dbUser?.id || ""}
            adminName={dbUser?.name || dbUser?.email || ""}
          />
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Employee Info */}
        <Card className="bg-card-elevated border-border-strong">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Employee Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Name" value={record.user_name || "Unknown"} />
            <InfoRow label="User ID" value={record.user_id} />
            {settings.multi_branch_enabled && record.branch_id && (
              <InfoRow
                label="Branch"
                value={record.branch_id}
                icon={<MapPin className="h-3.5 w-3.5" />}
              />
            )}
          </CardContent>
        </Card>

        {/* Time Info */}
        <Card className="bg-card-elevated border-border-strong">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Time Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Date" value={formatDate(record.date)} />
            <InfoRow label="Check In" value={formatTime(record.check_in)} />
            <InfoRow label="Check Out" value={formatTime(record.check_out)} />
            <InfoRow
              label="Worked Hours"
              value={
                record.worked_hours != null
                  ? `${record.worked_hours} hours`
                  : "—"
              }
            />
          </CardContent>
        </Card>

        {/* Override Info (if any) */}
        {record.override_by && (
          <Card className="bg-card-elevated border-border-strong md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground text-lg flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                Override Info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="Overridden By" value={record.override_by} />
              <InfoRow
                label="Reason"
                value={record.override_reason || "N/A"}
              />
            </CardContent>
          </Card>
        )}

        {/* Metadata */}
        <Card className="bg-card-elevated border-border-strong md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Record Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Record ID" value={record.id} />
            {record.createdAt && (
              <InfoRow
                label="Created"
                value={(() => { const d = new Date(record.createdAt); return isNaN(d.getTime()) ? "-" : d.toLocaleString("en-IN"); })()}
              />
            )}
            {record.updatedAt && (
              <InfoRow
                label="Updated"
                value={(() => { const d = new Date(record.updatedAt); return isNaN(d.getTime()) ? "-" : d.toLocaleString("en-IN"); })()}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---- Helper ----

function InfoRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm text-foreground text-right flex items-center gap-1.5">
        {icon}
        {value}
      </span>
    </div>
  );
}
