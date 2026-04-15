"use client";

import { useEffect, useState } from "react";
import { SWRConfig } from "swr";
import { useAuth } from "@/lib/context/auth-context";

/**
 * Global SWR configuration — wraps the app to provide:
 * - Retry with exponential back-off on transient network errors
 * - Graceful handling of "client is offline" errors
 * - Pauses all fetches when the user is not authenticated
 */
export function SWRProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <SWRConfig
      value={{
        revalidateOnFocus: false,
        revalidateOnReconnect: true,
        dedupingInterval: 8000,
        focusThrottleInterval: 10000,
        errorRetryCount: 3,
        // Pause all fetching when not authenticated or offline.
        isPaused: () => !user || !isOnline,
        onErrorRetry(error, _key, _config, revalidate, { retryCount }) {
          if (!isOnline || retryCount >= 3) return;

          // Don't retry on auth/permission errors
          const msg = error?.message || "";
          if (msg.includes("permission") || msg.includes("Unauthorized") || msg.includes("403")) return;

          // Retry on network/fetch errors
          const isOffline =
            msg.includes("Failed to fetch") ||
            msg.includes("FetchError") ||
            msg.includes("TypeError") ||
            msg.includes("network") ||
            msg.includes("ECONNREFUSED") ||
            msg.includes("AbortError") ||
            msg.includes("timeout") ||
            msg.includes("Lock broken");

          if (isOffline) {
            const delay = Math.min(1200 * 2 ** retryCount, 12000);
            setTimeout(() => revalidate({ retryCount }), delay);
          }
        },
      }}
    >
      {children}
    </SWRConfig>
  );
}
