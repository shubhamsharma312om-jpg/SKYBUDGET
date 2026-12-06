/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MapPin, CalendarClock, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Badge, EmptyState } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { SKYBUDGET_MEDIA } from '../../../../shared/constants/mediaAssets';

export default function TravelTimelineSection({ upcomingEvents = [] }) {
  const navigate = useNavigate();

  return (
    <Card
      title="Travel Overview"
      subtitle="Chronological upcoming travel timeline from TiDB events"
    >
      {upcomingEvents.length > 0 ? (
        <ol className="relative border-l border-[#E2E8F0] ml-2.5 space-y-5 my-1">
          {upcomingEvents.slice(0, 6).map((evt) => {
            const departure = formatDate(evt.departureDate || evt.date) || 'Date TBD';
            const normalized = String(evt.status || 'Planned').toLowerCase();
            const badgeVariant =
              normalized === 'completed'
                ? 'success'
                : normalized === 'cancelled'
                ? 'error'
                : normalized === 'planning'
                ? 'warning'
                : 'info';

            const routeText =
              evt.sourceCity && evt.destinationCity
                ? `${evt.sourceCity} → ${evt.destinationCity}`
                : evt.location || evt.destination || 'Route not specified';

            return (
              <li key={evt.id} className="ml-5 relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-4 ring-[#FFFFFF]"
                />
                <button
                  type="button"
                  onClick={() => navigate('/events')}
                  className="w-full text-left rounded-lg p-2.5 -m-2.5 hover:bg-[#F6F8FC] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#2563EB]">{departure}</span>
                    <Badge variant={badgeVariant}>{evt.status || 'Planned'}</Badge>
                  </div>
                  <p className="text-sm font-semibold text-[#172033] mt-1">{evt.name}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] mt-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{routeText}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{evt.travellersCount ?? 0} pax</span>
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden border border-[#DFD8CA] bg-[#FAF7EF] flex items-center gap-3 p-3">
            <img
              src={SKYBUDGET_MEDIA.gifs.flightClouds.src}
              alt={SKYBUDGET_MEDIA.gifs.flightClouds.alt}
              loading="lazy"
              className="w-20 h-12 rounded-lg object-cover border border-[#DFD8CA] shrink-0"
            />
            <div className="min-w-0 text-left">
              <p className="text-xs font-semibold text-[#142B4A]">Clear Flight Schedule</p>
              <p className="text-[11px] text-[#5B6B82]">
                Chronological departures appear once upcoming events are scheduled.
              </p>
            </div>
          </div>
          <EmptyState
            icon={CalendarClock}
            title="No upcoming travel dates"
            description="Plan an event to start tracking departures along your corporate timeline."
          />
        </div>
      )}
    </Card>
  );
}
