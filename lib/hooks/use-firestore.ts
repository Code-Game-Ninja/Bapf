"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  type QueryConstraint,
  type DocumentData,
} from "firebase/firestore";
import { onAuthStateChanged, type User as FbUser } from "firebase/auth";
import { auth, db } from "@/lib/firebase/client";

// Track Firebase auth user reactively so hooks re-run when auth state changes
function useFirebaseUser() {
  const [fbUser, setFbUser] = useState<FbUser | null>(auth.currentUser);
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setFbUser(u));
  }, []);
  return fbUser;
}

// Types

export interface QueryFilter {
  field: string;
  operator:
    | "=="
    | "!="
    | ">"
    | ">="
    | "<"
    | "<="
    | "in"
    | "array-contains"
    | "array-contains-any"
    | "not-in";
  value: unknown;
}

interface FirestoreCollectionResult<T> {
  data: T[] | undefined;
  error: Error | undefined;
  isLoading: boolean;
  mutate: () => void;
}

interface FirestoreDocResult<T> {
  data: T | null | undefined;
  error: Error | undefined;
  isLoading: boolean;
  mutate: () => void;
}

// Helper: build Firestore query constraints

function buildConstraints(
  filters?: QueryFilter[],
  sortField?: string,
  sortDir?: "asc" | "desc",
  maxResults?: number
): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];
  if (filters) {
    for (const f of filters) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      constraints.push(where(f.field, f.operator as any, f.value));
    }
  }
  if (sortField) constraints.push(orderBy(sortField, sortDir ?? "desc"));
  if (maxResults) constraints.push(limit(maxResults));
  return constraints;
}

// Helper: snapshot doc -> typed object

function snapToData<T extends { id: string }>(
  snap: { id: string; data: () => DocumentData }
): T {
  return { id: snap.id, ...snap.data() } as T;
}

// Real-time collection listener

export function useFirestoreCollection<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  filters?: QueryFilter[],
  sortField?: string,
  sortDir?: "asc" | "desc",
  maxResults?: number
): FirestoreCollectionResult<T> {
  const fbUser = useFirebaseUser();
  const [data, setData] = useState<T[] | undefined>(undefined);
  const [error, setError] = useState<Error | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(key !== null);
  const [version, setVersion] = useState(0);

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    if (!key || !fbUser) {
      setData(undefined);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(undefined);

    const constraints = buildConstraints(filters, sortField, sortDir, maxResults);
    const q = query(collection(db, collectionName), ...constraints);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setData(snapshot.docs.map((d) => snapToData<T>(d)));
        setIsLoading(false);
      },
      (err) => {
        console.error(`[Firestore] ${collectionName}:`, err);
        setError(err);
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, collectionName, filtersKey, sortField, sortDir, maxResults, version, fbUser]);

  const mutate = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, isLoading, mutate };
}

// Real-time single-doc listener

export function useFirestoreDoc<T extends { id: string }>(
  key: string | null,
  collectionName: string,
  docId: string | null
): FirestoreDocResult<T> {
  const fbUser = useFirebaseUser();
  const [data, setData] = useState<T | null | undefined>(undefined);
  const [error, setError] = useState<Error | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(key !== null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!key || !docId || !fbUser) {
      setData(undefined);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(undefined);

    const unsubscribe = onSnapshot(
      doc(db, collectionName, docId),
      (snap) => {
        setData(snap.exists() ? snapToData<T>(snap) : null);
        setIsLoading(false);
      },
      (err) => {
        console.error(`[Firestore] ${collectionName}/${docId}:`, err);
        setError(err);
        setIsLoading(false);
      }
    );
    return () => unsubscribe();
  }, [key, collectionName, docId, version, fbUser]);

  const mutate = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, isLoading, mutate };
}
