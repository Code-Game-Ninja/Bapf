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
import { User, UserRole } from "@/lib/types";
import { DEMO_CREDENTIALS } from "@/lib/mock/data";
import { Timestamp } from "@/lib/mock/timestamp";

// ---- Session Config ----

const SESSION_TIMEOUT_MS =
  (parseInt(process.env.NEXT_PUBLIC_SESSION_TIMEOUT_MINUTES || "30", 10)) * 60 * 1000;
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart", "mousemove"];
const COUNTDOWN_START_SEC = 60;
const SAFETY_BUFFER_MS = 5000;

// ---- Context Types ----

interface AuthContextType {
  firebaseUser: null; // kept for compatibility — always null
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  sessionCountdown: number | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ---- Storage key ----

const STORAGE_KEY = "bpaf_mock_user";

// ---- Provider ----

export function AuthProvider({ children }: { children: ReactNode }) {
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
    setUser(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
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
    if (user) {
      sessionExpiryRef.current = Date.now() + SESSION_TIMEOUT_MS;

      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
      }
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

  // ---- Restore session from sessionStorage ----

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Re-hydrate Timestamps
        if (parsed.createdAt) parsed.createdAt = new Timestamp(parsed.createdAt.seconds, parsed.createdAt.nanoseconds);
        if (parsed.updatedAt) parsed.updatedAt = new Timestamp(parsed.updatedAt.seconds, parsed.updatedAt.nanoseconds);
        if (parsed.lastLoginAt) parsed.lastLoginAt = new Timestamp(parsed.lastLoginAt.seconds, parsed.lastLoginAt.nanoseconds);
        setUser(parsed);
        startSessionTimer();
      }
    } catch {
      // ignore
    }
    setLoading(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Login ----

  const login = useCallback(async (email: string, password: string) => {
    const cred = DEMO_CREDENTIALS[email];
    if (!cred || cred.password !== password) {
      throw new Error("Invalid email or password");
    }
    if (cred.user.status !== "active") {
      throw new Error("Account is inactive. Contact admin.");
    }

    const userData: User = {
      ...cred.user,
      lastLoginAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    setUser(userData);

    // Persist to sessionStorage
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
    } catch {}

    startSessionTimer();
  }, [startSessionTimer]);

  // ---- Refresh user data ----

  const refreshUser = useCallback(async () => {
    // No-op for mock — user data is already in memory
  }, []);

  // ---- Context value ----

  const value: AuthContextType = {
    firebaseUser: null,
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
