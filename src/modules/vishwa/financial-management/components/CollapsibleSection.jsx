/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card } from '../../../../design-system';

/**
 * Smooth CSS-transition collapsible section that keeps child state mounted cleanly
 * so collapsing never resets search inputs, filters, or drill-down state.
 */
export default function CollapsibleSection({
  title,
  subtitle = '',
  icon: IconComp = null,
  expanded = false,
  onToggle,
  headerAction = null,
  summaryBadge = null,
  children,
}) {
  return (
    <Card
      title={
        <div className="flex items-center gap-2">
          {IconComp && <IconComp className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />}
          <span>{title}</span>
          {summaryBadge}
        </div>
      }
      subtitle={subtitle}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {headerAction}
          <button
            type="button"
            aria-expanded={expanded}
            onClick={onToggle}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] hover:bg-[#F8FAFC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <span>{expanded ? 'Collapse' : 'Expand'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      }
    >
      <div
        className={`grid transition-all duration-300 ease-in-out ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">{children}</div>
      </div>

      {!expanded && (
        <button
          type="button"
          onClick={onToggle}
          className="w-full text-left rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF]/60 border border-[#E2E8F0] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#64748B] transition-colors cursor-pointer"
        >
          <span>Section collapsed — click to inspect details.</span>
          <span className="font-semibold text-[#2563EB] shrink-0">Expand</span>
        </button>
      )}
    </Card>
  );
}
