import { Timestamp } from "firebase/firestore";
import { BaseFirestoreService, QueryFilter } from "./base.service";
import { Attendance, AttendanceStatus, Holiday } from "@/lib/types";

// ---- Holiday Service ----

class HolidayService extends BaseFirestoreService<Holiday> {
  constructor() {
    super("holidays");
  }

  /** Get all holidays for a year */
  async getByYear(year: number): Promise<Holiday[]> {
    const start = `${year}-01-01`;
    const end = `${year}-12-31`;

    return this.getAll([
      { field: "date", operator: ">=", value: start },
      { field: "date", operator: "<=", value: end },
    ]);
  }

  /** Check if a date is a holiday */
  async isHoliday(dateStr: string): Promise<boolean> {
    const results = await this.getAll([
      { field: "date", operator: "==", value: dateStr },
    ]);
    return results.length > 0;
  }

  /** Create a holiday */
  async createHoliday(data: {
    name: string;
    date: string;
    isRecurring: boolean;
  }): Promise<string> {
    return this.create(
      data as Omit<Holiday, "id" | "createdAt" | "updatedAt">
    );
  }
}

// ---- Attendance Service ----

class AttendanceService extends BaseFirestoreService<Attendance> {
  constructor() {
    super("attendance");
  }

  // ---- Check-in / Check-out ----

  /**
   * Check in for today. Creates or finds today's attendance record.
   */
  async checkIn(
    userId: string,
    userName: string,
    branchId?: string
  ): Promise<string> {
    const today = this.todayISO();
    const existing = await this.getByUserAndDate(userId, today);

    if (existing) {
      if (existing.check_in) {
        throw new Error("Already checked in today");
      }
      // Update existing record
      await this.update(existing.id, {
        check_in: Timestamp.now(),
        status: this.determineCheckInStatus(),
      } as Partial<Attendance>);
      return existing.id;
    }

    return this.create({
      user_id: userId,
      user_name: userName,
      date: today,
      check_in: Timestamp.now(),
      status: this.determineCheckInStatus(),
      ...(branchId ? { branch_id: branchId } : {}),
    } as Omit<Attendance, "id" | "createdAt" | "updatedAt">);
  }

  /**
   * Check out for today. Updates worked hours.
   */
  async checkOut(userId: string): Promise<void> {
    const today = this.todayISO();
    const record = await this.getByUserAndDate(userId, today);

    if (!record) throw new Error("No check-in found for today");
    if (!record.check_in) throw new Error("You haven't checked in yet");
    if (record.check_out) throw new Error("Already checked out today");

    const checkOutTime = Timestamp.now();
    const workedMs =
      checkOutTime.toMillis() - record.check_in.toMillis();
    const workedHours = Math.round((workedMs / (1000 * 60 * 60)) * 100) / 100;

    await this.update(record.id, {
      check_out: checkOutTime,
      worked_hours: workedHours,
      status:
        workedHours < 4
          ? ("half-day" as AttendanceStatus)
          : record.status,
    } as Partial<Attendance>);
  }

  // ---- Read ----

  /** Get a user's attendance for a specific date */
  async getByUserAndDate(
    userId: string,
    dateStr: string
  ): Promise<Attendance | null> {
    const results = await this.getAll([
      { field: "user_id", operator: "==", value: userId },
      { field: "date", operator: "==", value: dateStr },
    ]);
    return results[0] || null;
  }

