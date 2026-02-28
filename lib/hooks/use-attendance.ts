import useSWR, { mutate } from "swr";
import { useState, useEffect, useMemo } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { holidayService, earlyCheckoutService } from "@/lib/services/attendance.service";
import { Attendance, Holiday, EarlyCheckoutRequest } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── Real-time Firestore hooks (onSnapshot — instant sync) ──────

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

// ─── Real-time month attendance ────────────────────────────────────

export function useUserMonthAttendance(
  userId: string | null, year: number, month: number
) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = `${year}-${String(month).padStart(2, "0")}-31`;
  return useFirestoreCollection<Attendance>(
    userId ? `attendance-user-${userId}-${year}-${month}` : null,
    "attendance",
    userId
      ? [
          { field: "user_id", operator: "==", value: userId },
          { field: "date", operator: ">=", value: start },
          { field: "date", operator: "<=", value: end },
        ]
      : undefined,
    "date",
    "asc"
  );
}

export function useTodayStats() {
  const { data: todayAll, isLoading, error } = useTodayAllAttendance();
  const data = useMemo(() => {
    if (!todayAll) return undefined;
    const today = new Date().toISOString().split("T")[0];
    const present = todayAll.filter((r) => r.status === "present").length;
    const absent = todayAll.filter((r) => r.status === "absent").length;
    const late = todayAll.filter((r) => r.status === "late").length;
    const halfDay = todayAll.filter((r) => r.status === "half-day").length;
    const leave = todayAll.filter((r) => r.status === "leave").length;
    return { present, absent, late, halfDay, leave, total: todayAll.length, date: today };
  }, [todayAll]);
  return { data, isLoading, error };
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
