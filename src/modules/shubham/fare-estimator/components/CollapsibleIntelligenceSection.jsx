/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { Button } from '../../../../design-system';

export default function CollapsibleIntelligenceSection({
  id,
  sectionNumber,
  title,
  subtitle,
  icon: Icon,
  isOpen,
  onToggle,
  statusText,
  statusTone = 'neutral', // 'neutral' | 'success' | 'warning' | 'error' | 'info'
  loading = false,
  onRetry = null,
  headerExtra = null,
  children,
}) {
  const toneClasses = {
    neutral: 'text-[#64748B]',
    success: 'text-[#16A34A]',
    warning: 'text-[#D97706]',
    error: 'text-[#DC2626]',
    info: 'text-[#2563EB]',
  };

  return (
    <section
      id={id}
      className="bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] overflow-hidden sb-card-surface"
    >
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 bg-[#FFFFFF] hover:bg-[#F8FAFC] transition-colors">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${id}-content`}
          onClick={onToggle}
          className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer focus:outline-none"
        >
          {Icon && (
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {sectionNumber && (
                <span className="text-xs font-semibold text-[#2563EB] tracking-tight">
                  {sectionNumber}.
                </span>
              )}
              <h2 className="text-base font-bold text-[#172033] tracking-tight">{title}</h2>
              {statusText && (
                <>
                  <span className="text-[#CBD5E1]" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      toneClasses[statusTone] || toneClasses.neutral
                    }`}
                  >
                    {statusText}
                  </span>
                </>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[#64748B] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {headerExtra}
          {typeof onRetry === 'function' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={RefreshCw}
              loading={loading}
              onClick={(e) => {
                e.stopPropagation();
                onRetry();
              }}
            >
              Retry
            </Button>
          )}
          <button
            type="button"
            aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
            onClick={onToggle}
            className="p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id={`${id}-content`}
          className="px-5 pb-5 pt-4 border-t border-[#E2E8F0] bg-[#FFFFFF] space-y-5 sb-panel-enter"
        >
          {children}
        </div>
      )}
    </section>
  );
}