  /** Get all attendance records for a user within a date range */
  async getByUserBetween(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<Attendance[]> {
    return this.getAll([
      { field: "user_id", operator: "==", value: userId },
      { field: "date", operator: ">=", value: startDate },
      { field: "date", operator: "<=", value: endDate },
    ]);
  }

  /** Get all attendance records for a specific date (all users) */
  async getByDate(dateStr: string): Promise<Attendance[]> {
    return this.getAll(
      [{ field: "date", operator: "==", value: dateStr }],
      "user_name",
      "asc"
    );
  }

  /** Get attendance for a user in a specific month */
  async getByUserMonth(
    userId: string,
    year: number,
    month: number
  ): Promise<Attendance[]> {
    const start = `${year}-${String(month).padStart(2, "0")}-01`;
    const end = `${year}-${String(month).padStart(2, "0")}-31`;

    return this.getByUserBetween(userId, start, end);
  }

  /** Get today's attendance for all users */
  async getTodayAll(): Promise<Attendance[]> {
    return this.getByDate(this.todayISO());
  }

  /** Get today's record for a specific user */
  async getTodayForUser(userId: string): Promise<Attendance | null> {
    return this.getByUserAndDate(userId, this.todayISO());
  }

  // ---- Admin Overrides ----

  /** Override a user's attendance status (admin/manager) */
  async overrideStatus(
    attendanceId: string,
    status: AttendanceStatus,
    overrideBy: string,
    reason: string
  ): Promise<void> {
    await this.update(attendanceId, {
      status,
      override_by: overrideBy,
      override_reason: reason,
    } as Partial<Attendance>);
  }

  /** Mark a user absent for a specific date */
  async markAbsent(
    userId: string,
    userName: string,
    dateStr: string,
    markedBy?: string,
    reason?: string
  ): Promise<string> {
    const existing = await this.getByUserAndDate(userId, dateStr);

    if (existing) {
      await this.update(existing.id, {
        status: "absent" as AttendanceStatus,
        override_by: markedBy,
        override_reason: reason,
      } as Partial<Attendance>);
      return existing.id;
    }

    return this.create({
      user_id: userId,
      user_name: userName,
      date: dateStr,
      status: "absent" as AttendanceStatus,
      override_by: markedBy,
      override_reason: reason,
    } as Omit<Attendance, "id" | "createdAt" | "updatedAt">);
  }

  /** Mark a user on leave */
  async markLeave(
    userId: string,
    userName: string,
    dateStr: string,
    markedBy?: string,
    reason?: string
  ): Promise<string> {
    const existing = await this.getByUserAndDate(userId, dateStr);

    if (existing) {
      await this.update(existing.id, {
        status: "leave" as AttendanceStatus,
        override_by: markedBy,
        override_reason: reason,
      } as Partial<Attendance>);
      return existing.id;
    }

    return this.create({
      user_id: userId,
      user_name: userName,
      date: dateStr,
      status: "leave" as AttendanceStatus,
      override_by: markedBy,
      override_reason: reason,
    } as Omit<Attendance, "id" | "createdAt" | "updatedAt">);
  }

  // ---- Stats ----

  /** Get monthly stats for a user */
  async getUserMonthlyStats(
    userId: string,
    year: number,
    month: number
  ): Promise<{
    present: number;
    absent: number;
    halfDay: number;
    late: number;
    leave: number;
    totalWorkedHours: number;
    avgWorkedHours: number;
  }> {
    const records = await this.getByUserMonth(userId, year, month);

    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const halfDay = records.filter((r) => r.status === "half-day").length;
    const late = records.filter((r) => r.status === "late").length;
    const leave = records.filter((r) => r.status === "leave").length;
    const totalWorkedHours = records.reduce(
      (sum, r) => sum + (r.worked_hours || 0),
      0
    );
    const workingDays = records.filter(
      (r) => r.status === "present" || r.status === "late" || r.status === "half-day"
    ).length;

    return {
      present,
      absent,
      halfDay,
      late,
      leave,
      totalWorkedHours: Math.round(totalWorkedHours * 100) / 100,
      avgWorkedHours:
        workingDays > 0
          ? Math.round((totalWorkedHours / workingDays) * 100) / 100
          : 0,
    };
  }

  /** Get today's overview stats (for admin dashboard) */
  async getTodayStats(): Promise<{
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    leave: number;
    notMarked: number;
    total: number;
  }> {
    const todayRecords = await this.getTodayAll();

    return {
      present: todayRecords.filter((r) => r.status === "present").length,
      absent: todayRecords.filter((r) => r.status === "absent").length,
      late: todayRecords.filter((r) => r.status === "late").length,
      halfDay: todayRecords.filter((r) => r.status === "half-day").length,
      leave: todayRecords.filter((r) => r.status === "leave").length,
      notMarked: 0, // Will be derived from total users - records
      total: todayRecords.length,
    };
  }

  /**
   * Get grouped calendar data for a user (one month).
   * Returns Record<"YYYY-MM-DD", Attendance>
   */
  async getUserCalendar(
    userId: string,
    year: number,
    month: number
  ): Promise<Record<string, Attendance>> {
    const records = await this.getByUserMonth(userId, year, month);
    const map: Record<string, Attendance> = {};

    for (const r of records) {
      map[r.date] = r;
    }

    return map;
  }

  // ---- Helpers ----

  private todayISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /**
   * Set the late threshold time (HH:mm format).
   * Called from AppSettingsProvider when admin changes the setting.
   */
  setLateThreshold(time: string) {
    this._lateThresholdTime = time;
  }

  private _lateThresholdTime: string = "10:15";

  private determineCheckInStatus(): AttendanceStatus {
    const now = new Date();
    const hour = now.getHours();
    const minutes = now.getMinutes();

    // Parse configured late threshold
    const [threshHour, threshMin] = this._lateThresholdTime.split(":").map(Number);
    const thH = isNaN(threshHour) ? 10 : threshHour;
    const thM = isNaN(threshMin) ? 15 : threshMin;

    // Late if after threshold time
    if (hour > thH || (hour === thH && minutes > thM)) {
      return "late";
    }
    return "present";
  }
}

export const attendanceService = new AttendanceService();
export const holidayService = new HolidayService();
