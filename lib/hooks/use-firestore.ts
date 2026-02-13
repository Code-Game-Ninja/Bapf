"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Query,
  DocumentReference,
  onSnapshot,
  DocumentData,
  FirestoreError,
  query,
  collection,
  where,
  orderBy,
  limit,
  doc,
  WhereFilterOp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";

// ─── Page Visibility Hook (pause listeners when tab hidden) ────────

function usePageVisibility(): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const handler = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);

  return visible;
}

// ─── Types ─────────────────────────────────────────────────────────

export interface QueryFilter {
  field: string;
  operator: WhereFilterOp;
  value: unknown;
}

interface FirestoreCollectionResult<T> {
  data: T[] | undefined;
  error: FirestoreError | undefined;
  isLoading: boolean;
  mutate: () => void;
}

interface FirestoreDocResult<T> {
  data: T | null | undefined;
  error: FirestoreError | undefined;
  isLoading: boolean;
  mutate: () => void;
}

// ─── Collection-level real-time hook ───────────────────────────────

/**
 * Subscribe to a Firestore collection query in real-time via `onSnapshot`.
 * Returns `{ data, error, isLoading }` — same shape as useSWR.
 *
 * @param key            Unique cache key (or `null` to disable)
 * @param collectionName Firestore collection path
 * @param filters        Optional array of where-clause filters
 * @param sortField      Optional field to order by
 * @param sortDir        Optional sort direction ("asc" | "desc")
 * @param maxResults     Optional limit on number of results
 */
export function useFirestoreCollection<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  filters?: QueryFilter[],
  sortField?: string,
  sortDir?: "asc" | "desc",
  maxResults?: number
): FirestoreCollectionResult<T> {
  const [data, setData] = useState<T[] | undefined>(undefined);
  const [error, setError] = useState<FirestoreError | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(key !== null);
  const isVisible = usePageVisibility();

  // Serialize filters to a stable string for dependency checking
  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    if (!key) {
      setData(undefined);
      setError(undefined);
      setIsLoading(false);
      return;
    }

    // Pause listener when tab is hidden — keep stale data in state
    if (!isVisible) return;

    setIsLoading(true);

    // Build query constraints
    const constraints = [];
    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.operator, f.value));
      }
    }
    if (sortField) {
      constraints.push(orderBy(sortField, sortDir || "desc"));
    }
    if (maxResults) {
      constraints.push(limit(maxResults));
    }

    const q = query(collection(db, collectionName), ...constraints);

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as unknown as T
        );
        setData(docs);
        setError(undefined);
        setIsLoading(false);
      },
      (err) => {
        setError(err);
        setIsLoading(false);
      }
    );

    return unsub;
  }, [key, collectionName, filtersKey, sortField, sortDir, maxResults, isVisible]);

  // No-op mutate — real-time listener auto-updates, but callers may still reference it
  const mutate = useCallback(() => {}, []);

  return { data, error, isLoading, mutate };
}

// ─── Single-document real-time hook ────────────────────────────────

/**
 * Subscribe to a single Firestore document in real-time.
 */
export function useFirestoreDoc<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  docId: string | null
): FirestoreDocResult<T> {
  const [data, setData] = useState<T | null | undefined>(undefined);
  const [error, setError] = useState<FirestoreError | undefined>(undefined);
  const [isLoading, setIsLoading] = useState<boolean>(key !== null);
  const isVisible = usePageVisibility();

  useEffect(() => {
    if (!key || !docId) {
      setData(undefined);
      setError(undefined);
      setIsLoading(false);
      return;
    }

    // Pause listener when tab is hidden — keep stale data in state
    if (!isVisible) return;

    setIsLoading(true);

    const docRef = doc(db, collectionName, docId);

    const unsub = onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as unknown as T);
        } else {
          setData(null);
        }
        setError(undefined);
        setIsLoading(false);
      },
      (err) => {
        setError(err);
        setIsLoading(false);
      }
    );

    return unsub;
  }, [key, collectionName, docId, isVisible]);

  const mutate = useCallback(() => {}, []);

  return { data, error, isLoading, mutate };
}
