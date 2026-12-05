/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ChartContainer, EmptyState } from '../../../../design-system';
import { buildExpenseAnalyticsData, formatINRCurrency } from '../expenseUtils';

const axisTickFormatter = (val) =>
  val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`;

export default function ExpenseAnalyticsSection({ expenses = [], budgets = [] }) {
  const analytics = useMemo(
    () => buildExpenseAnalyticsData(expenses, budgets),
    [expenses, budgets]
  );

  if (expenses.length === 0) {
    return (
      <ChartContainer
        title="Expense Analytics"
        subtitle="Category breakdown, monthly trends, and association spend insights"
        heightClass="h-auto"
      >
        <EmptyState
          icon={BarChart3}
          title="No expense analytics data available"
          description="Charts will appear automatically once actual travel expenses are recorded in TiDB."
        />
      </ChartContainer>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Category & Monthly Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {analytics.byCategory.length > 0 && (
          <ChartContainer
            title="Expenses by Category"
            subtitle="Total INR spend across travel expense categories"
            heightClass="h-72"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.byCategory}
                margin={{ top: 8, right: 16, left: 0, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisTickFormatter} />
                <Tooltip
                  formatter={(value) => [formatINRCurrency(Number(value)), 'Total Spend']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {analytics.byCategory.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}

        {analytics.monthlyTrends.length > 0 && (
          <ChartContainer
            title="Monthly Expense Trends"
            subtitle="Chronological expenditure totals aggregated by month"
            heightClass="h-72"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={analytics.monthlyTrends}
                margin={{ top: 8, right: 16, left: 0, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisTickFormatter} />
                <Tooltip
                  formatter={(value) => [formatINRCurrency(Number(value)), 'Monthly Total']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#142B4A' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </div>

      {/* Row 2: Event-wise, Passenger-wise, Budget-wise (rendered only when real linked records exist) */}
      {(analytics.byEvent.length > 0 ||
        analytics.byPassenger.length > 0 ||
        analytics.byBudget.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {analytics.byEvent.length > 0 && (
            <ChartContainer
              title="Event-wise Expenses"
              subtitle="Recorded spend linked to travel events"
              heightClass="h-64"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byEvent}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} tickFormatter={axisTickFormatter} />
                  <Tooltip
                    formatter={(value) => [formatINRCurrency(Number(value)), 'Event Spend']}
                    labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          )}

          {analytics.byPassenger.length > 0 && (
            <ChartContainer
              title="Passenger-wise Expenses"
              subtitle="Recorded spend linked to individual passengers"
              heightClass="h-64"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byPassenger}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} tickFormatter={axisTickFormatter} />
                  <Tooltip
                    formatter={(value) => [formatINRCurrency(Number(value)), 'Passenger Spend']}
                    labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" fill="#142B4A" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          )}

          {analytics.byBudget.length > 0 && (
            <ChartContainer
              title="Budget-wise Expenses"
              subtitle="Budget-linked spend vs. allocated INR cap"
              heightClass="h-64"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byBudget}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} tickFormatter={axisTickFormatter} />
                  <Tooltip
                    formatter={(value, name) => [
                      formatINRCurrency(Number(value)),
                      name === 'allocated' ? 'Allocated Cap' : 'Actual Spend',
                    ]}
                    labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    formatter={(v) => (v === 'allocated' ? 'Allocated' : 'Spent')}
                  />
                  <Bar dataKey="allocated" fill="#94A3B8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="spent" fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          )}
        </div>
      )}
    </div>
  );
}
