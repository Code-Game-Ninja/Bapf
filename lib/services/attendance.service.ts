/**
 * Firestore Attendance, Holiday & Early Checkout Services
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, getDocs, getDoc, setDoc, serverTimestamp, Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Attendance, Holiday } from "@/lib/types";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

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
    return createAttendance({ user_id: userId, user_name: userName, date: today, status: "present", check_in: Timestamp.now() });
  },
  checkOut: async (userId: string, checkOutTime?: string): Promise<void> => {
    const today = new Date().toISOString().split("T")[0];
    const snap = await getDocs(query(collection(db, "attendance"), where("user_id", "==", userId), where("date", "==", today)));
    if (snap.empty) return;
    const checkOutTs = checkOutTime ? Timestamp.fromDate(new Date(checkOutTime)) : Timestamp.now();
    await updateDoc(doc(db, "attendance", snap.docs[0].id), { check_out: checkOutTs, updatedAt: serverTimestamp() });
  },
  overrideStatus: async (id: string, status: string, _overrideBy?: string, _reason?: string): Promise<void> => {
    const update: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
    if (_overrideBy) update.override_by = _overrideBy;
    if (_reason) update.override_reason = _reason;
    await updateDoc(doc(db, "attendance", id), update);
  },
  setLateThreshold: async (_threshold: string | number): Promise<void> => {
    await import("@/lib/services/settings.service").then(m => m.setValue("late_threshold_minutes", _threshold));
  },
  getUserMonthlyStats: async (userId: string, year: number, month: number) => {
    const records = await getUserAttendanceByMonth(userId, year, month);
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const late = records.filter((r) => r.status === "late").length;
    const halfDay = records.filter((r) => r.status === "half-day").length;
    const leave = records.filter((r) => r.status === "leave").length;
    const totalWorkedHours = records.reduce((s, r) => s + (r.worked_hours || 0), 0);
    const avgWorkedHours = present > 0 ? Math.round((totalWorkedHours / present) * 10) / 10 : 0;
    return { present, absent, late, halfDay, leave, totalWorkedHours, avgWorkedHours, total: records.length };
  },
  getUserCalendar: async (userId: string, year: number, month: number): Promise<Record<string, Attendance>> => {
    const records = await getUserAttendanceByMonth(userId, year, month);
    const map: Record<string, Attendance> = {};
    records.forEach((r) => { map[r.date] = r; });
    return map;
  },
  getTodayStats: async () => {
    const today = new Date().toISOString().split("T")[0];
    const records = await getAttendanceByDate(today);
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const late = records.filter((r) => r.status === "late").length;
    const halfDay = records.filter((r) => r.status === "half-day").length;
    const leave = records.filter((r) => r.status === "leave").length;
    return { present, absent, late, halfDay, leave, total: records.length, date: today };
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
