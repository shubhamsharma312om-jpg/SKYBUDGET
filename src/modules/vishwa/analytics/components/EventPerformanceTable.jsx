/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Calendar, Eye, Search } from 'lucide-react';
import {
  Card,
  DataTable,
  Badge,
  Button,
  Input,
  EmptyState,
} from '../../../../design-system';
import { getUtilizationBarColor } from '../../budget-management/budgetUtils';
import { formatINRCurrency } from '../financialAnalyticsUtils';

function getEventPerfStatusVariant(row) {
  if (row.isOverspent) return 'error';
  if (row.utilizationPct !== null && row.utilizationPct >= 75) return 'warning';
  if (row.status === 'No Activity') return 'neutral';
  return 'success';
}

function getEventAlertLevel(row) {
  if (row.isOverspent) return 'overspent';
  if (row.utilizationPct !== null && row.utilizationPct >= 90) return 'critical_90';
  if (row.utilizationPct !== null && row.utilizationPct >= 75) return 'warning_75';
  return 'none';
}

export default function EventPerformanceTable({ eventPerformance = [], onViewEvent }) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return eventPerformance;
    return eventPerformance.filter(
      (row) =>
        String(row.eventName || '')
          .toLowerCase()
          .includes(q) ||
        String(row.eventCode || '')
          .toLowerCase()
          .includes(q) ||
        String(row.travelType || '')
          .toLowerCase()
          .includes(q)
    );
  }, [eventPerformance, searchTerm]);

  const columns = [
    {
      key: 'eventName',
      header: 'Event',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-semibold text-[#172033]">{row.eventName}</p>
          <p className="text-xs text-[#64748B]">
            <span className="font-mono text-[#2563EB] font-semibold">{row.eventCode}</span> ·{' '}
            {row.travelType}
          </p>
        </div>
      ),
    },
    {
      key: 'allocatedBudget',
      header: 'Allocated Budget',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums">
          {formatINRCurrency(row.allocatedBudget)}
        </span>
      ),
    },
    {
      key: 'actualExpenses',
      header: 'Actual Expenses',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums">
          {formatINRCurrency(row.actualExpenses)}
        </span>
      ),
    },
    {
      key: 'remainingBalance',
      header: 'Remaining Balance',
      align: 'right',
      render: (row) => (
        <span
          className={`font-semibold tabular-nums ${
            row.remainingBalance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
          }`}
        >
          {formatINRCurrency(row.remainingBalance)}
        </span>
      ),
    },
    {
      key: 'utilizationPct',
      header: 'Utilization',
      render: (row) => {
        const pct = row.utilizationPct;
        const barWidth = pct === null ? 100 : Math.min(100, Math.max(0, pct));
        const alertLevel = getEventAlertLevel(row);
        return (
          <div className="min-w-[130px] space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#172033] tabular-nums">
                {pct === null ? 'Zero Cap' : `${pct}%`}
              </span>
              <Badge variant={getEventPerfStatusVariant(row)} size="sm">
                {row.status}
              </Badge>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full ${getUtilizationBarColor(alertLevel)}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'passengerCount',
      header: 'Passengers',
      align: 'center',
      render: (row) => (
        <Badge variant="neutral" size="sm">
          {row.passengerCount}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          icon={Eye}
          onClick={(e) => {
            e.stopPropagation();
            onViewEvent?.(row.event);
          }}
        >
          View Event
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="Event Financial Performance"
      subtitle="Event-level budget allocation, filtered actual spend, remaining balance, utilization, and full event drill-down"
      action={
        eventPerformance.length > 0 && (
          <div className="w-60">
            <Input
              size="sm"
              aria-label="Search events in performance table"
              placeholder="Search event name or code..."
              icon={Search}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={filteredRows}
        keyField="id"
        emptyState={
          <EmptyState
            icon={Calendar}
            title={
              eventPerformance.length === 0
                ? 'No event financial records available'
                : 'No matching events found'
            }
            description={
              eventPerformance.length === 0
                ? 'Create travel events and link event budgets or expenses in TiDB to track event financial performance.'
                : 'Adjust your search term or global analytics filters.'
            }
          />
        }
      />
    </Card>
  );
}
