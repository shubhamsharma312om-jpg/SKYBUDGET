/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Plane,
  Pencil,
  CheckCircle2,
  UserPlus,
  UserMinus,
} from 'lucide-react';
import { Modal, Button, Badge, SkeletonCard, Notification } from '../../../../design-system';
import { fetchPassengerById } from '../../../../services/travelApiService';
import { formatDate } from '../../../../shared/utilities/formatters';
import {
  formatAirlineLabel,
  getEventStatusVariant,
} from '../../../sai/travellers/components/passengerUtils';

export default function PlannerPassengerDetailsModal({
  isOpen,
  onClose,
  passenger,
  isSelectedForEvent = false,
  travelType = 'INDIVIDUAL',
  onToggleSelectPassenger,
  onEditPassenger,
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !passenger?.id) {
      setProfile(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    fetchPassengerById(passenger.id)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Unable to load passenger profile from TiDB.');
          setProfile(passenger);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, passenger]);

  const record = profile || passenger;
  if (!record) return null;

  const assignedEvents = Array.isArray(record.assigned_events) ? record.assigned_events : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${record.full_name} (${record.passenger_code || `ID #${record.id}`})`}
      subtitle="Passenger profile, contact information, and travel preferences from TiDB Cloud"
      size="lg"
    >
      <div className="space-y-5">
        {error && (
          <Notification
            variant="warning"
            title="Showing cached passenger summary"
            message={error}
          />
        )}

        {loading && !profile ? (
          <div className="py-4">
            <SkeletonCard lines={4} />
          </div>
        ) : (
          <>
            {/* Top Status Banner */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold text-xs border border-[#BFDBFE]">
                  {record.passenger_code || `#${record.id}`}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#172033]">{record.full_name}</p>
                  <p className="text-xs text-[#64748B]">
                    {assignedEvents.length === 0
                      ? 'No prior events linked'
                      : `Linked to ${assignedEvents.length} existing event${
                          assignedEvents.length === 1 ? '' : 's'
                        }`}
                  </p>
                </div>
              </div>
              <Badge variant={isSelectedForEvent ? 'success' : 'neutral'} size="sm" dot={isSelectedForEvent}>
                {isSelectedForEvent
                  ? travelType === 'INDIVIDUAL'
                    ? 'Selected Individual Traveller'
                    : 'Selected in Event Roster'
                  : 'Not Selected for Current Event'}
              </Badge>
            </div>

            {/* Profile Information Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#2563EB]" />
                  Personal &amp; Contact Information
                </h4>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Passenger ID</dt>
                    <dd className="font-mono font-semibold text-[#142B4A]">
                      {record.passenger_code || `ID #${record.id}`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Full Name</dt>
                    <dd className="font-semibold text-[#172033] text-right">{record.full_name}</dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B] flex items-center gap-1">
                      <Mail className="w-3 h-3" /> Email
                    </dt>
                    <dd className="font-medium text-[#172033] truncate max-w-[200px]">
                      {record.email || 'Not provided'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B] flex items-center gap-1">
                      <Phone className="w-3 h-3" /> Phone
                    </dt>
                    <dd className="font-medium text-[#172033] tabular-nums">
                      {record.phone || 'Not provided'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Gender</dt>
                    <dd className="font-medium text-[#172033]">
                      {record.gender || 'Not specified'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1">
                    <dt className="text-[#64748B] flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Date of Birth
                    </dt>
                    <dd className="font-medium text-[#172033] tabular-nums">
                      {record.date_of_birth ? formatDate(record.date_of_birth) : 'Not specified'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#2563EB]" />
                  Travel Preferences &amp; History
                </h4>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Preferred Airline</dt>
                    <dd className="font-semibold text-[#172033]">
                      {formatAirlineLabel(record.preferred_airline)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Preferred Travel Class</dt>
                    <dd className="font-semibold text-[#172033]">
                      {record.preferred_class || 'Any Class'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Existing Events in TiDB</dt>
                    <dd className="font-semibold text-[#172033] tabular-nums">
                      {assignedEvents.length}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                    <dt className="text-[#64748B]">Individual Trips</dt>
                    <dd className="font-medium text-[#172033] tabular-nums">
                      {record.individual_events_count ?? 0}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-1">
                    <dt className="text-[#64748B]">Group Events</dt>
                    <dd className="font-medium text-[#172033] tabular-nums">
                      {record.group_events_count ?? 0}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Prior Event Assignments Summary */}
            {assignedEvents.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Previously Linked Events ({assignedEvents.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto pr-1">
                  {assignedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#172033] truncate">
                          {ev.event_code} · {ev.event_name}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {ev.source_city} → {ev.destination_city} ({formatDate(ev.departure_date)})
                        </p>
                      </div>
                      <Badge variant={getEventStatusVariant(ev.status)} size="sm">
                        {ev.status || 'Planned'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Pencil}
            onClick={() => {
              onClose();
              onEditPassenger?.(record);
            }}
          >
            Edit Passenger Info
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleSelectPassenger && (
              <Button
                type="button"
                variant={isSelectedForEvent ? 'outline' : 'primary'}
                size="sm"
                icon={isSelectedForEvent ? UserMinus : UserPlus}
                onClick={() => {
                  onToggleSelectPassenger(record);
                  onClose();
                }}
              >
                {isSelectedForEvent
                  ? 'Remove from Event'
                  : travelType === 'INDIVIDUAL'
                  ? 'Select as Individual Traveller'
                  : 'Add to Event Roster'}
              </Button>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
