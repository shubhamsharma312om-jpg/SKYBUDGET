/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Activity, Clock } from 'lucide-react';
import { Card, EmptyState } from '../../../../design-system';

export default function RecentActivitiesSection({ activities = [] }) {
  return (
    <Card title="Recent Activities" subtitle="Recorded platform events and prediction logs">
      {activities.length > 0 ? (
        <ul className="divide-y divide-[#E2E8F0]">
          {activities.slice(0, 8).map((item) => (
            <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                <Activity className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#172033] leading-snug">{item.title}</p>
                {item.detail && (
                  <p className="text-xs text-[#64748B] mt-0.5">{item.detail}</p>
                )}
                {item.timestamp && (
                  <p className="text-[11px] text-[#64748B] mt-1 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{new Date(item.timestamp).toLocaleString('en-IN')}</span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Activity}
          title="No recorded activity yet"
          description="Real application events, traveller assignments, budget updates, and CatBoost predictions will appear here once recorded."
        />
      )}
    </Card>
  );
}
