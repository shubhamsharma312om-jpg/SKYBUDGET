/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export default function Skeleton({
  className = '',
  rounded = 'rounded-lg',
  width = 'w-full',
  height = 'h-4',
}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[#E2E8F0]/75 ${rounded} ${width} ${height} ${className}`}
    />
  );
}

export function SkeletonText({ lines = 3, className = '' }) {
  return (
    <div className={`space-y-2.5 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          height="h-3.5"
          width={idx === lines - 1 ? 'w-3/4' : 'w-full'}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between">
        <Skeleton height="h-4" width="w-1/3" />
        <Skeleton height="h-6" width="w-16" rounded="rounded-full" />
      </div>
      <Skeleton height="h-8" width="w-1/2" />
      <SkeletonText lines={2} />
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 4, className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden ${className}`}
    >
      <div className="bg-[#F6F8FC] border-b border-[#E2E8F0] px-4 py-3 grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <Skeleton key={idx} height="h-3" width="w-2/3" />
        ))}
      </div>
      <div className="divide-y divide-[#E2E8F0]">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="px-4 py-3.5 grid gap-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <Skeleton key={colIdx} height="h-3.5" width={colIdx === 0 ? 'w-5/6' : 'w-3/4'} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
