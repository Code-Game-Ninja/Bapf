"use client";

import {
  createContext,
  useContext,
  useEffect,
  ReactNode,
  useMemo,
} from "react";
import { useSettings } from "@/lib/hooks/use-settings";
import { setMaxFileSizeMB } from "@/lib/utils/storage";
import { attendanceService } from "@/lib/firebase/services/attendance.service";

// ---- Types ----

export interface AppSettings {
  // General
  company_name: string;
  company_email: string;
  company_phone: string;
  branch_mode: string;

  // Security
  session_timeout_minutes: number;
  max_file_size_mb: number;

  // Attendance
  late_threshold_time: string;
  working_hours_start: string;
  working_hours_end: string;
  working_days: string;

  // Policy
  auto_policy_number: boolean;
  policy_number_format: string;
  premium_visible_to_manager: boolean;

  // Notifications
  notification_email_enabled: boolean;
  notification_sms_enabled: boolean;
  notification_in_app_enabled: boolean;
  renewal_reminder_days: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  company_name: "BP & AF Insurance Broker Pvt. Ltd.",
  company_email: "info@bpaf.in",
  company_phone: "+91 22 1234 5678",
  branch_mode: "single",
  session_timeout_minutes: 30,
  max_file_size_mb: 50,
  late_threshold_time: "10:15",
  working_hours_start: "09:00",
  working_hours_end: "18:00",
  working_days: "mon,tue,wed,thu,fri,sat",
  auto_policy_number: true,
  policy_number_format: "TYPE-YEAR-NNNN",
  premium_visible_to_manager: true,
  notification_email_enabled: false,
  notification_sms_enabled: false,
  notification_in_app_enabled: true,
  renewal_reminder_days: "30,15,7,1",
};

interface AppSettingsContextType {
  settings: AppSettings;
  loading: boolean;
  getSetting: <K extends keyof AppSettings>(key: K) => AppSettings[K];
}

const AppSettingsContext = createContext<AppSettingsContextType>({
  settings: DEFAULT_SETTINGS,
  loading: true,
  getSetting: (key) => DEFAULT_SETTINGS[key],
});

// ---- Parse helpers ----

function toBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") return val === "true";
  return fallback;
}

function toNum(val: unknown, fallback: number): number {
  if (typeof val === "number") return val;
  const n = parseInt(String(val), 10);
  return isNaN(n) ? fallback : n;
}

function toStr(val: unknown, fallback: string): string {
  if (typeof val === "string" && val.length > 0) return val;
  return fallback;
}

// ---- Provider ----

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const { data: rawSettings, isLoading } = useSettings();

  const settings = useMemo<AppSettings>(() => {
    if (!rawSettings || rawSettings.length === 0) return DEFAULT_SETTINGS;

    // Build a key→value lookup
    const map: Record<string, unknown> = {};
    for (const s of rawSettings) {
      map[s.key] = s.value;
    }

    return {
      // General
      company_name: toStr(map.company_name, DEFAULT_SETTINGS.company_name),
      company_email: toStr(map.company_email, DEFAULT_SETTINGS.company_email),
      company_phone: toStr(map.company_phone, DEFAULT_SETTINGS.company_phone),
      branch_mode: toStr(map.branch_mode, DEFAULT_SETTINGS.branch_mode),

      // Security
      session_timeout_minutes: toNum(map.session_timeout_minutes, DEFAULT_SETTINGS.session_timeout_minutes),
      max_file_size_mb: toNum(map.max_file_size_mb, DEFAULT_SETTINGS.max_file_size_mb),

      // Attendance
      late_threshold_time: toStr(map.late_threshold_time, DEFAULT_SETTINGS.late_threshold_time),
      working_hours_start: toStr(map.working_hours_start, DEFAULT_SETTINGS.working_hours_start),
      working_hours_end: toStr(map.working_hours_end, DEFAULT_SETTINGS.working_hours_end),
      working_days: toStr(map.working_days, DEFAULT_SETTINGS.working_days),

      // Policy
      auto_policy_number: toBool(map.auto_policy_number, DEFAULT_SETTINGS.auto_policy_number),
      policy_number_format: toStr(map.policy_number_format, DEFAULT_SETTINGS.policy_number_format),
      premium_visible_to_manager: toBool(map.premium_visible_to_manager, DEFAULT_SETTINGS.premium_visible_to_manager),

      // Notifications
      notification_email_enabled: toBool(map.notification_email_enabled, DEFAULT_SETTINGS.notification_email_enabled),
      notification_sms_enabled: toBool(map.notification_sms_enabled, DEFAULT_SETTINGS.notification_sms_enabled),
      notification_in_app_enabled: toBool(map.notification_in_app_enabled, DEFAULT_SETTINGS.notification_in_app_enabled),
      renewal_reminder_days: toStr(map.renewal_reminder_days, DEFAULT_SETTINGS.renewal_reminder_days),
    };
  }, [rawSettings]);

  // Apply side effects when settings change
  useEffect(() => {
    setMaxFileSizeMB(settings.max_file_size_mb);
    attendanceService.setLateThreshold(settings.late_threshold_time);
  }, [settings]);

  const value = useMemo<AppSettingsContextType>(() => ({
    settings,
    loading: isLoading,
    getSetting: (key) => settings[key],
  }), [settings, isLoading]);

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
}

// ---- Hook ----

export function useAppSettings() {
  return useContext(AppSettingsContext);
}
