/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Wallet,
  Receipt,
  PiggyBank,
  Gauge,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { MetricCard } from '../../../../design-system';
import { formatINRCurrency } from '../budgetUtils';

export default function BudgetMetricsSection({ stats }) {
  const remainingNegative = stats.remainingBudget < 0;
  const utilizationDisplay =
    stats.overallUtilizationPct === null
      ? 'Zero Allocation'
      : `${stats.overallUtilizationPct}%`;

  const utilizationTone =
    stats.overallUtilizationPct === null || stats.remainingBudget < 0
      ? 'error'
      : stats.overallUtilizationPct >= 75
      ? 'warning'
      : stats.activeBudgetsCount > 0
      ? 'success'
      : 'blue';

  const utilizationVariant =
    stats.overallUtilizationPct === null || stats.remainingBudget < 0
      ? 'error'
      : stats.overallUtilizationPct >= 75
      ? 'warning'
      : stats.activeBudgetsCount > 0
      ? 'success'
      : 'neutral';

  const expenseMeta =
    stats.unlinkedExpenses > 0
      ? `${formatINRCurrency(stats.budgetLinkedExpenses)} budget-linked · ${
          stats.totalExpensesCount
        } total txns`
      : `${stats.totalExpensesCount} recorded expense${
          stats.totalExpensesCount === 1 ? '' : 's'
        }`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <MetricCard
        label="Total Allocated Budget"
        value={formatINRCurrency(stats.totalAllocated)}
        meta={`${stats.activeBudgetsCount} active allocation${
          stats.activeBudgetsCount === 1 ? '' : 's'
        }`}
        icon={Wallet}
        iconTone="blue"
      />

      <MetricCard
        label="Total Expenses"
        value={formatINRCurrency(stats.totalAllExpenses)}
        meta={expenseMeta}
        icon={Receipt}
        iconTone="navy"
      />

      <MetricCard
        label="Remaining Budget"
        value={formatINRCurrency(stats.remainingBudget)}
        meta={
          stats.totalAllocated === 0 && stats.totalAllExpenses === 0
            ? 'No financial allocations yet'
            : remainingNegative
            ? `Overspent by ${formatINRCurrency(Math.abs(stats.remainingBudget))}`
            : 'Available balance'
        }
        trendVariant={
          stats.totalAllocated === 0 && stats.totalAllExpenses === 0
            ? 'neutral'
            : remainingNegative
            ? 'error'
            : 'success'
        }
        icon={PiggyBank}
        iconTone={remainingNegative ? 'error' : 'success'}
      />

      <MetricCard
        label="Budget Utilization"
        value={utilizationDisplay}
        meta={
          stats.totalAllocated === 0
            ? 'Add a budget to measure utilization'
            : stats.remainingBudget < 0
            ? 'Expenditure exceeds total allocation'
            : stats.overallUtilizationPct >= 90
            ? 'Critical utilization (>= 90%)'
            : stats.overallUtilizationPct >= 75
            ? 'Approaching limit (>= 75%)'
            : 'Healthy spending pace'
        }
        trendVariant={utilizationVariant}
        icon={Gauge}
        iconTone={utilizationTone}
      />

      <MetricCard
        label="Active Budgets"
        value={stats.activeBudgetsCount}
        meta={`${stats.eventBudgetsCount} Event · ${stats.individualBudgetsCount} Individual`}
        icon={Layers}
        iconTone="blue"
      />

      <MetricCard
        label="Overspent Budgets"
        value={stats.overspentBudgetsCount}
        meta={
          stats.overspentBudgetsCount > 0
            ? `${stats.overspentBudgetsCount} budget${
                stats.overspentBudgetsCount === 1 ? '' : 's'
              } exceeded allocation`
            : stats.critical90Count + stats.warning75Count > 0
            ? `${stats.critical90Count + stats.warning75Count} approaching limit`
            : 'All budgets within limit'
        }
        trendVariant={
          stats.overspentBudgetsCount > 0
            ? 'error'
            : stats.critical90Count + stats.warning75Count > 0
            ? 'warning'
            : 'success'
        }
        icon={AlertTriangle}
        iconTone={stats.overspentBudgetsCount > 0 ? 'error' : 'success'}
      />
    </div>
  );
}
