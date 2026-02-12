"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * Full-page skeleton for dashboard-style pages.
 * Shows stat cards + a table area with animated placeholders.
 */
export function PageSkeleton({
  statCount = 4,
  rowCount = 6,
  showTabs = false,
}: {
  statCount?: number;
  rowCount?: number;
  showTabs?: boolean;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-7 w-48 bg-[#333]" />
        <Skeleton className="h-4 w-72 bg-[#333]" />
      </div>

      {/* Stat cards skeleton */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-${statCount} gap-3`}
      >
        {[...Array(statCount)].map((_, i) => (
          <Card key={i} className="bg-[#1a1a1a] border-[#333]">
            <CardContent className="pt-4 pb-3 px-4 space-y-2">
              <Skeleton className="h-3 w-20 bg-[#333]" />
              <Skeleton className="h-8 w-16 bg-[#333]" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs skeleton */}
      {showTabs && (
        <div className="flex gap-2">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-9 w-24 rounded-md bg-[#333]" />
          ))}
        </div>
      )}

      {/* Table skeleton */}
      <Card className="bg-[#1a1a1a] border-[#333]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-32 bg-[#333]" />
            <Skeleton className="h-9 w-40 bg-[#333]" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Table header */}
          <div className="flex gap-4 pb-2 border-b border-[#333]">
            {[...Array(5)].map((_, i) => (
              <Skeleton
                key={i}
                className="h-3 bg-[#333]"
                style={{ width: `${80 + Math.random() * 60}px` }}
              />
            ))}
          </div>
          {/* Table rows */}
          {[...Array(rowCount)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-2">
              {[...Array(5)].map((_, j) => (
                <Skeleton
                  key={j}
                  className="h-4 bg-[#333]"
                  style={{ width: `${60 + Math.random() * 80}px` }}
                />
              ))}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Compact skeleton for detail pages
 */
export function DetailSkeleton({ sections = 3 }: { sections?: number }) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Back button */}
      <Skeleton className="h-8 w-24 bg-[#333]" />

      {/* Title area */}
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-lg bg-[#333]" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48 bg-[#333]" />
          <Skeleton className="h-4 w-32 bg-[#333]" />
        </div>
      </div>

      {/* Sections */}
      {[...Array(sections)].map((_, i) => (
        <Card key={i} className="bg-[#1a1a1a] border-[#333]">
          <CardHeader>
            <Skeleton className="h-4 w-28 bg-[#333]" />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              {[...Array(4)].map((_, j) => (
                <div key={j} className="space-y-1.5">
                  <Skeleton className="h-3 w-16 bg-[#333]" />
                  <Skeleton className="h-4 w-28 bg-[#333]" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/**
 * Inline skeleton row (for inserting into existing content areas)
 */
export function InlineSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3 py-4">
      {[...Array(lines)].map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg bg-[#333] flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton
              className="h-3.5 bg-[#333]"
              style={{ width: `${60 + Math.random() * 30}%` }}
            />
            <Skeleton
              className="h-3 bg-[#333]"
              style={{ width: `${40 + Math.random() * 20}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
