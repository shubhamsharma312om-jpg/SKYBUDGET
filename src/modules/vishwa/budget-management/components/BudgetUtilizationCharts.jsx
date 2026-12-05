/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ChartContainer, EmptyState } from '../../../../design-system';
import {
  buildBudgetChartData,
  calculateBudgetMetrics,
  formatINRCurrency,
  getUtilizationBarColor,
} from '../budgetUtils';

export default function BudgetUtilizationCharts({ budgets = [] }) {
  const { comparisonRows, scopeData } = useMemo(
    () => buildBudgetChartData(budgets),
    [budgets]
  );

  const topUtilizationRows = useMemo(() => {
    return [...budgets]
      .map((b) => ({
        ...b,
        metrics: calculateBudgetMetrics(b),
      }))
      .sort((a, b) => (b.metrics.utilizationPct ?? 9999) - (a.metrics.utilizationPct ?? 9999))
      .slice(0, 6);
  }, [budgets]);

  if (budgets.length === 0) {
    return (
      <ChartContainer
        title="Budget Utilization & Allocation Analytics"
        subtitle="Allocated INR budgets vs. actual recorded expenditure"
        heightClass="h-auto"
      >
        <EmptyState
          icon={BarChart3}
          title="No budget chart data yet"
          description="Create Event or Individual budgets to compare allocated INR limits against actual travel expenses."
        />
      </ChartContainer>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
      <ChartContainer
        title="Allocated vs. Actual Spend by Budget"
        subtitle="Comparing up to 8 recent travel budgets in INR (₹)"
        heightClass="h-72"
        className="lg:col-span-2"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={comparisonRows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
            <YAxis
              stroke="#64748B"
              fontSize={12}
              tickFormatter={(val) =>
                val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`
              }
            />
            <Tooltip
              formatter={(value, name) => [
                formatINRCurrency(Number(value)),
                name === 'allocated' ? 'Allocated Budget' : 'Actual Expenses',
              ]}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName || _label}
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
              }}
            />
            <Legend
              formatter={(val) => (val === 'allocated' ? 'Allocated Budget' : 'Actual Expenses')}
            />
            <Bar
              dataKey="allocated"
              name="allocated"
              fill="#142B4A"
              radius={[6, 6, 0, 0]}
              maxBarSize={42}
            />
            <Bar
              dataKey="actual"
              name="actual"
              fill="#2563EB"
              radius={[6, 6, 0, 0]}
              maxBarSize={42}
            />
          </BarChart>
        </ResponsiveContainer>
      </ChartContainer>

      <ChartContainer
        title="Utilization & Scope Summary"
        subtitle="Highest utilized budgets & Event vs. Individual totals"
        heightClass="h-auto"
      >
        <div className="space-y-4">
          {scopeData.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {scopeData.map((s) => {
                const pct =
                  s.allocated > 0 ? Math.round((s.actual / s.allocated) * 1000) / 10 : 0;
                return (
                  <div
                    key={s.scope}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172033]">{s.scope}</span>
                      <span className="font-semibold text-[#2563EB] tabular-nums">{pct}%</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1 tabular-nums">
                      <span>Spent: {formatINRCurrency(s.actual)}</span>
                      <span>Cap: {formatINRCurrency(s.allocated)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Top Budget Utilization
            </p>
            {topUtilizationRows.map((b) => {
              const { metrics } = b;
              const widthPct =
                metrics.utilizationPct === null
                  ? 100
                  : Math.min(Math.max(metrics.utilizationPct, 0), 100);
              const barColor = getUtilizationBarColor(metrics.alertLevel);
              return (
                <div key={b.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#172033] truncate">{b.budget_name}</span>
                    <span
                      className={`font-semibold tabular-nums shrink-0 ${
                        metrics.isOverspent ? 'text-[#DC2626]' : 'text-[#172033]'
                      }`}
                    >
                      {metrics.utilizationPct === null
                        ? 'Zero Cap'
                        : `${metrics.utilizationPct}%`}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </ChartContainer>
    </div>
  );
}
