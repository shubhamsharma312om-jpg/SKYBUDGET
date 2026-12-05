/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Card, Input, Select, Button, Notification } from '../../../../design-system';
import {
  BUDGET_TYPE_FILTER_OPTIONS,
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  EXPENSE_CATEGORY_OPTIONS,
  MONTH_OPTIONS,
} from '../reportUtils';

export default function ReportFiltersBar({
  filters,
  onChangeFilter,
  onResetFilters,
  years = [],
  events = [],
  passengers = [],
  expenses = [],
  hasActiveFilters = false,
}) {
  const dateRangeInvalid = Boolean(
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
  );

  // Include any legacy expense categories present in live TiDB records
  const categoryOptions = useMemo(() => {
    const known = new Set(EXPENSE_CATEGORY_OPTIONS.map((o) => o.value));
    const extras = [];
    expenses.forEach((exp) => {
      if (exp.category && !known.has(exp.category)) {
        known.add(exp.category);
        extras.push({ value: exp.category, label: exp.category });
      }
    });
    return [{ value: '', label: 'All Categories' }, ...EXPENSE_CATEGORY_OPTIONS, ...extras];
  }, [expenses]);

  return (
    <Card
      title="Report Filters"
      subtitle="Apply relevant date, event, passenger, budget, expense category, airline, or class constraints"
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
      <div className="space-y-3">
        {/* Row 1: Date & Time Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
        </div>

        {/* Row 2: Entity, Category, Airline, Class Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
          <Select
            label="Expense Category"
            value={filters.category}
            onChange={(e) => onChangeFilter('category', e.target.value)}
            options={categoryOptions}
          />
          <Select
            label="Airline"
            value={filters.airline}
            onChange={(e) => onChangeFilter('airline', e.target.value)}
            options={[{ value: '', label: 'All Airlines' }, ...CATBOOST_AIRLINES]}
          />
          <Select
            label="Travel Class"
            value={filters.travelClass}
            onChange={(e) => onChangeFilter('travelClass', e.target.value)}
            options={[{ value: '', label: 'All Travel Classes' }, ...CATBOOST_CLASSES]}
          />
        </div>

        {dateRangeInvalid && (
          <Notification
            variant="error"
            title="Invalid Date Range"
            message="From Date cannot be later than To Date. Adjust dates to include matching records."
          />
        )}
      </div>
    </Card>
  );
}
