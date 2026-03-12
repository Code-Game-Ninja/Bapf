import useSWR from "swr";
import { ref, getDownloadURL } from "firebase/storage";
import { storage } from "@/lib/firebase/client";

/**
 * Resolves a Firebase Storage path to an authenticated download URL.
 * Returns { url, isLoading, error }.
 */
export function useStorageUrl(filePath: string | null | undefined) {
  const { data, isLoading, error } = useSWR(
    filePath?.trim() ? `storage-url:${filePath}` : null,
    async () => {
      const fileRef = ref(storage, filePath!);
      return getDownloadURL(fileRef);
    },
    {
      revalidateOnFocus: false,
      dedupingInterval: 300_000,
      shouldRetryOnError: false,   // don't retry 412 / not-found
      errorRetryCount: 0,
    }
  );

  return { url: data ?? null, isLoading, error };
}
