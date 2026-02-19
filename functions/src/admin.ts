/**
 * functions/src/admin.ts
 * Shared Firebase Admin SDK initialization for all Cloud Functions.
 * Uses lazy initialization so the module can be analyzed without timing out.
 */

import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";

export { Timestamp, FieldValue };

/** Call inside every function handler to get a Firestore instance. */
export function getDb(): FirebaseFirestore.Firestore {
  if (getApps().length === 0) {
    initializeApp(); // auto-configured in Cloud Functions runtime
  }
  return getFirestore(getApp());
}
