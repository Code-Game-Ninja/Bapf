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
import { authService } from "@/lib/firebase/services/auth.service";
import { userService } from "@/lib/firebase/services/user.service";
import { auditLogService } from "@/lib/firebase/services/audit-log.service";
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
  sessionCountdown: number | null; // Seconds remaining (null = not in countdown zone)
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
    try {
      if (user) {
        await auditLogService.logAction(
          user.id,
          user.name,
          "logout",
          "auth",
          "User logged out"
        );
      }
    } catch {
      // Best-effort audit log
    }
    
    // Clear session cookie via API route
    await fetch("/api/auth/logout", {
      method: "POST",
    });

    await authService.logout();
    setUser(null);
  }, [user, clearTimers]);

  // ---- Start session timer ----

  const startSessionTimer = useCallback(() => {
    clearTimers();

    const expiryTime = Date.now() + SESSION_TIMEOUT_MS;
    sessionExpiryRef.current = expiryTime;

    // Start countdown interval when in last COUNTDOWN_START_SEC seconds
    countdownIntervalRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.floor((sessionExpiryRef.current - Date.now()) / 1000));

      if (remaining <= COUNTDOWN_START_SEC && remaining > 0) {
        setSessionCountdown(remaining);
      } else if (remaining <= 0) {
        setSessionCountdown(null);
      } else {
        setSessionCountdown(null);
      }
    }, 1000);

    // Auto-logout after timeout + safety buffer
    logoutTimerRef.current = setTimeout(() => {
      logout();
    }, SESSION_TIMEOUT_MS + SAFETY_BUFFER_MS);
  }, [clearTimers, logout]);

  // ---- Reset timer on activity ----

  const resetSessionTimer = useCallback(() => {
    if (firebaseUser) {
      sessionExpiryRef.current = Date.now() + SESSION_TIMEOUT_MS;

      // Reset the logout timer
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

  // ---- Auth state listener ----

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChanged(async (fbUser) => {
      setFirebaseUser(fbUser);

      if (fbUser) {
        // Skip duplicate Firestore read when login() already set the user
        if (loginInProgressRef.current) {
          loginInProgressRef.current = false;
          setLoading(false);
          return;
        }

        // Retry with exponential backoff for "client is offline" errors
        const MAX_RETRIES = 3;
        let succeeded = false;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
          try {
            const userData = await userService.getByUid(fbUser.uid);
            if (userData && userData.status === "active") {
              setUser(userData);
              startSessionTimer();
            } else {
              await authService.logout();
              setUser(null);
              clearTimers();
            }
            succeeded = true;
            break;
          } catch (err) {
            const msg = (err as Error)?.message || "";
            const isRetryable =
              msg.includes("client is offline") ||
              msg.includes("Failed to get document") ||
              msg.includes("Failed to fetch") ||
              msg.includes("permission");
            if (isRetryable && attempt < MAX_RETRIES) {
              await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
              continue;
            }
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

  const login = useCallback(async (email: string, password: string) => {
    loginInProgressRef.current = true;
    const userCredential = await authService.loginWithEmail(email, password);
    const fbUser = userCredential;
    const idToken = await fbUser.getIdToken();

    // Set session cookie via API route
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ idToken }),
    });

    if (!response.ok) {
      // If session creation fails, we should probably logout the firebase user
      await authService.logout();
      throw new Error("Failed to create session. Please try again.");
    }

    // Force-refresh the ID token so the Firestore SDK's internal
    // auth listener picks up the credential before our first read.
    await fbUser.getIdToken(true);

    // The Firestore SDK may need a moment to recognise the new auth token
    // after sign-in (especially with persistentLocalCache / multi-tab).
    // Retry with back-off on transient permission errors.
    let userData: User | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        userData = await userService.getByUid(fbUser.uid);
        break;
      } catch (err) {
        const msg = (err as Error)?.message || "";
        if (msg.includes("permission") && attempt < 2) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }

    if (!userData) throw new Error("User profile not found. Contact admin.");
    if (userData.status !== "active") throw new Error("Account is deactivated. Contact admin.");

    setUser(userData);
    startSessionTimer();

    // Update last login (non-blocking — don't fail login if this errors)
    userService.updateLastLogin(userData.id).catch(() => {});

    // Audit log (non-blocking — don't fail login if this errors)
    auditLogService.logAction(
      userData.id,
      userData.name,
      "login",
      "auth",
      `User logged in: ${email}`
    ).catch(() => {});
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
