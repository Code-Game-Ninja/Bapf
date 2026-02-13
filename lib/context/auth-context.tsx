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
import { User as FirebaseUser } from "firebase/auth";
import { Timestamp } from "firebase/firestore";
import { authService } from "@/lib/firebase/services/auth.service";
import { userService } from "@/lib/firebase/services/user.service";
import { User, UserRole } from "@/lib/types";

// ---- Session Config ----

const SESSION_TIMEOUT_MS =
  (parseInt(process.env.NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES || "30", 10)) * 60 * 1000;
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];
const COUNTDOWN_START_SEC = 60; // Show countdown in last 60 seconds
const SAFETY_BUFFER_MS = 5000; // 5s buffer before force logout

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

// ---- Helpers ----

/** Convert ISO string timestamps from the API response into Firestore Timestamps */
function hydrateUser(raw: Record<string, unknown>): User {
  return {
    ...raw,
    createdAt: raw.createdAt
      ? Timestamp.fromDate(new Date(raw.createdAt as string))
      : Timestamp.now(),
    updatedAt: raw.updatedAt
      ? Timestamp.fromDate(new Date(raw.updatedAt as string))
      : Timestamp.now(),
    lastLoginAt: raw.lastLoginAt
      ? Timestamp.fromDate(new Date(raw.lastLoginAt as string))
      : undefined,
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
  const loginInProgressRef = useRef(false);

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

    // Clear session cookie via API route
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});

    await authService.logout();
    setUser(null);
  }, [clearTimers]);

  // ---- Start session timer ----

  const startSessionTimer = useCallback(() => {
    clearTimers();

    const expiryTime = Date.now() + SESSION_TIMEOUT_MS;
    sessionExpiryRef.current = expiryTime;

    countdownIntervalRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.floor((sessionExpiryRef.current - Date.now()) / 1000));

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
    if (firebaseUser) {
      sessionExpiryRef.current = Date.now() + SESSION_TIMEOUT_MS;

      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
      }
      logoutTimerRef.current = setTimeout(() => {
        logout();
      }, SESSION_TIMEOUT_MS + SAFETY_BUFFER_MS);
    }
  }, [firebaseUser, logout]);

  // ---- Activity listeners ----

  useEffect(() => {
    if (!firebaseUser) return;

    const handler = () => resetSessionTimer();

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, handler, { passive: true });
    }

    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, handler);
      }
    };
  }, [firebaseUser, resetSessionTimer]);

  // ---- Auth state listener (page reload / token refresh) ----

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChanged(async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        // Login flow already set the user — skip duplicate read
        if (loginInProgressRef.current) {
          loginInProgressRef.current = false;
          setLoading(false);
          return;
        }

        // On page reload, fetch user profile from Firestore.
        // By this point the Firestore SDK has had time to pick up
        // the persisted auth token, so permission issues are rare.
        // Retry a few times to handle edge-cases (offline, cold cache).
        const MAX_RETRIES = 4;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            const userData = await userService.getByUid(fbUser.uid);
            if (userData && userData.status === "active") {
              setUser(userData);
              startSessionTimer();
            } else {
              // User doc missing or inactive — force sign-out
              await authService.logout();
              setUser(null);
              clearTimers();
            }
            break; // success
          } catch (err) {
            const msg = (err as Error)?.message || "";
            const isRetryable =
              msg.includes("client is offline") ||
              msg.includes("Failed to get document") ||
              msg.includes("Failed to fetch") ||
              msg.includes("permission");

            if (isRetryable && attempt < MAX_RETRIES) {
              // Wait progressively longer: 300, 600, 1200, 2400 ms
              await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
              continue;
            }

            // Non-retryable or exhausted retries — sign out cleanly
            console.warn("[Auth] Could not load user profile, signing out:", msg);
            await authService.logout().catch(() => {});
            setUser(null);
            clearTimers();
            break;
          }
        }
      } else {
        setUser(null);
        clearTimers();
      }

      setLoading(false);
    });

    return () => {
      unsubscribe();
      clearTimers();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Login ----
  // The user profile is fetched SERVER-SIDE by /api/auth/login using the
  // Admin SDK, which bypasses Firestore security rules entirely.
  // This eliminates the race between Firebase Auth token propagation
  // and the client Firestore SDK's internal auth state.

  const login = useCallback(async (email: string, password: string) => {
    loginInProgressRef.current = true;

    // 1) Firebase Auth — get credentials
    const fbUser = await authService.loginWithEmail(email, password);
    const idToken = await fbUser.getIdToken();

    // 2) Server-side: verify token + fetch user + set cookie
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });

    const body = await response.json();

    if (!response.ok) {
      await authService.logout();
      loginInProgressRef.current = false;
      throw new Error(body.error || "Failed to create session. Please try again.");
    }

    // 3) Use user data from server response — no client Firestore read needed
    const userData = hydrateUser(body.user);
    setUser(userData);
    startSessionTimer();
  }, [startSessionTimer]);

  // ---- Refresh user data ----

  const refreshUser = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const userData = await userService.getByUid(firebaseUser.uid);
      if (userData) setUser(userData);
    } catch {
      // Silently ignore — user data stays stale but app doesn't crash
    }
  }, [firebaseUser]);

  // ---- Context value ----

  const value: AuthContextType = {
    firebaseUser,
    user,
    role: user?.role || null,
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
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
