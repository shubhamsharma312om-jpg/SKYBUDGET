/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Activity, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, Badge, EmptyState } from '../../../../design-system';

export default function RecentActivitiesSection({ activities = [] }) {
  const [expanded, setExpanded] = useState(false);
  const count = activities.length;

  return (
    <Card
      title="Recent Activities"
      subtitle="Recorded platform events and prediction logs"
      action={
        <div className="flex items-center gap-2">
          <Badge variant="neutral" size="sm">
            {count} {count === 1 ? 'Entry' : 'Entries'}
          </Badge>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-controls="dashboard-recent-activities-body"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] hover:bg-[#F8FAFC] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
          >
            <span>{expanded ? 'Collapse' : 'Expand'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      }
    >
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full text-left rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF]/60 border border-[#E2E8F0] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#64748B] transition-colors cursor-pointer"
        >
          <span>
            {count > 0
              ? `Collapsed — Click to view ${Math.min(count, 8)} recent activities and prediction logs.`
              : 'No recorded activity yet.'}
          </span>
          <span className="font-semibold text-[#2563EB] shrink-0">Show details</span>
        </button>
      ) : null}

      <div
        id="dashboard-recent-activities-body"
        className={`grid transition-all duration-300 ease-in-out ${
          expanded ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          {activities.length > 0 ? (
            <ul className="divide-y divide-[#E2E8F0]">
              {activities.slice(0, 8).map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                    <Activity className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#172033] leading-snug">
                      {item.title}
                    </p>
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
        </div>
      </div>
    </Card>
  );
}
