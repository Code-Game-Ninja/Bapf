"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html>
      <body className="min-h-screen bg-[#161616] flex items-center justify-center">
        <div className="flex flex-col items-center text-center p-8">
          <div className="rounded-full bg-red-900/30 p-4 mb-4">
            <AlertTriangle className="h-10 w-10 text-red-400" />
          </div>
          <h2 className="text-xl font-semibold text-[#F5F4F4] mb-2">
            Something went wrong
          </h2>
          <p className="text-sm text-[#5D5D5D] max-w-sm mb-6">
            An unexpected error occurred. Please try again.
          </p>
          <Button
            onClick={reset}
            className="bg-[#EEAE9D] hover:bg-[#e89d8a] text-[#161616]"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Try again
          </Button>
        </div>
      </body>
    </html>
  );
}
