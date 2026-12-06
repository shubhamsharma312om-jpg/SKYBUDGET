/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Calendar,
  CalendarClock,
  Users,
  Wallet,
  Receipt,
  PiggyBank,
  Calculator,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MetricCard } from '../../../../design-system';
import { formatINR } from '../../../../shared/utilities/formatters';

export default function MetricCardsSection({ metrics }) {
  const navigate = useNavigate();

  return (
    <section aria-label="Overview Metrics" className="space-y-4">
      {/* Row 1: Operational & AI Fare KPIs (4 balanced columns) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Events"
          value={metrics.totalEvents}
          meta={`${metrics.completedEventsCount} completed`}
          icon={Calendar}
          iconTone="blue"
          onClick={() => navigate('/events')}
        />

        <MetricCard
          label="Upcoming Events"
          value={metrics.upcomingEventsCount}
          meta="Scheduled departures ahead"
          icon={CalendarClock}
          iconTone="blue"
          onClick={() => navigate('/events')}
        />

        <MetricCard
          label="Total Passengers"
          value={metrics.totalTravellers}
          meta="Registered in TiDB directory"
          icon={Users}
          iconTone="navy"
          onClick={() => navigate('/travellers')}
        />

        <MetricCard
          label="Successful Fare Predictions"
          value={metrics.totalPredictions}
          meta="Verified CatBoost estimates"
          icon={Calculator}
          iconTone="blue"
          onClick={() => navigate('/fare-estimator')}
        />
      </div>

      {/* Row 2: INR Financial Overview KPIs (3 balanced columns) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          label="Total Allocated Budget"
          value={formatINR(metrics.totalBudget)}
          meta="Sum of allocated travel budgets"
          icon={Wallet}
          iconTone="blue"
          onClick={() => navigate('/financial-management')}
        />

        <MetricCard
          label="Total Expenses"
          value={formatINR(metrics.totalExpenditure)}
          meta="Sum of recorded actual expenses"
          icon={Receipt}
          iconTone="warning"
          onClick={() => navigate('/analytics/expenditure')}
        />

        <MetricCard
          label="Remaining Budget"
          value={formatINR(metrics.remainingBudget)}
          meta={
            metrics.totalBudget === 0
              ? 'No budget allocations recorded'
              : metrics.remainingBudget >= 0
              ? `${metrics.utilizationPct}% utilized`
              : 'Budget exceeded'
          }
          trendVariant={
            metrics.totalBudget === 0
              ? 'neutral'
              : metrics.remainingBudget >= 0
              ? 'success'
              : 'error'
          }
          icon={PiggyBank}
          iconTone={metrics.remainingBudget < 0 ? 'error' : 'success'}
          onClick={() => navigate('/financial-management')}
        />
      </div>
    </section>
  );
}
