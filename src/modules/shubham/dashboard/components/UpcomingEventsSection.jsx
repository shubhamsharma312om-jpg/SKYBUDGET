/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Calendar, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Badge, DataTable, EmptyState } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';

export default function UpcomingEventsSection({ events = [] }) {
  const navigate = useNavigate();

  const columns = [
    {
      key: 'name',
      header: 'Event Name',
      render: (row) => (
        <div className="min-w-0">
          <span className="font-medium text-[#172033] block">{row.name}</span>
          {row.eventCode && (
            <span className="text-[11px] font-mono text-[#64748B]">{row.eventCode}</span>
          )}
        </div>
      ),
    },
    {
      key: 'eventType',
      header: 'Event Type',
      render: (row) => (
        <span className="text-xs font-medium text-[#64748B]">
          {row.eventType || row.travelType || '—'}
        </span>
      ),
    },
    {
      key: 'route',
      header: 'Source & Destination',
      render: (row) => (
        <span className="text-[#172033] whitespace-nowrap">
          {row.sourceCity && row.destinationCity
            ? `${row.sourceCity} → ${row.destinationCity}`
            : row.location || row.destination || '—'}
        </span>
      ),
    },
    {
      key: 'departureDate',
      header: 'Departure Date',
      render: (row) => (
        <span className="text-[#64748B] whitespace-nowrap">
          {formatDate(row.departureDate || row.date) || '—'}
        </span>
      ),
    },
    {
      key: 'travellersCount',
      header: 'Passengers',
      align: 'right',
      render: (row) => (
        <span className="font-medium text-[#172033]">{row.travellersCount ?? 0}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const normalized = String(row.status || 'Planned').toLowerCase();
        const variant =
          normalized === 'completed'
            ? 'success'
            : normalized === 'cancelled'
            ? 'error'
            : normalized === 'planning'
            ? 'warning'
            : 'info';
        return <Badge variant={variant}>{row.status || 'Planned'}</Badge>;
      },
    },
  ];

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
      {events.length > 0 ? (
        <DataTable
          columns={columns}
          data={events.slice(0, 6)}
          onRowClick={() => navigate('/events')}
        />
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
