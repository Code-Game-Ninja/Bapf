import useSWR, { mutate } from "swr";
import {
  attendanceService,
  holidayService,
} from "@/lib/firebase/services/attendance.service";
import { earlyCheckoutService } from "@/lib/firebase/services/early-checkout.service";
import { Attendance, Holiday, EarlyCheckoutRequest } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── Real-time hooks (onSnapshot) ──────────────────────────────────

/**
 * Real-time: today's attendance record for a user
 */
import { useState, useEffect } from "react";
// ... imports

/**
 * Real-time: today's attendance record for a user
 */
export function useTodayAttendance(userId: string | null) {
  const [today, setToday] = useState(() => new Date().toISOString().split("T")[0]);

  useEffect(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    const timer = setTimeout(() => {
      setToday(new Date().toISOString().split("T")[0]);
    }, msUntilMidnight);

    return () => clearTimeout(timer);
  }, [today]);

  return useFirestoreCollection<Attendance>(
    userId ? `attendance-today-${userId}-${today}` : null,
    "attendance",
    userId
      ? [
          { field: "user_id", operator: "==", value: userId },
          { field: "date", operator: "==", value: today },
        ]
      : undefined
  );
}

/**
 * Real-time: all attendance records for today (admin view)
 */
export function useTodayAllAttendance() {
  const { user } = useAuth();
  const [today, setToday] = useState(() => new Date().toISOString().split("T")[0]);

  useEffect(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    const timer = setTimeout(() => {
      setToday(new Date().toISOString().split("T")[0]);
    }, msUntilMidnight);

    return () => clearTimeout(timer);
  }, [today]);

  return useFirestoreCollection<Attendance>(
    user ? `attendance-today-all-${today}` : null,
    "attendance",
    [{ field: "date", operator: "==", value: today }]
  );
}

/**
 * Real-time: attendance for a specific date
 */
export function useAttendanceByDate(dateStr: string | null) {
  return useFirestoreCollection<Attendance>(
    dateStr ? `attendance-date-${dateStr}` : null,
    "attendance",
    dateStr ? [{ field: "date", operator: "==", value: dateStr }] : undefined
  );
}

// ─── SWR polling hooks (derived / aggregated) ──────────────────────

/**
 * SWR hook: Get user's attendance for a month
 */
export function useUserMonthAttendance(
  userId: string | null,
  year: number,
  month: number
) {
  return useSWR<Attendance[]>(
    userId ? `attendance-user-${userId}-${year}-${month}` : null,
    () =>
      userId
        ? attendanceService.getByUserMonth(userId, year, month)
        : [],
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

/**
 * SWR hook: User monthly stats
 */
export function useUserMonthlyStats(
  userId: string | null,
  year: number,
  month: number
) {
  return useSWR(
    userId ? `attendance-stats-${userId}-${year}-${month}` : null,
    () =>
      userId
        ? attendanceService.getUserMonthlyStats(userId, year, month)
        : null,
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: User calendar data (map of date → attendance)
 */
export function useUserCalendar(
  userId: string | null,
  year: number,
  month: number
) {
  return useSWR<Record<string, Attendance>>(
    userId ? `attendance-calendar-${userId}-${year}-${month}` : null,
    () =>
      userId
        ? attendanceService.getUserCalendar(userId, year, month)
        : {},
    {
      revalidateOnFocus: false,
      refreshInterval: 60000,
    }
  );
}

/**
 * SWR hook: Today's stats (admin dashboard)
 */
export function useTodayStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "attendance-today-stats" : null,
    () => attendanceService.getTodayStats(),
    {
      revalidateOnFocus: false,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Get holidays for a year
 */
export function useHolidays(year: number) {
  const { user } = useAuth();
  return useSWR<Holiday[]>(
    user ? `holidays-${year}` : null,
    () => holidayService.getByYear(year),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

/**
 * Invalidate all attendance-related SWR caches
 */
export function invalidateAttendance() {
  mutate(
    (key: string) =>
      typeof key === "string" && key.startsWith("attendance"),
    undefined,
    { revalidate: true }
  );
}

// ─── Early Checkout Requests ───────────────────────────────────────

/**
 * Real-time: pending early checkout requests (admin view)
 */
export function usePendingEarlyCheckouts() {
  const { user } = useAuth();
  return useFirestoreCollection<EarlyCheckoutRequest>(
    user ? "early-checkout-pending" : null,
    "early_checkout_requests",
    [{ field: "status", operator: "==", value: "pending" }],
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: today's early checkout request for current user
 */
export function useMyTodayEarlyCheckout(userId: string | null) {
  const [today] = useState(() => new Date().toISOString().split("T")[0]);

  return useFirestoreCollection<EarlyCheckoutRequest>(
    userId ? `early-checkout-mine-${userId}-${today}` : null,
    "early_checkout_requests",
    userId
      ? [
          { field: "user_id", operator: "==", value: userId },
          { field: "date", operator: "==", value: today },
        ]
      : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * SWR: all early checkout requests for a date (admin)
 */
export function useEarlyCheckoutsByDate(dateStr: string | null) {
  return useSWR<EarlyCheckoutRequest[]>(
    dateStr ? `early-checkout-date-${dateStr}` : null,
    () => (dateStr ? earlyCheckoutService.getByDate(dateStr) : []),
    { revalidateOnFocus: false, refreshInterval: 30000 }
  );
}

export function invalidateEarlyCheckouts() {
  mutate(
    (key: string) =>
      typeof key === "string" && key.startsWith("early-checkout"),
    undefined,
    { revalidate: true }
  );
}
