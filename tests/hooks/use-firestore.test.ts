/**
 * useFirestoreCollection & useFirestoreDoc Hook Tests
 *
 * Tests the real-time Firestore subscription hooks:
 * - Loading state, data delivery, error handling
 * - Disabled state (null key)
 * - Filter serialization
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

// Track the latest onSnapshot callbacks so we can invoke them in tests
let snapshotCallback: ((snapshot: any) => void) | null = null;
let snapshotErrorCallback: ((err: any) => void) | null = null;
const mockUnsub = vi.fn();

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => "mock-collection-ref"),
  doc: vi.fn(() => "mock-doc-ref"),
  query: vi.fn(() => "mock-query"),
  where: vi.fn(() => "mock-where"),
  orderBy: vi.fn(() => "mock-orderBy"),
  limit: vi.fn(() => "mock-limit"),
  onSnapshot: vi.fn((_, onNext, onError) => {
    snapshotCallback = onNext;
    snapshotErrorCallback = onError;
    return mockUnsub;
  }),
}));

vi.mock("firebase/auth", () => ({
  onAuthStateChanged: vi.fn(() => vi.fn()), // returns unsubscribe noop
}));

vi.mock("@/lib/firebase/client", () => ({
  db: {},
  auth: { currentUser: { uid: "test-uid", email: "test@test.com" } },
}));

import { useFirestoreCollection, useFirestoreDoc } from "@/lib/hooks/use-firestore";

describe("useFirestoreCollection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    snapshotCallback = null;
    snapshotErrorCallback = null;
  });

  it("starts in loading state when key is provided", () => {
    const { result } = renderHook(() =>
      useFirestoreCollection("test-key", "policies")
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeUndefined();
  });

  it("is disabled when key is null", () => {
    const { result } = renderHook(() =>
      useFirestoreCollection(null, "policies")
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeUndefined();
  });

  it("delivers data from snapshot", async () => {
    const { result } = renderHook(() =>
      useFirestoreCollection("test-key", "policies")
    );

    // Simulate Firestore snapshot
    act(() => {
      snapshotCallback?.({
        docs: [
          {
            id: "doc-1",
            data: () => ({ name: "Policy 1" }),
          },
          {
            id: "doc-2",
            data: () => ({ name: "Policy 2" }),
          },
        ],
      });
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data).toHaveLength(2);
      expect(result.current.data?.[0].id).toBe("doc-1");
    });
  });

  it("handles snapshot errors", async () => {
    const { result } = renderHook(() =>
      useFirestoreCollection("test-key", "policies")
    );

    const mockError = { code: "permission-denied", message: "Denied" };

    act(() => {
      snapshotErrorCallback?.(mockError);
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toEqual(mockError);
    });
  });

  it("unsubscribes on unmount", () => {
    const { unmount } = renderHook(() =>
      useFirestoreCollection("test-key", "policies")
    );

    unmount();
    expect(mockUnsub).toHaveBeenCalled();
  });

  it("provides a mutate function (no-op for realtime)", () => {
    const { result } = renderHook(() =>
      useFirestoreCollection("test-key", "policies")
    );

    expect(typeof result.current.mutate).toBe("function");
    // Should not throw
    expect(() => result.current.mutate()).not.toThrow();
  });
});

describe("useFirestoreDoc", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    snapshotCallback = null;
    snapshotErrorCallback = null;
  });

  it("starts in loading state when key and docId are provided", () => {
    const { result } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", "doc-1")
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
  });

  it("is disabled when key is null", () => {
    const { result } = renderHook(() =>
      useFirestoreDoc(null, "policies", "doc-1")
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeUndefined();
  });

  it("is disabled when docId is null", () => {
    const { result } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", null)
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeUndefined();
  });

  it("delivers document data from snapshot", async () => {
    const { result } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", "doc-1")
    );

    act(() => {
      snapshotCallback?.({
        exists: () => true,
        id: "doc-1",
        data: () => ({ name: "Test Policy" }),
      });
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data).toEqual({
        id: "doc-1",
        name: "Test Policy",
      });
    });
  });

  it("returns null for non-existent document", async () => {
    const { result } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", "nonexistent")
    );

    act(() => {
      snapshotCallback?.({
        exists: () => false,
        id: "nonexistent",
        data: () => null,
      });
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data).toBeNull();
    });
  });

  it("handles snapshot errors", async () => {
    const { result } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", "doc-1")
    );

    const mockError = { code: "not-found", message: "Not found" };

    act(() => {
      snapshotErrorCallback?.(mockError);
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toEqual(mockError);
    });
  });

  it("unsubscribes on unmount", () => {
    const { unmount } = renderHook(() =>
      useFirestoreDoc("test-key", "policies", "doc-1")
    );

    unmount();
    expect(mockUnsub).toHaveBeenCalled();
  });
});
