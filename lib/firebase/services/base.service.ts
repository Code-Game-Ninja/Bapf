import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  getCountFromServer,
  Timestamp,
  DocumentData,
  QueryConstraint,
  DocumentSnapshot,
  runTransaction,
  FirestoreError,
  WhereFilterOp,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";

export interface QueryFilter {
  field: string;
  operator: WhereFilterOp;
  value: unknown;
}

export interface PaginatedResult<T> {
  data: T[];
  hasMore: boolean;
  lastDoc: DocumentSnapshot | null;
}

/**
 * Abstract base class for all Firestore services.
 * Provides standard CRUD, pagination, realtime subscriptions, and atomic counters.
 */
export abstract class BaseFirestoreService<T extends { id: string }> {
  protected collectionName: string;

  constructor(collectionName: string) {
    this.collectionName = collectionName;
  }

  protected get collectionRef() {
    return collection(db, this.collectionName);
  }

  protected docRef(id: string) {
    return doc(db, this.collectionName, id);
  }

  protected toEntity(docSnap: DocumentSnapshot): T {
    return { id: docSnap.id, ...docSnap.data() } as T;
  }

  // ---- READ ----

  async getById(id: string): Promise<T | null> {
    const docSnap = await getDoc(this.docRef(id));
    if (!docSnap.exists()) return null;
    return this.toEntity(docSnap);
  }

  async getAll(filters?: QueryFilter[], sortField?: string, sortDir?: "asc" | "desc"): Promise<T[]> {
    const constraints: QueryConstraint[] = [];

    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.operator, f.value));
      }
    }

    if (sortField) {
      constraints.push(orderBy(sortField, sortDir || "desc"));
    }

    const q = query(this.collectionRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => this.toEntity(d));
  }

  async getPaginated(
    pageSize: number,
    cursor?: DocumentSnapshot | null,
    filters?: QueryFilter[],
    sortField: string = "createdAt",
    sortDir: "asc" | "desc" = "desc"
  ): Promise<PaginatedResult<T>> {
    const constraints: QueryConstraint[] = [];

    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.operator, f.value));
      }
    }

    constraints.push(orderBy(sortField, sortDir));

    if (cursor) {
      constraints.push(startAfter(cursor));
    }

    constraints.push(limit(pageSize + 1)); // Fetch one extra to detect hasMore

    const q = query(this.collectionRef, ...constraints);
    const snapshot = await getDocs(q);

    const docs = snapshot.docs;
    const hasMore = docs.length > pageSize;
    const data = docs.slice(0, pageSize).map((d) => this.toEntity(d));
    const lastDoc = data.length > 0 ? docs[data.length - 1] : null;

    return { data, hasMore, lastDoc };
  }

  // ---- WRITE ----

  async create(data: Omit<T, "id" | "createdAt" | "updatedAt">): Promise<string> {
    const now = Timestamp.now();
    const docData = {
      ...data,
      createdAt: now,
      updatedAt: now,
    } as DocumentData;

    const docRef = await addDoc(this.collectionRef, docData);
    return docRef.id;
  }

  async update(id: string, data: Partial<Omit<T, "id" | "createdAt">>): Promise<void> {
    const updateData = {
      ...data,
      updatedAt: Timestamp.now(),
    } as DocumentData;

    await updateDoc(this.docRef(id), updateData);
  }

  async delete(id: string): Promise<void> {
    await deleteDoc(this.docRef(id));
  }

  // ---- REALTIME ----

  subscribe(
    callback: (data: T[]) => void,
    filters?: QueryFilter[],
    sortField?: string,
    sortDir?: "asc" | "desc",
    onError?: (error: FirestoreError) => void
  ) {
    const constraints: QueryConstraint[] = [];

    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.operator, f.value));
      }
    }

    if (sortField) {
      constraints.push(orderBy(sortField, sortDir || "desc"));
    }

    const q = query(this.collectionRef, ...constraints);

    return onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((d) => this.toEntity(d));
        callback(data);
      },
      onError
    );
  }

  // ---- COUNT ----

  async count(filters?: QueryFilter[]): Promise<number> {
    const constraints: QueryConstraint[] = [];

    if (filters) {
      for (const f of filters) {
        constraints.push(where(f.field, f.operator, f.value));
      }
    }

    const q = query(this.collectionRef, ...constraints);

    try {
      // Prefer server count (fast, no document downloads)
      const snapshot = await getCountFromServer(q);
      return snapshot.data().count;
    } catch {
      // Fallback: count locally from cache when offline
      const snapshot = await getDocs(q);
      return snapshot.size;
    }
  }

  // ---- ATOMIC COUNTER ----

  async getNextCounter(counterName: string): Promise<number> {
    const counterRef = doc(db, "counters", counterName);

    const newCount = await runTransaction(db, async (transaction) => {
      const counterDoc = await transaction.get(counterRef);

      if (!counterDoc.exists()) {
        transaction.set(counterRef, { current: 1 });
        return 1;
      }

      const current = counterDoc.data().current as number;
      const next = current + 1;
      transaction.update(counterRef, { current: next });
      return next;
    });

    return newCount;
  }
}
