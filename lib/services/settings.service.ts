/**
 * Firestore Settings / System Config Service
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { SystemConfig } from "@/lib/types";

const COL = "system_config";

export async function getAllSettings(): Promise<SystemConfig[]> {
  const snap = await getDocs(collection(db, COL));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SystemConfig));
}

export async function getSettingsByCategory(category: string): Promise<SystemConfig[]> {
  const snap = await getDocs(
    query(collection(db, COL), where("category", "==", category))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as SystemConfig));
}

export async function getValue<V = unknown>(key: string): Promise<V | null> {
  // We use the key as the doc ID for easy lookup
  const snap = await getDoc(doc(db, COL, key));
  return snap.exists() ? (snap.data().value as V) : null;
}

export async function setValue(key: string, value: unknown): Promise<void> {
  await setDoc(
    doc(db, COL, key),
    { value, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function upsertSetting(
  key: string,
  value: unknown,
  category: string,
  description?: string
): Promise<void> {
  await setDoc(
    doc(db, COL, key),
    {
      key,
      value,
      category,
      description,
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateSetting(id: string, data: Partial<SystemConfig>): Promise<void> {
  await updateDoc(doc(db, COL, id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSetting(id: string): Promise<void> {
  await deleteDoc(doc(db, COL, id));
}

// Backward-compatible service wrapper
export const settingsService = {
  getAllSettings,
  getAll: getAllSettings,
  getByCategory: getSettingsByCategory,
  getValue,
  setValue,
  upsert: upsertSetting,
  update: updateSetting,
  delete: deleteSetting,
};
