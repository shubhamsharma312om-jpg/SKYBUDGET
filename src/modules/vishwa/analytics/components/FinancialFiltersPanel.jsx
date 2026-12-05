/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Card, Input, Select, Button, Notification } from '../../../../design-system';
import {
  BUDGET_TYPE_FILTER_OPTIONS,
  MONTH_OPTIONS,
  hasTimePeriodFilter,
} from '../financialAnalyticsUtils';

export default function FinancialFiltersPanel({
  filters,
  onChangeFilter,
  onResetFilters,
  years = [],
  events = [],
  passengers = [],
  hasActiveFilters = false,
}) {
  const dateRangeInvalid = Boolean(
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
  );
  const timeActive = hasTimePeriodFilter(filters);

  return (
    <Card
      title="Global Financial Filters"
      subtitle="Refine expense periods and scope budgets across events, passengers, and budget types"
      action={
        hasActiveFilters ? (
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onResetFilters}>
            Reset Filters
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            All Records Active
          </span>
        )
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <Input
            label="From Date"
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onChangeFilter('dateFrom', e.target.value)}
          />
          <Input
            label="To Date"
            type="date"
            value={filters.dateTo}
            onChange={(e) => onChangeFilter('dateTo', e.target.value)}
          />
          <Select
            label="Month"
            value={filters.month}
            onChange={(e) => onChangeFilter('month', e.target.value)}
            options={MONTH_OPTIONS}
          />
          <Select
            label="Year"
            value={filters.year}
            onChange={(e) => onChangeFilter('year', e.target.value)}
            options={[
              { value: '', label: 'All Years' },
              ...years.map((y) => ({ value: y, label: y })),
            ]}
          />
          <Select
            label="Budget Type"
            value={filters.budgetType}
            onChange={(e) => onChangeFilter('budgetType', e.target.value)}
            options={BUDGET_TYPE_FILTER_OPTIONS}
          />
          <Select
            label="Event"
            value={filters.eventId}
            onChange={(e) => onChangeFilter('eventId', e.target.value)}
            options={[
              { value: '', label: 'All Events' },
              ...events.map((evt) => ({
                value: String(evt.id),
                label: `${evt.event_code} — ${evt.event_name}`,
              })),
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-center">
          <Select
            label="Passenger"
            value={filters.passengerId}
            onChange={(e) => onChangeFilter('passengerId', e.target.value)}
            options={[
              { value: '', label: 'All Passengers' },
              ...passengers.map((p) => ({
                value: String(p.id),
                label: `${p.passenger_code} — ${p.full_name}`,
              })),
            ]}
          />
          {timeActive && (
            <div className="sm:col-span-1 lg:col-span-2">
              <Notification
                variant="info"
                title="Period Expense Filter Active"
                message="Expense totals and trends reflect records dated inside the selected period, while Allocated Budget reflects active scoped budget caps."
              />
            </div>
          )}
        </div>

        {dateRangeInvalid && (
          <Notification
            variant="error"
            title="Invalid Date Range"
            message="From Date cannot be later than To Date. Adjust the range to view period expenses."
          />
        )}
      </div>
    </Card>
  );
}
