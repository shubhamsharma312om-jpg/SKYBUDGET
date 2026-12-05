/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Calendar, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { ChartContainer, EmptyState, Badge } from '../../../../design-system';
import { formatINRCurrency } from '../financialAnalyticsUtils';

const axisFormatter = (v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`);

export default function MonthlyTrendsSection({ monthlyTrends = [] }) {
  const hasCumulativeBudgetLine = monthlyTrends.some((m) => m.cumulativeRemaining !== null);

  return (
    <ChartContainer
      title="Monthly Financial Trends"
      subtitle="Monthly expenses, new budget allocations added per month, cumulative remaining balance, and month-over-month spend change"
      heightClass="h-auto"
    >
      {monthlyTrends.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No monthly financial trends available"
          description="Monthly trends populate automatically from TiDB expense dates and budget creation dates matching your filters."
        />
      ) : (
        <div className="space-y-5">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlyTrends}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
                <Tooltip
                  formatter={(value, name) => {
                    const labels = {
                      monthlyExpenses: 'Monthly Expenses',
                      monthlyAllocations: 'New Allocations Added',
                      cumulativeRemaining: 'Cumulative Remaining Balance',
                    };
                    return [formatINRCurrency(Number(value)), labels[name] || name];
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  formatter={(v) => {
                    if (v === 'monthlyExpenses') return 'Monthly Expenses';
                    if (v === 'monthlyAllocations') return 'New Allocations Added';
                    if (v === 'cumulativeRemaining') return 'Cumulative Remaining Balance';
                    return v;
                  }}
                />
                <Bar
                  dataKey="monthlyAllocations"
                  fill="#142B4A"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="monthlyExpenses"
                  fill="#2563EB"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
                {hasCumulativeBudgetLine && (
                  <Line
                    type="monotone"
                    dataKey="cumulativeRemaining"
                    stroke="#16A34A"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#16A34A' }}
                    connectNulls
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B] uppercase">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Month</th>
                  <th className="py-2.5 px-4 font-semibold text-right">New Allocations Added</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Monthly Expenses</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Transactions</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Cumulative Remaining</th>
                  <th className="py-2.5 px-4 font-semibold text-right">MoM Expense Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                {monthlyTrends.map((m) => {
                  const hasMom = m.momChangeAmt !== null;
                  const momPositive = (m.momChangeAmt || 0) > 0;
                  const momNegative = (m.momChangeAmt || 0) < 0;

                  return (
                    <tr key={m.month} className="hover:bg-[#F6F8FC]/60">
                      <td className="py-2.5 px-4 font-semibold text-[#172033]">{m.label}</td>
                      <td className="py-2.5 px-4 text-right text-[#172033] tabular-nums">
                        {formatINRCurrency(m.monthlyAllocations)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#172033] tabular-nums">
                        {formatINRCurrency(m.monthlyExpenses)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#64748B] tabular-nums">
                        {m.expensesCount}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-semibold tabular-nums ${
                          m.cumulativeRemaining === null
                            ? 'text-[#64748B]'
                            : m.cumulativeRemaining < 0
                            ? 'text-[#DC2626]'
                            : 'text-[#16A34A]'
                        }`}
                      >
                        {m.cumulativeRemaining === null
                          ? '—'
                          : formatINRCurrency(m.cumulativeRemaining)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {!hasMom ? (
                          <span className="text-[#64748B]">Baseline</span>
                        ) : (
                          <Badge
                            variant={momPositive ? 'warning' : momNegative ? 'success' : 'neutral'}
                            size="sm"
                          >
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              {momPositive ? (
                                <TrendingUp className="w-3 h-3" aria-hidden="true" />
                              ) : momNegative ? (
                                <TrendingDown className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              )}
                              {m.momChangeAmt > 0 ? '+' : ''}
                              {formatINRCurrency(m.momChangeAmt)} (
                              {m.momChangePct > 0 ? `+${m.momChangePct}%` : `${m.momChangePct}%`})
                            </span>
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ChartContainer>
  );
}
