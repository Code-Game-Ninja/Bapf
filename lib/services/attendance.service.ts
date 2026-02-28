/**
 * Firestore Attendance, Holiday & Early Checkout Services
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getDoc, setDoc, serverTimestamp, Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Attendance, AttendanceStatus, Holiday } from "@/lib/types";
import { stripUndefined } from "@/lib/helpers/firestore-helpers";

// ── Attendance ───────────────────────────────────────────────────

export async function createAttendance(data: Omit<Attendance, "id" | "createdAt" | "updatedAt">): Promise<Attendance> {
  const ref = await addDoc(collection(db, "attendance"), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Attendance;
}

export async function updateAttendance(id: string, data: Partial<Attendance>): Promise<void> {
  await updateDoc(doc(db, "attendance", id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function getAttendanceByDate(date: string): Promise<Attendance[]> {
  const snap = await getDocs(query(collection(db, "attendance"), where("date", "==", date)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Attendance));
}

export async function getUserAttendanceByMonth(userId: string, year: number, month: number): Promise<Attendance[]> {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = `${year}-${String(month).padStart(2, "0")}-31`;
  const snap = await getDocs(
    query(
      collection(db, "attendance"),
      where("user_id", "==", userId),
      where("date", ">=", start),
      where("date", "<=", end),
      orderBy("date", "asc")
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Attendance));
}

export const attendanceService = {
  create: createAttendance,
  update: updateAttendance,
  getByDate: getAttendanceByDate,
  getUserByMonth: getUserAttendanceByMonth,
  getByUserMonth: getUserAttendanceByMonth, // alias
  getById: async (id: string): Promise<Attendance | null> => {
    const snap = await getDoc(doc(db, "attendance", id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Attendance) : null;
  },
  delete: async (id: string): Promise<void> => {
    await deleteDoc(doc(db, "attendance", id));
  },
  checkIn: async (userId: string, userName: string): Promise<Attendance> => {
    const today = new Date().toISOString().split("T")[0];
    // Check for an existing record today
    const existing = await getDocs(
      query(collection(db, "attendance"), where("user_id", "==", userId), where("date", "==", today))
    );

    // Determine late status from admin settings
    let status: AttendanceStatus = "present";
    try {
      const [startSnap, thresholdSnap] = await Promise.all([
        getDoc(doc(db, "system_config", "office_start_time")),
        getDoc(doc(db, "system_config", "late_threshold_minutes")),
      ]);
      const officeStart = startSnap.exists() ? String(startSnap.data().value) : "09:00";
      const thresholdMin = thresholdSnap.exists() ? parseInt(String(thresholdSnap.data().value), 10) : 15;

      // Parse office start time and add threshold
      const [startH, startM] = officeStart.split(":").map(Number);
      const now = new Date();
      const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startH, startM + thresholdMin);

      if (now > cutoff) {
        status = "late";
      }
    } catch (err) {
      console.warn("[attendance] Could not read late settings, defaulting to present:", err);
    }

    if (!existing.empty) {
      const d = existing.docs[0];
      const data = d.data();

      // If user already has a real check_in, they're already checked in — return as-is
      if (data.check_in) {
        return { id: d.id, ...data } as Attendance;
      }

      // Existing record has no check_in (e.g. auto-marked absent by system) — update it
      const updateData: Record<string, unknown> = {
        check_in: Timestamp.now(),
        status,
        updatedAt: serverTimestamp(),
      };
      // Clear system auto-mark fields if present
      if (data.source === "auto_system") {
        updateData.source = "manual";
        updateData.marked_by = userName;
      }
      await updateDoc(doc(db, "attendance", d.id), updateData);

      return { id: d.id, ...data, ...updateData, check_in: Timestamp.now() } as Attendance;
    }

    return createAttendance({ user_id: userId, user_name: userName, date: today, status, check_in: Timestamp.now() });
  },
  checkOut: async (userId: string, checkOutTime?: string): Promise<void> => {
    const today = new Date().toISOString().split("T")[0];
    const snap = await getDocs(query(collection(db, "attendance"), where("user_id", "==", userId), where("date", "==", today)));
    if (snap.empty) return;
    const record = snap.docs[0];
    const checkOutTs = checkOutTime ? Timestamp.fromDate(new Date(checkOutTime)) : Timestamp.now();
    // Calculate worked hours
    const checkInData = record.data().check_in;
    let worked_hours: number | undefined;
    if (checkInData) {
      const inMs = checkInData.toDate().getTime();
      const outMs = checkOutTs.toDate().getTime();
      worked_hours = Math.round(((outMs - inMs) / 3_600_000) * 10) / 10;
    }
    const update: Record<string, unknown> = { check_out: checkOutTs, updatedAt: serverTimestamp() };
    if (worked_hours !== undefined) update.worked_hours = worked_hours;

    // Auto-determine half-day status from admin settings
    if (worked_hours !== undefined) {
      try {
        const [fullDaySnap, halfDaySnap] = await Promise.all([
          getDoc(doc(db, "system_config", "full_day_hours")),
          getDoc(doc(db, "system_config", "half_day_hours")),
        ]);
        const fullDayHrs = fullDaySnap.exists() ? parseFloat(String(fullDaySnap.data().value)) : 8;
        const halfDayHrs = halfDaySnap.exists() ? parseFloat(String(halfDaySnap.data().value)) : 4;
        const currentStatus = record.data().status;
        // Only auto-set half-day if status is present/late and hours are below full_day_hours
        if ((currentStatus === "present" || currentStatus === "late") && worked_hours < fullDayHrs && worked_hours >= halfDayHrs) {
          update.status = "half-day";
        }
      } catch { /* ignore — keep existing status */ }
    }

    await updateDoc(doc(db, "attendance", record.id), update);
  },
  overrideStatus: async (id: string, status: string, _overrideBy?: string, _reason?: string): Promise<void> => {
    const update: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
    if (_overrideBy) update.override_by = _overrideBy;
    if (_reason) update.override_reason = _reason;
    await updateDoc(doc(db, "attendance", id), update);
  },
  setLateThreshold: async (_threshold: string | number): Promise<void> => {
    await import("@/lib/services/settings.service").then(m => m.setValue("late_threshold_minutes", String(_threshold)));
  },
  getUserMonthlyStats: async (userId: string, year: number, month: number) => {
    let records: Attendance[] = [];
    try {
      records = await getUserAttendanceByMonth(userId, year, month);
    } catch (err) {
      console.warn("[attendance] getUserMonthlyStats failed:", err);
      return { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, totalWorkedHours: 0, avgWorkedHours: 0, total: 0 };
    }
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const late = records.filter((r) => r.status === "late").length;
    const halfDay = records.filter((r) => r.status === "half-day").length;
    const leave = records.filter((r) => r.status === "leave").length;
    const totalWorkedHours = Math.round(records.reduce((s, r) => s + (r.worked_hours || 0), 0) * 10) / 10;
    const daysWithHours = records.filter((r) => (r.worked_hours || 0) > 0).length;
    const avgWorkedHours = daysWithHours > 0 ? Math.round((totalWorkedHours / daysWithHours) * 10) / 10 : 0;
    return { present, absent, late, halfDay, leave, totalWorkedHours, avgWorkedHours, total: records.length };
  },
  getUserCalendar: async (userId: string, year: number, month: number): Promise<Record<string, Attendance>> => {
    let records: Attendance[] = [];
    try {
      records = await getUserAttendanceByMonth(userId, year, month);
    } catch (err) {
      console.warn("[attendance] getUserCalendar failed:", err);
      return {};
    }
    const map: Record<string, Attendance> = {};
    records.forEach((r) => { map[r.date] = r; });
    return map;
  },
  getTodayStats: async () => {
    const today = new Date().toISOString().split("T")[0];
    try {
      const records = await getAttendanceByDate(today);
      const present = records.filter((r) => r.status === "present").length;
      const absent = records.filter((r) => r.status === "absent").length;
      const late = records.filter((r) => r.status === "late").length;
      const halfDay = records.filter((r) => r.status === "half-day").length;
      const leave = records.filter((r) => r.status === "leave").length;
      return { present, absent, late, halfDay, leave, total: records.length, date: today };
    } catch (err) {
      console.warn("[attendance] getTodayStats failed:", err);
      return { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, total: 0, date: today };
    }
  },
};

