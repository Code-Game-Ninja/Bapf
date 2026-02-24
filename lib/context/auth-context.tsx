"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import {
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { User, UserRole } from "@/lib/types";

// ---- Session Config ----

const SESSION_TIMEOUT_MS =
  (parseInt(process.env.NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES || "30", 10)) * 60 * 1000;
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];
const COUNTDOWN_START_SEC = 60;
const SAFETY_BUFFER_MS = 5000;

// ---- Context Types ----

interface AuthContextType {
  firebaseUser: FirebaseUser | null;
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  sessionCountdown: number | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ---- Helper: load User profile from Firestore ----

async function loadUserProfile(fbUser: FirebaseUser): Promise<User | null> {
  const snap = await getDoc(doc(db, "users", fbUser.uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    uid: snap.id,
    name: data.name ?? fbUser.displayName ?? "",
    email: data.email ?? fbUser.email ?? "",
    role: data.role as UserRole,
    status: data.status ?? "active",
    phone: data.phone,
    branch_id: data.branch_id,
    bio: data.bio,
    avatarUrl: data.avatarUrl,
    lastLoginAt: data.lastLoginAt as Timestamp,
    createdAt: data.createdAt as Timestamp,
    updatedAt: data.updatedAt as Timestamp,
  } as User;
}

// ---- Provider ----

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionCountdown, setSessionCountdown] = useState<number | null>(null);

  const logoutTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sessionExpiryRef = useRef<number>(0);

  // ---- Cleanup timers ----

  const clearTimers = useCallback(() => {
    if (logoutTimerRef.current) {
      clearTimeout(logoutTimerRef.current);
      logoutTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setSessionCountdown(null);
  }, []);

  // ---- Logout ----

  const logout = useCallback(async () => {
    clearTimers();
    await fbSignOut(auth);
    setFirebaseUser(null);
    setUser(null);
  }, [clearTimers]);

  // ---- Start session timer ----

  const startSessionTimer = useCallback(() => {
    clearTimers();
    const expiryTime = Date.now() + SESSION_TIMEOUT_MS;
    sessionExpiryRef.current = expiryTime;

    countdownIntervalRef.current = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((sessionExpiryRef.current - Date.now()) / 1000)
      );
      if (remaining <= COUNTDOWN_START_SEC && remaining > 0) {
        setSessionCountdown(remaining);
      } else {
        setSessionCountdown(null);
      }
    }, 1000);

    logoutTimerRef.current = setTimeout(() => {
      logout();
    }, SESSION_TIMEOUT_MS + SAFETY_BUFFER_MS);
  }, [clearTimers, logout]);

  // ---- Reset timer on activity ----

  const resetSessionTimer = useCallback(() => {
    if (user) {
      sessionExpiryRef.current = Date.now() + SESSION_TIMEOUT_MS;
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
      logoutTimerRef.current = setTimeout(() => {
        logout();
      }, SESSION_TIMEOUT_MS + SAFETY_BUFFER_MS);
    }
  }, [user, logout]);

  // ---- Activity listeners ----

  useEffect(() => {
    if (!user) return;
    const handler = () => resetSessionTimer();
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, handler, { passive: true });
    }
    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, handler);
      }
    };
  }, [user, resetSessionTimer]);

  // ---- Firebase Auth state listener (replaces sessionStorage restore) ----

  useEffect(() => {
    // During HMR / remount, reset auth state so downstream hooks
    // (which depend on `user`) deactivate until the token is confirmed.
    // This prevents Firestore listeners from racing ahead with a stale token.
    setUser(null);
    setFirebaseUser(null);
    setLoading(true);

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      try {
        if (fbUser) {
          // Force-refresh the ID token so custom claims (role, branch_id) are
          // present BEFORE any Firestore queries fire.
          await fbUser.getIdToken(/* forceRefresh */ true);

          const profile = await loadUserProfile(fbUser);
          if (profile && profile.status === "active") {
            setFirebaseUser(fbUser);
            setUser(profile);
            startSessionTimer();
          } else {
            await fbSignOut(auth);
            setFirebaseUser(null);
            setUser(null);
          }
        } else {
          clearTimers();
          setFirebaseUser(null);
          setUser(null);
        }
      } catch (err) {
        console.warn("[auth] onAuthStateChanged error:", err);
        setFirebaseUser(null);
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Login ----

  const login = useCallback(
    async (email: string, password: string) => {
      const credential = await signInWithEmailAndPassword(auth, email, password);

      // Force-refresh the ID token so custom claims (role, branch_id) are
      // included. Without this, Firestore security rules reject queries
      // because request.auth.token.role is undefined on a stale token.
      await credential.user.getIdToken(/* forceRefresh */ true);

      const profile = await loadUserProfile(credential.user);

      if (!profile) {
        await fbSignOut(auth);
        throw new Error("User profile not found. Contact admin.");
      }
      if (profile.status !== "active") {
        await fbSignOut(auth);
        throw new Error("Account is inactive. Contact admin.");
      }

      // Update lastLoginAt
      await setDoc(
        doc(db, "users", credential.user.uid),
        { lastLoginAt: serverTimestamp() },
        { merge: true }
      );

      setFirebaseUser(credential.user);
      setUser(profile);
      startSessionTimer();
    },
    [startSessionTimer]
  );

  // ---- Refresh user from Firestore ----

  const refreshUser = useCallback(async () => {
    if (!firebaseUser) return;
    const profile = await loadUserProfile(firebaseUser);
    if (profile) setUser(profile);
  }, [firebaseUser]);

  // ---- Context value ----

  const value: AuthContextType = {
    firebaseUser,
    user,
    role: user?.role ?? null,
    loading,
    sessionCountdown,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---- Hook ----

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
