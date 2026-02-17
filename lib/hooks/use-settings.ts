import useSWR, { mutate } from "swr";
import { notificationService, settingsService, userService } from "@/lib/mock/services";
import { Notification, SystemConfig, User } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useFirestoreCollection } from "./use-firestore";

// ─── Notification hooks ────────────────────────────────────────────

export function useNotifications() {
  const { user } = useAuth();
  return useFirestoreCollection<Notification>(
    user ? `notifications-${user.id}` : null,
    "notifications",
    user ? [{ field: "userId", operator: "==", value: user.id }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useUnreadNotifications() {
  const { user } = useAuth();
  return useFirestoreCollection<Notification>(
    user ? `notifications-unread-${user.id}` : null,
    "notifications",
    user
      ? [
          { field: "userId", operator: "==", value: user.id },
          { field: "read", operator: "==", value: false },
        ]
      : undefined,
    "createdAt",
    "desc"
  );
}

export function useUnreadCount() {
  const { user } = useAuth();
  return useSWR<number>(
    user ? `notifications-unread-count-${user.id}` : null,
    () => (user ? notificationService.getUnreadCount(user.id) : 0),
    { revalidateOnFocus: false, refreshInterval: 30000 }
  );
}

export function invalidateNotifications() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("notification"),
    undefined,
    { revalidate: true }
  );
}

// ─── Settings hooks ────────────────────────────────────────────────

export function useSettings() {
  const { user } = useAuth();
  return useSWR<SystemConfig[]>(
    user ? "settings" : null,
    () => settingsService.getAll(),
    { revalidateOnFocus: false }
  );
}

export function useSettingsByCategory(category: string | null) {
  return useSWR<SystemConfig[]>(
    category ? `settings-cat-${category}` : null,
    () => (category ? settingsService.getByCategory(category) : []),
    { revalidateOnFocus: false }
  );
}

export function useSettingValue<T = string>(key: string | null) {
  return useSWR<T | null>(
    key ? `setting-val-${key}` : null,
    () => (key ? settingsService.getValue<T>(key) : null),
    { revalidateOnFocus: false }
  );
}

export function invalidateSettings() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("setting"),
    undefined,
    { revalidate: true }
  );
}

// ─── User hooks ────────────────────────────────────────────────────

export function useUsers() {
  const { user } = useAuth();
  return useFirestoreCollection<User>(
    user ? "users" : null,
    "users",
    undefined,
    "displayName",
    "asc"
  );
}

export function useActiveUsers() {
  const { user } = useAuth();
  return useFirestoreCollection<User>(
    user ? "users-active" : null,
    "users",
    [{ field: "status", operator: "==", value: "active" }],
    "displayName",
    "asc"
  );
}

export function useUsersByRole(role: string | null) {
  return useFirestoreCollection<User>(
    role ? `users-role-${role}` : null,
    "users",
    role ? [{ field: "role", operator: "==", value: role }] : undefined,
    "displayName",
    "asc"
  );
}

export function useUser(id: string | null) {
  return useSWR<User | null>(
    id ? `user-${id}` : null,
    () => (id ? userService.getById(id) : null),
    { revalidateOnFocus: false }
  );
}

export function invalidateUsers() {
  mutate(
    (key: string) => typeof key === "string" && key.startsWith("user"),
    undefined,
    { revalidate: true }
  );
}
