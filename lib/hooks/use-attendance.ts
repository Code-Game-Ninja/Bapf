import useSWR, { mutate } from "swr";
import { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { attendanceService, holidayService, earlyCheckoutService } from "@/lib/services/attendance.service";
import { Attendance, Holiday, EarlyCheckoutRequest } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── SWR-based today hooks (compatible with invalidateAttendance) ──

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

  return useSWR<Attendance[]>(
    userId ? `attendance-today-${userId}-${today}` : null,
    async () => {
      const snap = await getDocs(
        query(
          collection(db, "attendance"),
          where("user_id", "==", userId!),
          where("date", "==", today)
        )
      );
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Attendance));
    },
    { revalidateOnFocus: false, refreshInterval: 10_000 }
  );
}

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

export function useAttendanceByDate(dateStr: string | null) {
  return useFirestoreCollection<Attendance>(
    dateStr ? `attendance-date-${dateStr}` : null,
    "attendance",
    dateStr ? [{ field: "date", operator: "==", value: dateStr }] : undefined
  );
}

// ─── SWR hooks ─────────────────────────────────────────────────────

export function useUserMonthAttendance(
  userId: string | null, year: number, month: number
) {
  return useSWR<Attendance[]>(
    userId ? `attendance-user-${userId}-${year}-${month}` : null,
    () => (userId ? attendanceService.getByUserMonth(userId, year, month) : []),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useUserMonthlyStats(
  userId: string | null, year: number, month: number
) {
  return useSWR(
    userId ? `attendance-stats-${userId}-${year}-${month}` : null,
    () => (userId ? attendanceService.getUserMonthlyStats(userId, year, month) : null),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useUserCalendar(
  userId: string | null, year: number, month: number
) {
  return useSWR<Record<string, Attendance>>(
    userId ? `attendance-calendar-${userId}-${year}-${month}` : null,
    () => (userId ? attendanceService.getUserCalendar(userId, year, month) : {}),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function useTodayStats() {
  const { user } = useAuth();
  return useSWR(
    user ? "attendance-today-stats" : null,
    () => attendanceService.getTodayStats(),
    { revalidateOnFocus: false, refreshInterval: 30000 }
  );
}

export function useHolidays(year: number) {
  const { user } = useAuth();
  return useSWR<Holiday[]>(
    user ? `holidays-${year}` : null,
    () => holidayService.getByYear(year),
    { revalidateOnFocus: false, refreshInterval: 60000 }
  );
}

export function invalidateAttendance() {
  // Revalidate all SWR keys starting with "attendance"
  // Don't pass data arg — just trigger revalidation
  mutate(
    (key: unknown) => typeof key === "string" && key.startsWith("attendance")
  );
}

// ─── Early Checkout Requests ───────────────────────────────────────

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

export function useMyTodayEarlyCheckout(userId: string | null) {
  const [today] = useState(() => new Date().toISOString().split("T")[0]);

  return useSWR<EarlyCheckoutRequest[]>(
    userId ? `early-checkout-mine-${userId}-${today}` : null,
    async () => {
      const snap = await getDocs(
        query(
          collection(db, "early_checkout_requests"),
          where("user_id", "==", userId!),
          where("date", "==", today),
          orderBy("createdAt", "desc")
        )
      );
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as EarlyCheckoutRequest));
    },
    { revalidateOnFocus: false, refreshInterval: 15_000 }
  );
}

export function useEarlyCheckoutsByDate(dateStr: string | null) {
  return useSWR<EarlyCheckoutRequest[]>(
    dateStr ? `early-checkout-date-${dateStr}` : null,
    () => (dateStr ? earlyCheckoutService.getByDate(dateStr) : []),
    { revalidateOnFocus: false, refreshInterval: 30000 }
  );
}

export function invalidateEarlyCheckouts() {
  mutate(
    (key: unknown) => typeof key === "string" && key.startsWith("early-checkout")
  );
}
