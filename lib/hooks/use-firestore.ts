"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Timestamp } from "@/lib/mock/timestamp";
import * as store from "@/lib/mock/data";

// ─── Types ─────────────────────────────────────────────────────────

export interface QueryFilter {
  field: string;
  operator: string;
  value: unknown;
}

interface MockCollectionResult<T> {
  data: T[] | undefined;
  error: Error | undefined;
  isLoading: boolean;
  mutate: () => void;
}

interface MockDocResult<T> {
  data: T | null | undefined;
  error: Error | undefined;
  isLoading: boolean;
  mutate: () => void;
}

// ─── Collection map ────────────────────────────────────────────────

function getCollection(name: string): Array<Record<string, unknown>> {
  const map: Record<string, unknown[]> = {
    users: store.users,
    branches: store.branches,
    customers: store.customers,
    policies: store.policies,
    renewals: store.renewals,
    premiums: store.premiums,
    commissions: store.commissions,
    commission_rules: store.commissionRules,
    attendance: store.attendance,
    early_checkout_requests: store.earlyCheckoutRequests,
    notifications: store.notifications,
    documents: store.documents,
    campaigns: store.campaigns,
    audit_logs: store.auditLogs,
    company_templates: store.companyTemplates,
    system_config: store.systemConfig,
    holidays: store.holidays,
    daily_reminders: store.dailyReminders,
  };
  return (map[name] || []) as Array<Record<string, unknown>>;
}

function applyFilters<T extends Record<string, unknown>>(items: T[], filters?: QueryFilter[]): T[] {
  if (!filters || filters.length === 0) return items;
  return items.filter((item) =>
    filters.every((f) => {
      const val = item[f.field];
      switch (f.operator) {
        case "==": return val === f.value;
        case "!=": return val !== f.value;
        case ">": return (val as number) > (f.value as number);
        case ">=": return (val as number) >= (f.value as number);
        case "<": return (val as number) < (f.value as number);
        case "<=": return (val as number) <= (f.value as number);
        case "in": return Array.isArray(f.value) && (f.value as unknown[]).includes(val);
        case "array-contains": return Array.isArray(val) && (val as unknown[]).includes(f.value);
        default: return true;
      }
    })
  );
}

function sortItems<T>(items: T[], field?: string, dir: "asc" | "desc" = "desc"): T[] {
  if (!field) return items;
  return [...items].sort((a, b) => {
    const aVal = (a as Record<string, unknown>)[field];
    const bVal = (b as Record<string, unknown>)[field];
    const aTime = aVal instanceof Timestamp ? aVal.toMillis() : aVal;
    const bTime = bVal instanceof Timestamp ? bVal.toMillis() : bVal;
    if (typeof aTime === "string" && typeof bTime === "string")
      return dir === "asc" ? aTime.localeCompare(bTime) : bTime.localeCompare(aTime);
    if (typeof aTime === "number" && typeof bTime === "number")
      return dir === "asc" ? aTime - bTime : bTime - aTime;
    return 0;
  });
}

// ─── Collection-level mock hook ────────────────────────────────────

export function useFirestoreCollection<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  filters?: QueryFilter[],
  sortField?: string,
  sortDir?: "asc" | "desc",
  maxResults?: number
): MockCollectionResult<T> {
  const [data, setData] = useState<T[] | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(key !== null);

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    if (!key) {
      setData(undefined);
      setIsLoading(false);
      return;
    }

    // Simulate async fetch with minimal delay
    setIsLoading(true);
    const timer = setTimeout(() => {
      let items = getCollection(collectionName) as unknown as T[];
      items = applyFilters(items as unknown as Record<string, unknown>[], filters) as unknown as T[];
      items = sortItems(items, sortField, sortDir || "desc");
      if (maxResults) items = items.slice(0, maxResults);
      setData(items);
      setIsLoading(false);
    }, 50);

    return () => clearTimeout(timer);
  }, [key, collectionName, filtersKey, sortField, sortDir, maxResults]);

  const mutate = useCallback(() => {
    if (!key) return;
    let items = getCollection(collectionName) as unknown as T[];
    items = applyFilters(items as unknown as Record<string, unknown>[], filters) as unknown as T[];
    items = sortItems(items, sortField, sortDir || "desc");
    if (maxResults) items = items.slice(0, maxResults);
    setData(items);
  }, [key, collectionName, filtersKey, sortField, sortDir, maxResults]);

  return { data, error: undefined, isLoading, mutate };
}

// ─── Single-document mock hook ─────────────────────────────────────

export function useFirestoreDoc<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  docId: string | null
): MockDocResult<T> {
  const [data, setData] = useState<T | null | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(key !== null);

  useEffect(() => {
    if (!key || !docId) {
      setData(undefined);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const timer = setTimeout(() => {
      const items = getCollection(collectionName) as unknown as T[];
      const found = items.find((item) => item.id === docId) || null;
      setData(found);
      setIsLoading(false);
    }, 30);

    return () => clearTimeout(timer);
  }, [key, collectionName, docId]);

  const mutate = useCallback(() => {
    if (!key || !docId) return;
    const items = getCollection(collectionName) as unknown as T[];
    const found = items.find((item) => item.id === docId) || null;
    setData(found);
  }, [key, collectionName, docId]);

  return { data, error: undefined, isLoading, mutate };
}
