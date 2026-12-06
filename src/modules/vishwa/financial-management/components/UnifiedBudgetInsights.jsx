/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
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
import { BarChart3, Receipt, Layers } from 'lucide-react';
import { ChartContainer, Button, EmptyState } from '../../../../design-system';
import {
  formatINRCurrency,
  getUtilizationBarColor,
} from '../../budget-management/budgetUtils';

const axisFormatter = (v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`);

const SPENDING_VIEWS = [
  { key: 'budgets', label: 'By Budget' },
  { key: 'overall', label: 'Overall Total' },
];

export default function UnifiedBudgetInsights({ snapshot }) {
  const [spendView, setSpendView] = useState('budgets');

  const {
    budgetComparisonBars = [],
    overallComparisonData = [],
    budgetComparisons = [],
    byCategory = [],
  } = snapshot || {};

  // Event vs Individual Budget Comparison
  const scopeBreakdown = useMemo(() => {
    const groups = {
      EVENT: { scope: 'Event Budgets', count: 0, allocated: 0, actual: 0 },
      INDIVIDUAL: { scope: 'Individual Budgets', count: 0, allocated: 0, actual: 0 },
    };
    budgetComparisons.forEach((b) => {
      const bucket = b.budget_type === 'INDIVIDUAL' ? groups.INDIVIDUAL : groups.EVENT;
      bucket.count += 1;
      bucket.allocated += Number(b.allocated) || 0;
      bucket.actual += Number(b.actual) || 0;
    });
    return Object.values(groups)
      .filter((g) => g.count > 0 || g.allocated > 0 || g.actual > 0)
      .map((g) => ({
        ...g,
        utilizationPct: g.allocated > 0 ? Math.round((g.actual / g.allocated) * 1000) / 10 : 0,
      }));
  }, [budgetComparisons]);

  // Top 5 Highest Utilized Budgets
  const topUtilized = useMemo(() => {
    return [...budgetComparisons]
      .sort((a, b) => (b.utilizationPct ?? 9999) - (a.utilizationPct ?? 9999))
      .slice(0, 5);
  }, [budgetComparisons]);

  const budgetBarData = useMemo(
    () =>
      budgetComparisonBars.map((b) => ({
        name: b.shortName,
        fullName: `${b.budget_code} · ${b.budget_name}`,
        allocated: b.allocated,
        actual: b.actual,
      })),
    [budgetComparisonBars]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Allocated vs Actual Spending (Single Authoritative Bar Chart) */}
        <ChartContainer
          title="Allocated vs. Actual Spending"
          subtitle="Compare budget caps against recorded expenditure in INR (₹)"
          heightClass="h-auto"
          className="lg:col-span-2"
          action={
            <div className="flex items-center gap-1.5">
              {SPENDING_VIEWS.map((tab) => (
                <Button
                  key={tab.key}
                  type="button"
                  size="sm"
                  variant={spendView === tab.key ? 'primary' : 'outline'}
                  onClick={() => setSpendView(tab.key)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          }
        >
          {spendView === 'budgets' ? (
            budgetBarData.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No budget allocation data available"
                description="Create Event or Individual budgets to visualize spending vs. cap."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={budgetBarData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD2" />
                    <XAxis dataKey="name" stroke="#5B6B82" fontSize={11} />
                    <YAxis stroke="#5B6B82" fontSize={12} tickFormatter={axisFormatter} />
                    <Tooltip
                      formatter={(val, name) => [
                        formatINRCurrency(Number(val)),
                        name === 'allocated' ? 'Allocated Cap' : 'Actual Expenses',
                      ]}
                      labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #DFD8CA',
                        backgroundColor: '#FCFBF8',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      formatter={(v) => (v === 'allocated' ? 'Allocated Cap' : 'Actual Expenses')}
                    />
                    <Bar
                      dataKey="allocated"
                      name="allocated"
                      fill="#142B4A"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={38}
                    />
                    <Bar
                      dataKey="actual"
                      name="actual"
                      fill="#2563EB"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={38}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )
          ) : overallComparisonData.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No overall comparison records"
              description="No budget or expense totals match the active filter."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={overallComparisonData}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
                  <Tooltip
                    formatter={(val) => [formatINRCurrency(Number(val)), 'Amount']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={68}>
                    {overallComparisonData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartContainer>

        {/* Event vs Individual Scope + Budget Utilization Bars */}
        <ChartContainer
          title="Budget Utilization & Scope"
          subtitle="Event vs. Individual mix and top utilization"
          heightClass="h-auto"
        >
          <div className="space-y-4">
            {scopeBreakdown.length > 0 ? (
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  Event vs. Individual Budgets
                </span>
                {scopeBreakdown.map((item) => (
                  <div
                    key={item.scope}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#172033]">
                        {item.scope} ({item.count})
                      </span>
                      <span className="font-bold text-[#2563EB] tabular-nums">
                        {item.utilizationPct}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-1 tabular-nums">
                      <span>Spent: {formatINRCurrency(item.actual)}</span>
                      <span>Cap: {formatINRCurrency(item.allocated)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Layers}
                title="No scope breakdown"
                description="Add Event or Individual budgets to compare allocation scopes."
              />
            )}

            {topUtilized.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                  Highest Budget Utilization
                </p>
                {topUtilized.map((b) => {
                  const widthPct =
                    b.utilizationPct === null
                      ? 100
                      : Math.min(Math.max(b.utilizationPct, 0), 100);
                  const barColor = getUtilizationBarColor(b.alertLevel);
                  return (
                    <div key={b.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#172033] truncate">
                          {b.budget_name}
                        </span>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            b.isOverspent ? 'text-[#DC2626]' : 'text-[#172033]'
                          }`}
                        >
                          {b.utilizationPct === null ? 'Zero Cap' : `${b.utilizationPct}%`}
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
            )}
          </div>
        </ChartContainer>
      </div>

      {/* Expense Category Distribution (Visual Distribution Chart) */}
      <ChartContainer
        title="Expense Category Distribution"
        subtitle="Recorded actual expenditure split across travel expense categories"
        heightClass="h-auto"
      >
        {byCategory.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No categorized expenses recorded"
            description="No expenses match the selected filters."
          />
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byCategory}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={12} tickFormatter={axisFormatter} />
                <Tooltip
                  formatter={(value, _name, item) => [
                    `${formatINRCurrency(Number(value))} (${item?.payload?.sharePct ?? 0}%)`,
                    'Category Spend',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={46}>
                  {byCategory.map((entry) => (
                    <Cell key={entry.category} fill={entry.color || '#2563EB'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartContainer>
    </div>
  );
}
