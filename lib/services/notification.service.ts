/**
 * Firestore Notification Service
 */

import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs,
  query, where, orderBy, limit, getCountFromServer, serverTimestamp, writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import { Notification } from "@/lib/types";
import { stripUndefined } from "@/lib/utils/firestore-helpers";

const COL = "notifications";

export async function createNotification(data: Omit<Notification, "id" | "createdAt" | "updatedAt">): Promise<Notification> {
  const ref = await addDoc(collection(db, COL), stripUndefined({ ...data, read: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  return { id: ref.id, ...data } as Notification;
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, COL, id), { read: true, updatedAt: serverTimestamp() });
}

export async function markAllRead(userId: string): Promise<void> {
  const snap = await getDocs(
    query(collection(db, COL), where("user_id", "==", userId), where("read", "==", false), limit(100))
  );
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { read: true, updatedAt: serverTimestamp() }));
  await batch.commit();
}

export async function getUnreadCount(userId: string): Promise<number> {
  const snap = await getCountFromServer(
    query(collection(db, COL), where("user_id", "==", userId), where("read", "==", false))
  );
  return snap.data().count;
}

export async function getUserNotifications(userId: string, maxResults = 20): Promise<Notification[]> {
  const snap = await getDocs(
    query(collection(db, COL), where("user_id", "==", userId), orderBy("createdAt", "desc"), limit(maxResults))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Notification));
}

export const notificationService = {
  create: createNotification,
  markRead: markNotificationRead,
  markAsRead: markNotificationRead,  // alias
  markAllRead,
  markAllAsRead: markAllRead,        // alias
  getUnreadCount,
  getUserNotifications,
  delete: async (id: string): Promise<void> => {
    await deleteDoc(doc(db, COL, id));
  },
  clearAll: async (userId: string): Promise<void> => {
    const snap = await getDocs(query(collection(db, COL), where("user_id", "==", userId), limit(200)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  },
  broadcast: async (
    recipientIds: string[],
    data: Omit<Notification, "id" | "user_id" | "read" | "createdAt" | "updatedAt">
  ): Promise<void> => {
    const batch = writeBatch(db);
    recipientIds.forEach((uid) => {
      const ref = doc(collection(db, COL));
      batch.set(ref, { ...data, user_id: uid, read: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    await batch.commit();
  },
};
