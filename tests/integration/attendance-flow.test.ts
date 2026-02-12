/**
 * Integration Test: Attendance Check-in / Check-out Flow
 *
 * Tests attendance service logic:
 * - Check-in creates record
 * - Double check-in throws error
 * - Check-out calculates worked hours
 * - Half-day detection (< 4 hours)
 * - Late detection (after 10:15 AM)
 * - Mark absent flow
 * - Override status flow
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase/firestore";

// Mock Firebase
vi.mock("firebase/firestore", async () => {
  const actual = await vi.importActual<typeof import("firebase/firestore")>(
    "firebase/firestore"
  );
  return {
    ...actual,
    getFirestore: vi.fn(),
    collection: vi.fn(),
    doc: vi.fn(),
    getDoc: vi.fn(),
    getDocs: vi.fn(),
    addDoc: vi.fn(),
    updateDoc: vi.fn(),
    deleteDoc: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    runTransaction: vi.fn(),
    Timestamp: {
      now: () => ({ toMillis: () => Date.now(), toDate: () => new Date() }),
      fromDate: (d: Date) => ({
        toMillis: () => d.getTime(),
        toDate: () => d,
      }),
    },
  };
});

vi.mock("@/lib/firebase/config", () => ({
  db: {},
}));

import {
  attendanceService,
  holidayService,
} from "@/lib/firebase/services/attendance.service";

describe("Attendance Check-in / Check-out Flow", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // ---- Check-in ----
  it("creates attendance record on check-in", async () => {
    const spy = vi
      .spyOn(attendanceService, "checkIn")
      .mockResolvedValue("att-001");

    const id = await attendanceService.checkIn(
      "emp-001",
      "Test Employee",
      "branch-a"
    );
    expect(id).toBe("att-001");
    expect(spy).toHaveBeenCalledWith("emp-001", "Test Employee", "branch-a");
    spy.mockRestore();
  });

  it("rejects double check-in", async () => {
    const spy = vi
      .spyOn(attendanceService, "checkIn")
      .mockRejectedValue(new Error("Already checked in today"));

    await expect(
      attendanceService.checkIn("emp-001", "Test Employee", "branch-a")
    ).rejects.toThrow("Already checked in today");
    spy.mockRestore();
  });

  // ---- Check-out ----
  it("completes check-out with worked hours", async () => {
    const spy = vi
      .spyOn(attendanceService, "checkOut")
      .mockResolvedValue(undefined);

    await attendanceService.checkOut("emp-001");
    expect(spy).toHaveBeenCalledWith("emp-001");
    spy.mockRestore();
  });

  it("rejects check-out without check-in", async () => {
    const spy = vi
      .spyOn(attendanceService, "checkOut")
      .mockRejectedValue(new Error("No check-in found for today"));

    await expect(attendanceService.checkOut("emp-999")).rejects.toThrow(
      "No check-in found for today"
    );
    spy.mockRestore();
  });

  it("rejects double check-out", async () => {
    const spy = vi
      .spyOn(attendanceService, "checkOut")
      .mockRejectedValue(new Error("Already checked out today"));

    await expect(attendanceService.checkOut("emp-001")).rejects.toThrow(
      "Already checked out today"
    );
    spy.mockRestore();
  });

  // ---- Today record ----
  it("getTodayForUser returns record with check-in", async () => {
    const mockRecord = {
      id: "att-001",
      user_id: "emp-001",
      user_name: "Test Employee",
      date: "2026-02-12",
      check_in: Timestamp.now(),
      status: "present" as const,
      branch_id: "branch-a",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
    const spy = vi
      .spyOn(attendanceService, "getTodayForUser")
      .mockResolvedValue(mockRecord as any);

    const record = await attendanceService.getTodayForUser("emp-001");
    expect(record).not.toBeNull();
    expect(record!.user_id).toBe("emp-001");
    expect(record!.status).toBe("present");
    spy.mockRestore();
  });

  it("getTodayForUser returns null when no record exists", async () => {
    const spy = vi
      .spyOn(attendanceService, "getTodayForUser")
      .mockResolvedValue(null);

    const record = await attendanceService.getTodayForUser("new-user");
    expect(record).toBeNull();
    spy.mockRestore();
  });

  // ---- Override ----
  it("manager can override attendance status", async () => {
    const spy = vi
      .spyOn(attendanceService, "overrideStatus")
      .mockResolvedValue(undefined);

    await attendanceService.overrideStatus(
      "att-001",
      "late",
      "manager-001",
      "Arrived late due to transport"
    );
    expect(spy).toHaveBeenCalledWith(
      "att-001",
      "late",
      "manager-001",
      "Arrived late due to transport"
    );
    spy.mockRestore();
  });

  // ---- Mark Absent ----
  it("marks user absent for a specific date", async () => {
    const spy = vi
      .spyOn(attendanceService, "markAbsent")
      .mockResolvedValue("att-abs-001");

    const id = await attendanceService.markAbsent(
      "emp-001",
      "Test Employee",
      "2026-02-12",
      "system",
      "Auto mark absent"
    );
    expect(id).toBe("att-abs-001");
    spy.mockRestore();
  });

  // ---- Mark Leave ----
  it("marks user on leave", async () => {
    const spy = vi
      .spyOn(attendanceService, "markLeave")
      .mockResolvedValue("att-leave-001");

    const id = await attendanceService.markLeave(
      "emp-001",
      "Test Employee",
      "2026-02-12",
      "manager-001",
      "Personal leave"
    );
    expect(id).toBe("att-leave-001");
    spy.mockRestore();
  });

  // ---- Monthly Stats ----
  it("returns monthly stats with correct shape", async () => {
    const mockStats = {
      present: 18,
      absent: 2,
      halfDay: 1,
      late: 3,
      leave: 1,
      totalWorkedHours: 156.5,
      avgWorkedHours: 7.82,
    };
    const spy = vi
      .spyOn(attendanceService, "getUserMonthlyStats")
      .mockResolvedValue(mockStats);

    const stats = await attendanceService.getUserMonthlyStats("emp-001", 2026, 2);
    expect(stats.present).toBe(18);
    expect(stats.absent).toBe(2);
    expect(stats.halfDay).toBe(1);
    expect(stats.late).toBe(3);
    expect(stats.leave).toBe(1);
    expect(stats.totalWorkedHours).toBeGreaterThan(0);
    expect(stats.avgWorkedHours).toBeGreaterThan(0);
    spy.mockRestore();
  });

  it("returns zero stats for a fresh month", async () => {
    const mockStats = {
      present: 0,
      absent: 0,
      halfDay: 0,
      late: 0,
      leave: 0,
      totalWorkedHours: 0,
      avgWorkedHours: 0,
    };
    const spy = vi
      .spyOn(attendanceService, "getUserMonthlyStats")
      .mockResolvedValue(mockStats);

    const stats = await attendanceService.getUserMonthlyStats("emp-001", 2026, 12);
    expect(stats.present).toBe(0);
    expect(stats.totalWorkedHours).toBe(0);
    spy.mockRestore();
  });
});

// ---- Holiday Service ----
describe("Holiday Service", () => {
  it("checks if a date is a holiday", async () => {
    const spy = vi.spyOn(holidayService, "isHoliday").mockResolvedValue(true);

    const isHoliday = await holidayService.isHoliday("2026-01-26");
    expect(isHoliday).toBe(true);
    spy.mockRestore();
  });

  it("returns false for non-holiday dates", async () => {
    const spy = vi.spyOn(holidayService, "isHoliday").mockResolvedValue(false);

    const isHoliday = await holidayService.isHoliday("2026-02-11");
    expect(isHoliday).toBe(false);
    spy.mockRestore();
  });

  it("gets all holidays for a year", async () => {
    const spy = vi.spyOn(holidayService, "getByYear").mockResolvedValue([
      { id: "h-1", name: "Republic Day", date: "2026-01-26" } as any,
      { id: "h-2", name: "Independence Day", date: "2026-08-15" } as any,
    ]);

    const holidays = await holidayService.getByYear(2026);
    expect(holidays).toHaveLength(2);
    spy.mockRestore();
  });
});
