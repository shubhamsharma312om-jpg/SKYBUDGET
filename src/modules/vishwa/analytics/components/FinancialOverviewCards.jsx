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
  Hash,
} from 'lucide-react';
import { MetricCard } from '../../../../design-system';
import { formatINRCurrency } from '../financialAnalyticsUtils';

export default function FinancialOverviewCards({ overview }) {
  const remainingNegative = overview.totalRemainingBudget < 0;
  const utilizationText =
    overview.overallUtilizationPct === null
      ? 'Zero Cap'
      : `${overview.overallUtilizationPct}%`;

  const utilizationTone =
    overview.overallUtilizationPct === null || remainingNegative
      ? 'error'
      : overview.overallUtilizationPct >= 75
      ? 'warning'
      : overview.totalBudgetsCount > 0
      ? 'success'
      : 'blue';

  const utilizationVariant =
    overview.overallUtilizationPct === null || remainingNegative
      ? 'error'
      : overview.overallUtilizationPct >= 75
      ? 'warning'
      : overview.totalBudgetsCount > 0
      ? 'success'
      : 'neutral';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <MetricCard
        label="Total Allocated Budget"
        value={formatINRCurrency(overview.totalAllocatedBudget)}
        meta={
          overview.timeFilterActive
            ? `Scoped active caps (${overview.totalBudgetsCount} budgets)`
            : `Across ${overview.totalBudgetsCount} active budget${
                overview.totalBudgetsCount === 1 ? '' : 's'
              }`
        }
        icon={Wallet}
        iconTone="blue"
      />

      <MetricCard
        label="Total Actual Expenses"
        value={formatINRCurrency(overview.totalActualExpenses)}
        meta={
          overview.timeFilterActive
            ? `Period spend (${overview.totalExpenseRecordsCount} txns) · Lifetime: ${formatINRCurrency(
                overview.lifetimeExpensesForScope
              )}`
            : `From ${overview.totalExpenseRecordsCount} recorded expense${
                overview.totalExpenseRecordsCount === 1 ? '' : 's'
              }`
        }
        icon={Receipt}
        iconTone="navy"
      />

      <MetricCard
        label="Total Remaining Budget"
        value={formatINRCurrency(overview.totalRemainingBudget)}
        meta={
          overview.totalAllocatedBudget === 0 && overview.totalActualExpenses === 0
            ? 'No allocations or expenses yet'
            : remainingNegative
            ? `Deficit of ${formatINRCurrency(Math.abs(overview.totalRemainingBudget))}`
            : overview.timeFilterActive
            ? `Lifetime remaining: ${formatINRCurrency(overview.lifetimeRemainingBudget)}`
            : 'Remaining available allocation'
        }
        trendVariant={
          overview.totalAllocatedBudget === 0 && overview.totalActualExpenses === 0
            ? 'neutral'
            : remainingNegative
            ? 'error'
            : 'success'
        }
        icon={PiggyBank}
        iconTone={remainingNegative ? 'error' : 'success'}
      />

      <MetricCard
        label="Overall Budget Utilization"
        value={utilizationText}
        meta={
          overview.totalAllocatedBudget === 0
            ? 'Add scoped budgets to measure utilization'
            : remainingNegative
            ? 'Spending exceeds scoped allocation'
            : overview.overallUtilizationPct >= 90
            ? 'Critical utilization (>= 90%)'
            : overview.overallUtilizationPct >= 75
            ? 'Approaching limit (>= 75%)'
            : 'Within allocated threshold'
        }
        trendVariant={utilizationVariant}
        icon={Gauge}
        iconTone={utilizationTone}
      />

      <MetricCard
        label="Total Budgets"
        value={overview.totalBudgetsCount}
        meta="Matching scope filters in TiDB"
        icon={Layers}
        iconTone="blue"
      />

      <MetricCard
        label="Expense Records"
        value={overview.totalExpenseRecordsCount}
        meta={overview.timeFilterActive ? 'Transactions in selected period' : 'Total transactions in TiDB'}
        icon={Hash}
        iconTone="navy"
      />
    </div>
  );
}
