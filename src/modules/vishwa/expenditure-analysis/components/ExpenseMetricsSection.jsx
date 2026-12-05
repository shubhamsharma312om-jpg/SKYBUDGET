/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Receipt,
  CalendarRange,
  CalendarCheck,
  TrendingUp,
  ArrowUpRight,
  Hash,
} from 'lucide-react';
import { MetricCard } from '../../../../design-system';
import { formatINRCurrency } from '../expenseUtils';

export default function ExpenseMetricsSection({ stats }) {
  const highestMeta = stats.highestExpenseRow
    ? `${stats.highestExpenseRow.category} · ${
        stats.highestExpenseRow.description.length > 26
          ? `${stats.highestExpenseRow.description.slice(0, 24)}…`
          : stats.highestExpenseRow.description
      }`
    : 'No expense records yet';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <MetricCard
        label="Total Expenses"
        value={formatINRCurrency(stats.totalExpenses)}
        meta={`${stats.recordCount} recorded expense${stats.recordCount === 1 ? '' : 's'}`}
        icon={Receipt}
        iconTone="blue"
      />

      <MetricCard
        label="Current Month Expenses"
        value={formatINRCurrency(stats.currentMonthExpenses)}
        meta="Month-to-date recorded spend"
        icon={CalendarRange}
        iconTone="navy"
      />

      <MetricCard
        label="Today's Expenses"
        value={formatINRCurrency(stats.todayExpenses)}
        meta="Expenses dated today"
        icon={CalendarCheck}
        iconTone={stats.todayExpenses > 0 ? 'warning' : 'success'}
      />

      <MetricCard
        label="Average Expense"
        value={formatINRCurrency(stats.averageExpense)}
        meta={stats.recordCount > 0 ? 'Mean value per transaction' : 'Add expenses to compute average'}
        icon={TrendingUp}
        iconTone="blue"
      />

      <MetricCard
        label="Highest Expense"
        value={formatINRCurrency(stats.highestExpense)}
        meta={highestMeta}
        icon={ArrowUpRight}
        iconTone={stats.highestExpense > 0 ? 'warning' : 'blue'}
      />

      <MetricCard
        label="Expense Records"
        value={stats.recordCount}
        meta="Stored in TiDB Cloud"
        icon={Hash}
        iconTone="navy"
      />
    </div>
  );
}
