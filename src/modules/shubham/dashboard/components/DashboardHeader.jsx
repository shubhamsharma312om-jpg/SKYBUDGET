/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CalendarDays, RefreshCw, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Select } from '../../../../design-system';
import { DATE_RANGE_OPTIONS } from '../../../../services/dashboardService';
import { formatLastUpdatedLabel } from '../../../../services/dataCacheService';

export default function DashboardHeader({
  dateRange,
  onDateRangeChange,
  onRefresh,
  refreshing,
  lastUpdated,
}) {
  const navigate = useNavigate();

  const formattedToday = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] rounded-2xl border border-[#DFD8CA] px-5 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base sm:text-lg font-bold text-[#142B4A] tracking-tight">
            Executive Command Overview
          </h2>
          {refreshing && (
            <span className="text-[11px] text-[#2563EB] font-medium px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#2563EB]/20">
              Syncing…
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5B6B82]">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>{formattedToday}</span>
          </span>
          {lastUpdated && (
            <span className="text-[11px] text-[#64748B]">
              · {formatLastUpdatedLabel(lastUpdated) || 'Synced'}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter dashboard by date range"
            value={dateRange}
            onChange={(e) => onDateRangeChange(e.target.value)}
            options={DATE_RANGE_OPTIONS}
            size="sm"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={RefreshCw}
          loading={refreshing}
          onClick={onRefresh}
        >
          Refresh
        </Button>
        <Button
          variant="primary"
          size="sm"
          icon={Plus}
          onClick={() => navigate('/events')}
        >
          Create Event
        </Button>
      </div>
    </div>
  );
}
