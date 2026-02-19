/**
 * Firebase Auth Service
 * Replaces lib/mock/services.ts authService
 */

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail as fbSendPasswordResetEmail,
  signOut as fbSignOut,
  onAuthStateChanged as fbOnAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import type { User } from "@/lib/types";

// ── Named exports ─────────────────────────────────────────────────

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const snap = await getDoc(doc(db, "users", cred.user.uid));
  if (!snap.exists()) throw new Error("User profile not found.");
  const profile = snap.data() as User;
  if (profile.status !== "active") {
    await fbSignOut(auth);
    throw new Error("Account is inactive. Contact admin.");
  }
  return { ...profile, id: snap.id };
}

export async function logout(): Promise<void> {
  await fbSignOut(auth);
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  await fbSendPasswordResetEmail(auth, email);
}

export function onAuthStateChanged(
  callback: (user: FirebaseUser | null) => void
): () => void {
  return fbOnAuthStateChanged(auth, callback);
}

// ── Backward-compatible wrapper ───────────────────────────────────

export const authService = {
  loginWithEmail,
  logout,
  sendPasswordResetEmail,
  onAuthStateChanged,
};
