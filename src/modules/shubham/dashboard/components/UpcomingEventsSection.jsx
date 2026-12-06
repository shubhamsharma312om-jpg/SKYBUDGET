/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Calendar, ArrowRight, MapPin, Users, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Badge, EmptyState } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { getCityMedia } from '../../../../shared/constants/mediaAssets';

function getStatusVariant(status) {
  const normalized = String(status || 'Planned').toLowerCase();
  if (normalized === 'completed') return 'success';
  if (normalized === 'cancelled') return 'error';
  if (normalized === 'planning') return 'warning';
  return 'info';
}

export default function UpcomingEventsSection({ events = [] }) {
  const navigate = useNavigate();
  const visibleEvents = events.slice(0, 6);

  return (
    <Card
      title="Upcoming Events"
      subtitle="Scheduled individual and group travel sorted by departure date"
      action={
        <Button
          variant="outline"
          size="sm"
          iconRight={ArrowRight}
          onClick={() => navigate('/events')}
        >
          View All
        </Button>
      }
    >
      {visibleEvents.length > 0 ? (
        <div className="space-y-3">
          {visibleEvents.map((row, idx) => {
            const routeText =
              row.sourceCity && row.destinationCity
                ? `${row.sourceCity} → ${row.destinationCity}`
                : row.location || row.destination || '—';
            const dateText = formatDate(row.departureDate || row.date) || '—';
            const paxCount = row.travellersCount ?? 0;
            const cityThumb = getCityMedia(row.destinationCity || row.sourceCity || row.location);

            return (
              <div
                key={row.id || row.eventCode || idx}
                onClick={() => navigate('/events')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate('/events');
                  }
                }}
                className="sb-card-elevate rounded-xl border border-[#DFD8CA] bg-gradient-to-r from-[#FFFFFF] to-[#FCFBF8] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 cursor-pointer"
              >
                {cityThumb && (
                  <div className="hidden sm:block w-16 h-12 rounded-xl overflow-hidden border border-[#DFD8CA] shrink-0 shadow-xs">
                    <img
                      src={cityThumb.image}
                      alt={cityThumb.alt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#172033] break-words leading-snug">
                      {row.name}
                    </span>
                    {row.eventCode && (
                      <span className="text-[11px] font-mono font-semibold text-[#142B4A] bg-[#F6F8FC] px-2 py-0.5 rounded border border-[#E2E8F0] shrink-0">
                        {row.eventCode}
                      </span>
                    )}
                    <Badge variant={getStatusVariant(row.status)} size="sm">
                      {row.status || 'Planned'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#172033]">
                      <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                      <span>{routeText}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                      <span>{dateText}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                      <span>
                        {paxCount} {paxCount === 1 ? 'Passenger' : 'Passengers'}
                      </span>
                    </span>
                    {(row.eventType || row.travelType) && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]">
                        {row.eventType || row.travelType}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={ExternalLink}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate('/events');
                    }}
                  >
                    Open
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title="No upcoming events scheduled"
          description="No upcoming travel events match the selected date range. Create an event to begin coordinating travel."
          actionLabel="Create Event"
          onAction={() => navigate('/events')}
        />
      )}
    </Card>
  );
}
