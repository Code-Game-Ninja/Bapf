/**
 * Firestore helper utilities
 */

/**
 * Strip `undefined` values from an object before passing to Firestore.
 * Firestore's addDoc / updateDoc throw "Unsupported field value: undefined"
 * when any top-level field is undefined. Replace with this before every write.
 *
 * @example
 *   await addDoc(col, stripUndefined({ name: "Alice", note: undefined }));
 *   // → addDoc(col, { name: "Alice" })
 */
export function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
}
