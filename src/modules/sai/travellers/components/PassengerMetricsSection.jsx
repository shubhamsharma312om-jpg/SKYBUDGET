/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Users,
  UserCheck,
  UserMinus,
  User,
  UsersRound,
} from 'lucide-react';
import { MetricCard } from '../../../../design-system';

export default function PassengerMetricsSection({ stats }) {
  return (
    <section
      aria-label="Passenger Management KPIs"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
    >
      <MetricCard
        label="Total Passengers"
        value={stats.total}
        meta="Unique records in TiDB"
        icon={Users}
        iconTone="blue"
      />
      <MetricCard
        label="Assigned to Events"
        value={stats.assigned}
        meta="Unique event participants"
        icon={UserCheck}
        iconTone="success"
      />
      <MetricCard
        label="Unassigned Passengers"
        value={stats.unassigned}
        meta="Awaiting trip assignment"
        icon={UserMinus}
        iconTone="warning"
      />
      <MetricCard
        label="Individual Travellers"
        value={stats.individual}
        meta="In Individual events"
        icon={User}
        iconTone="navy"
      />
      <MetricCard
        label="Group Participants"
        value={stats.group}
        meta="Unique in Group events"
        icon={UsersRound}
        iconTone="blue"
      />
    </section>
  );
}
