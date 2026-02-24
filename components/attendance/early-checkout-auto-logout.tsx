"use client";

import { useEffect, useRef, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { useAuth } from "@/lib/context/auth-context";
import { toast } from "sonner";
import type { EarlyCheckoutRequest } from "@/lib/types";

/**
 * Watches the current user's early checkout requests in real-time.
 * When an admin approves a request, shows a toast and auto-logs out after a short delay.
 */
export function EarlyCheckoutAutoLogout() {
  const { user: dbUser, logout } = useAuth();
  const [today] = useState(() => new Date().toISOString().split("T")[0]);
  const prevStatusRef = useRef<Map<string, string>>(new Map());
  const logoutTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!dbUser?.id || !auth.currentUser) return;

    // Only listen for non-admin/non-manager roles, or all roles if they can also
    // request early checkout — keep it universal
    const q = query(
      collection(db, "early_checkout_requests"),
      where("user_id", "==", dbUser.id),
      where("date", "==", today)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        for (const change of snapshot.docChanges()) {
          if (change.type === "modified") {
            const data = {
              id: change.doc.id,
              ...change.doc.data(),
            } as EarlyCheckoutRequest;

            const prevStatus = prevStatusRef.current.get(data.id);

            // Detect transition from pending → approved
            if (prevStatus === "pending" && data.status === "approved") {
              toast.success(
                "Your early checkout has been approved! You will be logged out in 5 seconds.",
                { duration: 5000 }
              );

              // Auto-logout after 5 seconds
              if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
              logoutTimerRef.current = setTimeout(() => {
                logout();
              }, 5000);
            }
          }
        }

        // Update tracked statuses
        const newMap = new Map<string, string>();
        snapshot.docs.forEach((d) => {
          newMap.set(d.id, d.data().status);
        });
        prevStatusRef.current = newMap;
      },
      (err) => {
        console.error("[EarlyCheckoutAutoLogout] listener error:", err);
      }
    );

    return () => {
      unsubscribe();
      if (logoutTimerRef.current) {
        clearTimeout(logoutTimerRef.current);
        logoutTimerRef.current = null;
      }
    };
  }, [dbUser?.id, today, logout]);

  // This component renders nothing — it's a behavior-only hook component
  return null;
}
