"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase/client";
import type { SWRResponse } from "swr";

/**
 * Attaches a Supabase Realtime subscription to an existing SWR response.
 * When a postgres_changes event fires for the given table, `swr.mutate()`
 * is called so the data refetches instantly — no polling needed.
 *
 * Usage:
 *   const swr = useSWR(...);
 *   useRealtimeSubscription(swr, "premiums");
 *   return swr;
 */
export function useRealtimeSubscription<T>(
  swr: SWRResponse<T>,
  table: string,
  filter?: string
) {
  const mutateRef = useRef(swr.mutate);
  mutateRef.current = swr.mutate;

  useEffect(() => {
    if (!table) return;

    const channelName = filter
      ? `rt_swr_${table}_${filter}`
      : `rt_swr_${table}_${Math.random().toString(36).slice(2, 8)}`;

    const opts: { event: "*"; schema: "public"; table: string; filter?: string } = {
      event: "*",
      schema: "public",
      table,
    };
    if (filter) opts.filter = filter;

    const channel = supabase
      .channel(channelName)
      .on("postgres_changes", opts, () => {
        mutateRef.current();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter]);
}
