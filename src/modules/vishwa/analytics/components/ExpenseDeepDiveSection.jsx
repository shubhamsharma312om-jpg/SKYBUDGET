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
  Cell,
} from 'recharts';
import { Receipt, BarChart3 } from 'lucide-react';
import {
  Card,
  ChartContainer,
  Button,
  EmptyState,
  Badge,
} from '../../../../design-system';
import { formatINRCurrency } from '../financialAnalyticsUtils';

const axisFormatter = (v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`);

const BREAKDOWN_TABS = [
  { key: 'event', label: 'By Event' },
  { key: 'passenger', label: 'By Passenger' },
  { key: 'budget', label: 'By Budget' },
  { key: 'monthly', label: 'By Month' },
];

export default function ExpenseDeepDiveSection({ snapshot }) {
  const [driverTab, setDriverTab] = useState('event');
  const totalSpend = snapshot.overview.totalActualExpenses;

  const pctOfSpend = (amount) => {
    if (totalSpend <= 0) return 0;
    return Math.round((amount / totalSpend) * 1000) / 10;
  };

  const eventRows = snapshot.eventPerformance
    .filter((e) => e.actualExpenses > 0)
    .sort((a, b) => b.actualExpenses - a.actualExpenses)
    .map((e) => ({
      id: `evt-${e.id}`,
      name: e.shortName,
      fullName: `${e.eventCode} · ${e.eventName}`,
      count: e.expensesCount,
      amount: e.actualExpenses,
      sharePct: pctOfSpend(e.actualExpenses),
    }));

  const passengerRows = snapshot.passengerPerformance
    .filter((p) => p.actualExpenses > 0)
    .sort((a, b) => b.actualExpenses - a.actualExpenses)
    .map((p) => ({
      id: `pax-${p.id}`,
      name: p.shortName,
      fullName: `${p.passengerCode} · ${p.passengerName}`,
      count: p.expensesCount,
      amount: p.actualExpenses,
      sharePct: pctOfSpend(p.actualExpenses),
    }));

  const budgetRows = snapshot.budgetComparisons
    .filter((b) => b.actual > 0)
    .sort((a, b) => b.actual - a.actual)
    .map((b) => ({
      id: `bdg-${b.id}`,
      name: b.shortName,
      fullName: `${b.budget_code} · ${b.budget_name}`,
      count: b.lifetimeMetrics?.expensesCount ?? 0,
      amount: b.actual,
      sharePct: pctOfSpend(b.actual),
    }));

  const monthlyRows = snapshot.monthlyTrends
    .filter((m) => m.monthlyExpenses > 0)
    .map((m) => ({
      id: `mon-${m.month}`,
      name: m.label,
      fullName: m.label,
      count: m.expensesCount,
      amount: m.monthlyExpenses,
      sharePct: pctOfSpend(m.monthlyExpenses),
    }));

  const activeRows =
    driverTab === 'event'
      ? eventRows
      : driverTab === 'passenger'
      ? passengerRows
      : driverTab === 'budget'
      ? budgetRows
      : monthlyRows;

  const chartRows = activeRows.slice(0, 8);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Category Expenses Breakdown (Chart + Table with % Share) */}
      <ChartContainer
        title="Category Expense Analysis"
        subtitle="Actual spending and percentage share across travel categories"
        heightClass="h-auto"
      >
        {snapshot.byCategory.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No categorized expenses recorded"
            description="Add expense records in TiDB or adjust your active filters to analyze category spend."
          />
        ) : (
          <div className="space-y-4">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={snapshot.byCategory}
                  margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
                  <Tooltip
                    formatter={(value, _name, item) => [
                      `${formatINRCurrency(Number(value))} (${item?.payload?.sharePct ?? 0}%)`,
                      'Actual Spend',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {snapshot.byCategory.map((entry) => (
                      <Cell key={entry.category} fill={entry.color || '#2563EB'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B] uppercase">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">Category</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Records</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Actual Total</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                  {snapshot.byCategory.map((cat) => (
                    <tr key={cat.category} className="hover:bg-[#F6F8FC]/60">
                      <td className="py-2.5 px-3.5 font-semibold text-[#172033]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color || '#2563EB' }}
                            aria-hidden="true"
                          />
                          {cat.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right text-[#64748B] tabular-nums">
                        {cat.count}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-[#172033] tabular-nums">
                        {formatINRCurrency(cat.total)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <Badge variant="info" size="sm">
                          {cat.sharePct}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </ChartContainer>

      {/* Multi-Dimension Expense Breakdown (Event, Passenger, Budget, Monthly) */}
      <Card
        title="Expense Attribution Breakdown"
        subtitle="Compare actual spend and percentage share by event, passenger, budget, or month"
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {BREAKDOWN_TABS.map((tab) => (
              <Button
                key={tab.key}
                variant={driverTab === tab.key ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setDriverTab(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        }
      >
        {activeRows.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title={`No ${BREAKDOWN_TABS.find((t) => t.key === driverTab)?.label.toLowerCase()} expenses`}
            description={
              driverTab === 'passenger'
                ? 'Only expenses linked directly to a passenger or their individual budget appear here to avoid double-counting shared event spend.'
                : 'No expense records linked to this dimension match your active filters.'
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
                  <Tooltip
                    formatter={(value, _n, item) => [
                      `${formatINRCurrency(Number(value))} (${item?.payload?.sharePct ?? 0}%)`,
                      'Actual Expenses',
                    ]}
                    labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" fill="#142B4A" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B] uppercase">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">Entity / Period</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Actual Total</th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">Share of Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                  {activeRows.slice(0, 8).map((row) => (
                    <tr key={row.id} className="hover:bg-[#F6F8FC]/60">
                      <td className="py-2.5 px-3.5 font-medium text-[#172033]">
                        {row.fullName}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold text-[#172033] tabular-nums">
                        {formatINRCurrency(row.amount)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <Badge variant="neutral" size="sm">
                          {row.sharePct}%
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
