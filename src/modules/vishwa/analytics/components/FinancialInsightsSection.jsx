/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Lightbulb } from 'lucide-react';
import { Card, Notification, EmptyState } from '../../../../design-system';

export default function FinancialInsightsSection({ insights = [] }) {
  return (
    <Card
      title="Financial Insights"
      subtitle="Rule-based observations computed strictly from verified TiDB budgets, expenses, events, and passenger records"
    >
      {insights.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="Insufficient data for financial insights"
          description="Record additional budgets or expenses in TiDB to surface spending concentration, threshold warnings, and period-over-period comparisons."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((item) => (
            <Notification
              key={item.id}
              variant={item.variant}
              title={item.title}
              message={item.detail}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
