import useSWR, { mutate } from "swr";
import { notificationService } from "@/lib/firebase/services/notification.service";
import { settingsService } from "@/lib/firebase/services/settings.service";
import { userService } from "@/lib/firebase/services/user.service";
import { Notification, User } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection, useFirestoreDoc } from "./use-firestore";

// ─── Notification: Real-time hooks (onSnapshot) ────────────────────

/**
 * Real-time: notifications for a user
 */
export function useNotifications(userId?: string) {
  return useFirestoreCollection<Notification>(
    userId ? `notifications-${userId}` : null,
    "notifications",
    userId ? [{ field: "user_id", operator: "==" as const, value: userId }] : undefined,
    "createdAt",
    "desc"
  );
}

/**
 * Real-time: unread notifications for a user
 */
export function useUnreadNotifications(userId?: string) {
  return useFirestoreCollection<Notification>(
    userId ? `notifications-unread-${userId}` : null,
    "notifications",
    userId
      ? [
          { field: "user_id", operator: "==" as const, value: userId },
          { field: "read", operator: "==" as const, value: false },
        ]
      : undefined,
    "createdAt",
    "desc"
  );
}

// ─── Notification: SWR polling hooks ───────────────────────────────

/**
 * SWR hook: Unread notification count
 */
export function useUnreadCount(userId?: string) {
  return useSWR(
    userId ? `notifications-unread-count-${userId}` : null,
    () => notificationService.getUnreadCount(userId!),
    { refreshInterval: 30000 }
  );
}

export function invalidateNotifications(userId?: string) {
  if (userId) {
    mutate(`notifications-${userId}`);
    mutate(`notifications-unread-${userId}`);
    mutate(`notifications-unread-count-${userId}`);
  }
  mutate((key: string) => typeof key === "string" && key.startsWith("notifications-"), undefined, {
    revalidate: true,
  });
}

// ─── Settings: SWR hooks (rarely changes) ──────────────────────────

export function useSettings() {
  const { user } = useAuth();
  return useSWR(user ? "settings-all" : null, () => settingsService.getAllSettings(), {
    revalidateOnFocus: false,
  });
}

export function useSettingsByCategory(category?: string) {
  return useSWR(
    category ? `settings-${category}` : null,
    () => settingsService.getByCategory(category!),
    { revalidateOnFocus: false }
  );
}

export function useSettingValue<V = unknown>(key?: string) {
  return useSWR(
    key ? `settings-value-${key}` : null,
    () => settingsService.getValue<V>(key!),
    { revalidateOnFocus: false }
  );
}

export function invalidateSettings() {
  mutate((key: string) => typeof key === "string" && key.startsWith("settings"), undefined, {
    revalidate: true,
  });
}

// ─── User Management: Real-time hooks (onSnapshot) ─────────────────

/**
 * Real-time: all users
 */
export function useUsers() {
  const { user } = useAuth();
  return useFirestoreCollection<User>(
    user ? "users-all" : null,
    "users",
    undefined,
    "name",
    "asc"
  );
}

/**
 * Real-time: active users only
 */
export function useActiveUsers() {
  const { user } = useAuth();
  return useFirestoreCollection<User>(
    user ? "users-active" : null,
    "users",
    [{ field: "isActive", operator: "==", value: true }],
    "name",
    "asc"
  );
}

/**
 * Real-time: users by role
 */
/**
 * Real-time: users by role
 */
export function useUsersByRole(role?: string) {
  const { user } = useAuth();
  return useFirestoreCollection<User>(
    user && role ? `users-role-${role}` : null,
    "users",
    role ? [{ field: "role", operator: "==", value: role }] : undefined,
    "name",
    "asc"
  );
}

/**
 * Real-time: single user by ID
 */
export function useUser(id?: string) {
  const { user } = useAuth();
  return useFirestoreDoc<User>(
    user && id ? `user-${id}` : null,
    "users",
    id || null
  );
}

export function invalidateUsers() {
  mutate((key: string) => typeof key === "string" && key.startsWith("users"), undefined, {
    revalidate: true,
  });
  mutate((key: string) => typeof key === "string" && key.startsWith("user-"), undefined, {
    revalidate: true,
  });
}
