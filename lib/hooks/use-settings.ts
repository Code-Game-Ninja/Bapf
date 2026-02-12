import useSWR, { mutate } from "swr";
import { notificationService } from "@/lib/firebase/services/notification.service";
import { settingsService } from "@/lib/firebase/services/settings.service";
import { userService } from "@/lib/firebase/services/user.service";
import { useAuth } from "@/lib/context/auth-context";

// ---- Notification Hooks ----

export function useNotifications(userId?: string) {
  return useSWR(
    userId ? `notifications-${userId}` : null,
    () => notificationService.getByUser(userId!)
  );
}

export function useUnreadNotifications(userId?: string) {
  return useSWR(
    userId ? `notifications-unread-${userId}` : null,
    () => notificationService.getUnreadByUser(userId!)
  );
}

export function useUnreadCount(userId?: string) {
  return useSWR(
    userId ? `notifications-unread-count-${userId}` : null,
    () => notificationService.getUnreadCount(userId!)
  );
}

export function invalidateNotifications(userId?: string) {
  if (userId) {
    mutate(`notifications-${userId}`);
    mutate(`notifications-unread-${userId}`);
    mutate(`notifications-unread-count-${userId}`);
  }
  // Invalidate all notification keys
  mutate((key: string) => typeof key === "string" && key.startsWith("notifications-"), undefined, {
    revalidate: true,
  });
}

// ---- Settings Hooks ----

export function useSettings() {
  const { user } = useAuth();
  return useSWR(user ? "settings-all" : null, () => settingsService.getAllSettings());
}

export function useSettingsByCategory(category?: string) {
  return useSWR(
    category ? `settings-${category}` : null,
    () => settingsService.getByCategory(category!)
  );
}

export function useSettingValue<V = unknown>(key?: string) {
  return useSWR(
    key ? `settings-value-${key}` : null,
    () => settingsService.getValue<V>(key!)
  );
}

export function invalidateSettings() {
  mutate((key: string) => typeof key === "string" && key.startsWith("settings"), undefined, {
    revalidate: true,
  });
}

// ---- User Management Hooks ----

export function useUsers() {
  const { user } = useAuth();
  return useSWR(user ? "users-all" : null, () => userService.getAll([], "name", "asc"));
}

export function useActiveUsers() {
  const { user } = useAuth();
  return useSWR(user ? "users-active" : null, () => userService.getActiveUsers());
}

export function useUsersByRole(role?: string) {
  return useSWR(
    role ? `users-role-${role}` : null,
    () => userService.getByRole(role!)
  );
}

export function useUser(id?: string) {
  return useSWR(
    id ? `user-${id}` : null,
    () => userService.getById(id!)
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
