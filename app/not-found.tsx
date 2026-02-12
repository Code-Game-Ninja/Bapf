import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#161616] flex items-center justify-center">
      <div className="flex flex-col items-center text-center p-8">
        <div className="rounded-full bg-muted p-4 mb-4">
          <FileQuestion className="h-10 w-10 text-[#5D5D5D]" />
        </div>
        <h2 className="text-xl font-semibold text-[#F5F4F4] mb-2">
          Page not found
        </h2>
        <p className="text-sm text-[#5D5D5D] max-w-sm mb-6">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-md bg-[#EEAE9D] px-4 py-2 text-sm font-medium text-[#161616] hover:bg-[#e89d8a] transition-colors"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
