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
    <div className="bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_1px_2px_rgba(20,43,74,0.04)]">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold text-[#172033] tracking-tight">
          Dashboard
        </h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Overview of your travel operations and financial activity.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>{formattedToday}</span>
          </span>
          {lastUpdated && (
            <span className="text-[11px] text-[#64748B]">
              · {formatLastUpdatedLabel(lastUpdated) || 'Synced'}
            </span>
          )}
          {refreshing && (
            <span className="text-[11px] text-[#2563EB] font-medium">
              · Syncing…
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
