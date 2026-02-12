import useSWR, { mutate } from "swr";
import {
  attendanceService,
  holidayService,
} from "@/lib/firebase/services/attendance.service";
import { Attendance, Holiday } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";

/**
 * SWR hook: Get today's attendance record for a user
 */
export function useTodayAttendance(userId: string | null) {
  return useSWR<Attendance | null>(
    userId ? `attendance-today-${userId}` : null,
    () => (userId ? attendanceService.getTodayForUser(userId) : null),
    {
      revalidateOnFocus: true,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Get all attendance records for today (admin view)
 */
export function useTodayAllAttendance() {
  const { user } = useAuth();
  return useSWR<Attendance[]>(
    user ? "attendance-today-all" : null,
    () => attendanceService.getTodayAll(),
    {
      revalidateOnFocus: true,
      refreshInterval: 30000,
    }
  );
}

/**
 * SWR hook: Get attendance for a specific date
 */
export function useAttendanceByDate(dateStr: string | null) {
  return useSWR<Attendance[]>(
    dateStr ? `attendance-date-${dateStr}` : null,
    () => (dateStr ? attendanceService.getByDate(dateStr) : []),
    { revalidateOnFocus: false }
  );
}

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
    { revalidateOnFocus: false }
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
      revalidateOnFocus: true,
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
    { revalidateOnFocus: false }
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
