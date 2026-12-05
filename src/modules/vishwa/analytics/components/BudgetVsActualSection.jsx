/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ChartContainer, EmptyState, Button } from '../../../../design-system';
import { formatINRCurrency } from '../financialAnalyticsUtils';

const axisFormatter = (v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`);

const VIEW_MODES = [
  { key: 'overall', label: 'Overall' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'event', label: 'Event-wise' },
  { key: 'passenger', label: 'Passenger-wise' },
];

export default function BudgetVsActualSection({ snapshot }) {
  const [viewMode, setViewMode] = useState('overall');

  const monthlyComparisonData = snapshot.monthlyTrends.map((m) => ({
    name: m.label,
    allocated: m.monthlyAllocations,
    actual: m.monthlyExpenses,
    remaining: m.cumulativeRemaining ?? 0,
  }));

  const eventComparisonData = snapshot.eventExpenseBars.map((e) => ({
    name: e.shortName,
    fullName: `${e.eventCode} · ${e.eventName}`,
    allocated: e.allocatedBudget,
    actual: e.actualExpenses,
    remaining: e.remainingBalance,
  }));

  const passengerComparisonData = snapshot.passengerExpenseBars.map((p) => ({
    name: p.shortName,
    fullName: `${p.passengerCode} · ${p.passengerName}`,
    allocated: p.individualBudget,
    actual: p.actualExpenses,
    remaining: p.remainingBalance,
  }));

  const renderChartBody = () => {
    if (viewMode === 'overall') {
      if (snapshot.overallComparisonData.length === 0) {
        return (
          <EmptyState
            icon={BarChart3}
            title="No overall budget vs. actual records"
            description="Create budgets or record expenses in TiDB to compare Allocated, Actual, and Remaining balances."
          />
        );
      }
      return (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={snapshot.overallComparisonData}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
              <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
              <Tooltip
                formatter={(value) => [formatINRCurrency(Number(value)), 'Amount']}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={68}>
                {snapshot.overallComparisonData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    const activeDataset =
      viewMode === 'monthly'
        ? monthlyComparisonData
        : viewMode === 'event'
        ? eventComparisonData
        : passengerComparisonData;

    const emptyLabel =
      viewMode === 'monthly'
        ? 'No monthly allocations or expenses match the active filters.'
        : viewMode === 'event'
        ? 'No event budgets or event-linked expenses match the active filters.'
        : 'No individual passenger budgets or passenger-linked expenses match the active filters.';

    if (activeDataset.length === 0) {
      return (
        <EmptyState
          icon={BarChart3}
          title={`No ${viewMode} comparison data`}
          description={emptyLabel}
        />
      );
    }

    return (
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={activeDataset} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
            <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
            <Tooltip
              formatter={(value, name) => [
                formatINRCurrency(Number(value)),
                name === 'allocated'
                  ? viewMode === 'monthly'
                    ? 'New Allocations Added'
                    : 'Allocated Budget'
                  : name === 'actual'
                  ? 'Actual Expenses'
                  : viewMode === 'monthly'
                  ? 'Cumulative Remaining'
                  : 'Remaining Balance',
              ]}
              labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
              }}
            />
            <Legend
              formatter={(v) =>
                v === 'allocated'
                  ? viewMode === 'monthly'
                    ? 'New Allocations Added'
                    : 'Allocated Budget'
                  : v === 'actual'
                  ? 'Actual Expenses'
                  : viewMode === 'monthly'
                  ? 'Cumulative Remaining'
                  : 'Remaining Balance'
              }
            />
            <Bar dataKey="allocated" fill="#142B4A" radius={[5, 5, 0, 0]} maxBarSize={36} />
            <Bar dataKey="actual" fill="#2563EB" radius={[5, 5, 0, 0]} maxBarSize={36} />
            <Bar dataKey="remaining" fill="#16A34A" radius={[5, 5, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <ChartContainer
      title="Budget vs. Actual Analysis"
      subtitle="Interactive comparison of Allocated Budget, Actual Expenses, and Remaining Balance (INR)"
      heightClass="h-auto"
      action={
        <div className="flex flex-wrap items-center gap-1.5">
          {VIEW_MODES.map((m) => (
            <Button
              key={m.key}
              variant={viewMode === m.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setViewMode(m.key)}
            >
              {m.label}
            </Button>
          ))}
        </div>
      }
    >
      {renderChartBody()}
    </ChartContainer>
  );
}
