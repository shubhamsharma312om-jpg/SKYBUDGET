/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Activity, Clock, ChevronDown, ChevronUp, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Badge, EmptyState } from '../../../../design-system';

function resolveActivityRoute(item) {
  const raw = `${item?.type || ''} ${item?.category || ''} ${item?.title || ''}`.toLowerCase();
  if (raw.includes('predict') || raw.includes('fare') || raw.includes('catboost')) {
    return '/fare-estimator';
  }
  if (raw.includes('book') || raw.includes('receipt')) return '/my-bookings';
  if (raw.includes('budget')) return '/financial-management';
  if (raw.includes('expense') || raw.includes('expenditure')) return '/analytics/expenditure';
  if (raw.includes('passenger') || raw.includes('traveller')) return '/travellers';
  if (raw.includes('event')) return '/events';
  return '/';
}

export default function RecentActivitiesSection({ activities = [] }) {
  const navigate = useNavigate();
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D8D0C0] bg-[#FFFFFF] hover:bg-[#FAF7EF] text-xs font-semibold text-[#142B4A] transition-colors cursor-pointer"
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
          className="w-full text-left rounded-xl bg-[#FAF7EF] hover:bg-[#EFF6FF]/75 border border-[#DFD8CA] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#5B6B82] transition-colors cursor-pointer"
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
            <ul className="divide-y divide-[#EAE3D5]">
              {activities.slice(0, 8).map((item) => {
                const targetPath = resolveActivityRoute(item);
                return (
                  <li key={item.id} className="py-1.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => navigate(targetPath)}
                      className="w-full text-left rounded-xl p-2 -mx-1 hover:bg-[#FAF7EF] transition-colors flex items-start gap-3 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/15 text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                        <Activity className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-xs font-semibold text-[#142B4A] leading-snug">
                            {item.title}
                          </p>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" aria-hidden="true" />
                        </div>
                        {item.detail && (
                          <p className="text-xs text-[#5B6B82] mt-0.5">{item.detail}</p>
                        )}
                        {item.timestamp && (
                          <p className="text-[11px] text-[#64748B] mt-1 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>{new Date(item.timestamp).toLocaleString('en-IN')}</span>
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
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
