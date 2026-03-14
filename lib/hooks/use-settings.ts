import { useEffect } from "react";
import useSWR, { mutate } from "swr";
import { notificationService } from "@/lib/services/notification.service";
import { settingsService } from "@/lib/services/settings.service";
import { userService } from "@/lib/services/user.service";
import { supabase } from "@/lib/supabase/client";
import { Notification, SystemConfig, User } from "@/lib/types";
import { useAuth } from "@/lib/context/auth-context";
import { useCollection } from "./use-supabase-query";

// ─── Notification hooks ────────────────────────────────────────────

export function useNotifications() {
  const { user } = useAuth();
  return useCollection<Notification>(
    user ? `notifications-${user.id}` : null,
    "notifications",
    user ? [{ field: "user_id", operator: "==", value: user.id }] : undefined,
    "createdAt",
    "desc"
  );
}

export function useUnreadNotifications() {
  const { user } = useAuth();
  return useCollection<Notification>(
    user ? `notifications-unread-${user.id}` : null,
    "notifications",
    user
      ? [
          { field: "user_id", operator: "==", value: user.id },
          { field: "read", operator: "==", value: false },
        ]
      : undefined,
    "createdAt",
    "desc"
  );
}

export function useUnreadCount() {
  const { user } = useAuth();
  const swr = useSWR<number>(
    user ? `notifications-unread-count-${user.id}` : null,
    () => (user ? notificationService.getUnreadCount(user.id) : 0),
    { revalidateOnFocus: false }
  );

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`rt_notif_count_${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => { swr.mutate(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  return swr;
}

export function invalidateNotifications() {
  mutate(
    (key: unknown) => typeof key === "string" && key.startsWith("notification")
  );
}

// ─── Settings hooks ────────────────────────────────────────────────

export function useSettings() {
  const { user } = useAuth();
  const swr = useSWR<SystemConfig[]>(
    user ? "settings" : null,
    () => settingsService.getAll(),
    { revalidateOnFocus: true }
  );

  // Real-time subscription: revalidate instantly when any setting changes
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("system_config_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_config" },
        () => { swr.mutate(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  return swr;
}

export function useSettingsByCategory(category: string | null) {
  const swr = useSWR<SystemConfig[]>(
    category ? `settings-cat-${category}` : null,
    () => (category ? settingsService.getByCategory(category) : []),
    { revalidateOnFocus: true }
  );

  useEffect(() => {
    if (!category) return;
    const channel = supabase
      .channel(`rt_settings_cat_${category}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_config" },
        () => { swr.mutate(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [category]); // eslint-disable-line react-hooks/exhaustive-deps

  return swr;
}

export function useSettingValue<T = string>(key: string | null) {
  const swr = useSWR<T | null>(
    key ? `setting-val-${key}` : null,
    () => (key ? settingsService.getValue<T>(key) : null),
    { revalidateOnFocus: true }
  );

  useEffect(() => {
    if (!key) return;
    const channel = supabase
      .channel(`rt_setting_val_${key}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_config" },
        () => { swr.mutate(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return swr;
}

export function invalidateSettings() {
  mutate(
    (key: unknown) => typeof key === "string" && key.startsWith("setting")
  );
}

// ─── User hooks ────────────────────────────────────────────────────

export function useUsers() {
  const { user } = useAuth();
  return useCollection<User>(
    user ? "users" : null,
    "users",
    undefined,
    "name",
    "asc"
  );
}

export function useActiveUsers() {
  const { user } = useAuth();
  return useCollection<User>(
    user ? "users-active" : null,
    "users",
    [{ field: "status", operator: "==", value: "active" }],
    "name",
    "asc"
  );
}

export function useUsersByRole(role: string | null) {
  return useCollection<User>(
    role ? `users-role-${role}` : null,
    "users",
    role ? [{ field: "role", operator: "==", value: role }] : undefined,
    "name",
    "asc"
  );
}

export function useUser(id: string | null) {
  const swr = useSWR<User | null>(
    id ? `user-${id}` : null,
    () => (id ? userService.getById(id) : null),
    { revalidateOnFocus: false }
  );

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`rt_user_${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "users", filter: `id=eq.${id}` },
        () => { swr.mutate(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  return swr;
}

export function invalidateUsers() {
  mutate(
    (key: unknown) => typeof key === "string" && key.startsWith("user")
  );
}