// ── Holidays ───────────────────────────────────────────────────────

export async function getAllHolidays(): Promise<Holiday[]> {
  const snap = await getDocs(query(collection(db, "holidays"), orderBy("date", "asc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Holiday));
}

export async function createHoliday(data: Omit<Holiday, "id" | "createdAt" | "updatedAt">): Promise<Holiday> {
  const ref = await addDoc(collection(db, "holidays"), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Holiday;
}

export async function updateHoliday(id: string, data: Partial<Holiday>): Promise<void> {
  await updateDoc(doc(db, "holidays", id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export async function deleteHoliday(id: string): Promise<void> {
  await deleteDoc(doc(db, "holidays", id));
}

export const holidayService = {
  getAll: getAllHolidays,
  create: createHoliday,
  createHoliday,  // alias
  update: updateHoliday,
  delete: deleteHoliday,
  getByYear: async (year: number): Promise<Holiday[]> => {
    const all = await getAllHolidays();
    return all.filter((h) => {
      const d = new Date(h.date as unknown as string);
      return d.getFullYear() === year;
    });
  },
};

// ── Early Checkout Requests ────────────────────────────────────────

export async function createEarlyCheckout(data: Record<string, unknown>): Promise<{ id: string }> {
  const ref = await addDoc(collection(db, "early_checkout_requests"), stripUndefined({ ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data };
}

export async function updateEarlyCheckout(id: string, data: Record<string, unknown>): Promise<void> {
  await updateDoc(doc(db, "early_checkout_requests", id), stripUndefined({ ...data, updatedAt: serverTimestamp() }));
}

export const earlyCheckoutService = {
  create: createEarlyCheckout,
  update: updateEarlyCheckout,
  submitRequest: (data: Record<string, unknown>) =>
    createEarlyCheckout({ ...data, status: "pending" }),
  approve: async (id: string, approvedBy: string): Promise<void> => {
    await updateEarlyCheckout(id, { status: "approved", approved_by: approvedBy, approved_at: serverTimestamp() });
  },
  reject: async (id: string, rejectedBy: string, reason?: string): Promise<void> => {
    const update: Record<string, unknown> = { status: "rejected", rejected_by: rejectedBy, rejected_at: serverTimestamp() };
    if (reason) update.review_note = reason;
    await updateEarlyCheckout(id, update);
  },
  getByDate: async (date: string): Promise<import("@/lib/types").EarlyCheckoutRequest[]> => {
    const snap = await getDocs(query(collection(db, "early_checkout_requests"), where("date", "==", date)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as import("@/lib/types").EarlyCheckoutRequest));
  },
};
