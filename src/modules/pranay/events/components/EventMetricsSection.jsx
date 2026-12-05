/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Calendar,
  CalendarClock,
  PlaneTakeoff,
  CheckCircle2,
  User,
  Users,
} from 'lucide-react';
import { MetricCard } from '../../../../design-system';

export default function EventMetricsSection({ stats }) {
  return (
    <section
      aria-label="Event Management KPIs"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
    >
      <MetricCard
        label="Total Events"
        value={stats.total}
        meta="Stored in TiDB"
        icon={Calendar}
        iconTone="blue"
      />
      <MetricCard
        label="Upcoming Events"
        value={stats.upcoming}
        meta="Planned & Confirmed ahead"
        icon={CalendarClock}
        iconTone="blue"
      />
      <MetricCard
        label="Ongoing Events"
        value={stats.ongoing}
        meta="Currently in progress"
        icon={PlaneTakeoff}
        iconTone="warning"
      />
      <MetricCard
        label="Completed Events"
        value={stats.completed}
        meta="Finished trips"
        icon={CheckCircle2}
        iconTone="success"
      />
      <MetricCard
        label="Individual Events"
        value={stats.individual}
        meta="Single-passenger trips"
        icon={User}
        iconTone="navy"
      />
      <MetricCard
        label="Group Events"
        value={stats.group}
        meta="Multi-passenger trips"
        icon={Users}
        iconTone="blue"
      />
    </section>
  );
}
