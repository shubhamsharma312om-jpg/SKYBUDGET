/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  User,
  Plane,
  Calendar,
  MapPin,
  Wallet,
  Receipt,
  Pencil,
  Trash2,
  PlusCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  Modal,
  Badge,
  Button,
  Select,
  Notification,
  SkeletonCard,
  EmptyState,
} from '../../../../design-system';
import { formatDate, formatINR } from '../../../../shared/utilities/formatters';
import {
  assignEventPassengers,
  fetchEvents,
  fetchPassengerById,
  removeEventPassenger,
} from '../../../../services/travelApiService';
import { formatAirlineLabel, getEventStatusVariant } from './passengerUtils';

export default function PassengerProfileModal({
  isOpen,
  onClose,
  passenger,
  onEdit,
  onDelete,
  onUpdated,
}) {
  const [profile, setProfile] = useState(null);
  const [allEvents, setAllEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Event Assignment controls
  const [selectedEventId, setSelectedEventId] = useState('');
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignFeedback, setAssignFeedback] = useState(null);

  const loadProfileData = useCallback(async () => {
    if (!passenger?.id) return;
    setLoading(true);
    setError('');
    try {
      const [detail, eventsList] = await Promise.all([
        fetchPassengerById(passenger.id),
        fetchEvents(),
      ]);
      setProfile(detail);
      setAllEvents(Array.isArray(eventsList) ? eventsList : []);
    } catch (err) {
      setError(err?.message || 'Unable to load passenger profile from TiDB.');
      setProfile(passenger);
    } finally {
      setLoading(false);
    }
  }, [passenger]);

  useEffect(() => {
    if (!isOpen || !passenger?.id) return;
    setSelectedEventId('');
    setAssignFeedback(null);
    loadProfileData();
  }, [isOpen, passenger?.id, loadProfileData]);

  const active = profile || passenger;

  const assignedEvents = useMemo(
    () => (Array.isArray(active?.assigned_events) ? active.assigned_events : []),
    [active]
  );

  const availableEvents = useMemo(() => {
    const assignedSet = new Set(assignedEvents.map((e) => Number(e.id)));
    return allEvents.filter((evt) => !assignedSet.has(Number(evt.id)));
  }, [allEvents, assignedEvents]);

  const selectedCandidateEvent = useMemo(
    () => availableEvents.find((evt) => String(evt.id) === String(selectedEventId)) || null,
    [availableEvents, selectedEventId]
  );

  const isSelectedIndividualFull = Boolean(
    selectedCandidateEvent &&
      selectedCandidateEvent.travel_type === 'INDIVIDUAL' &&
      Number(selectedCandidateEvent.assigned_passengers_count || 0) >= 1
  );

  if (!active) return null;

  const participation = active.event_participation || {
    current: 0,
    upcoming: 0,
    completed: 0,
    cancelled: 0,
    total: assignedEvents.length,
  };

  const financial = active.financial_summary || {
    individual_budget: null,
    total_allocated_budget: 0,
    total_expenses: 0,
    remaining_balance: 0,
    budgets_count: 0,
    expenses_count: 0,
  };

  const budgets = Array.isArray(active.budgets) ? active.budgets : [];
  const expenses = Array.isArray(active.expenses) ? active.expenses : [];

  const handleAssignToEvent = async () => {
    if (!selectedCandidateEvent) return;
    setAssignFeedback(null);

    if (isSelectedIndividualFull) {
      setAssignFeedback({
        variant: 'warning',
        message: `Event ${selectedCandidateEvent.event_code} is an Individual event and already has 1 assigned passenger.`,
      });
      return;
    }

    setAssignBusy(true);
    try {
      await assignEventPassengers(selectedCandidateEvent.id, { passenger_id: active.id });
      setSelectedEventId('');
      setAssignFeedback({
        variant: 'success',
        message: `Assigned ${active.passenger_code} to ${selectedCandidateEvent.event_code} (${selectedCandidateEvent.event_name}).`,
      });
      await loadProfileData();
      onUpdated?.();
    } catch (err) {
      setAssignFeedback({
        variant: 'error',
        message: err?.message || 'Unable to assign passenger to selected event.',
      });
    } finally {
      setAssignBusy(false);
    }
  };

  const handleRemoveFromEvent = async (evt) => {
    setAssignFeedback(null);
    setAssignBusy(true);
    try {
      await removeEventPassenger(evt.id, active.id);
      setAssignFeedback({
        variant: 'success',
        message: `Removed ${active.passenger_code} from ${evt.event_code}.`,
      });
      await loadProfileData();
      onUpdated?.();
    } catch (err) {
      setAssignFeedback({
        variant: 'error',
        message: err?.message || 'Unable to remove passenger from event.',
      });
    } finally {
      setAssignBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={active.full_name}
      subtitle={`${active.passenger_code} · Registered ${formatDate(active.created_at) || '—'}`}
      size="xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Pencil}
              onClick={() => {
                onClose();
                onEdit?.(active);
              }}
            >
              Edit Passenger
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => {
                onClose();
                onDelete?.(active);
              }}
            >
              Delete
            </Button>
          </div>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {loading && !profile ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-6">
          {error && <Notification variant="error" title="Profile load warning" message={error} />}

          {/* Personal Info & Travel Preferences */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Personal Information
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <p className="text-[#64748B]">Passenger ID</p>
                  <p className="font-mono font-semibold text-[#2563EB] mt-0.5">
                    {active.passenger_code}
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Full Name</p>
                  <p className="font-semibold text-[#172033] mt-0.5">{active.full_name}</p>
                </div>
                <div>
                  <p className="text-[#64748B]">Gender</p>
                  <p className="font-medium text-[#172033] mt-0.5">{active.gender || '—'}</p>
                </div>
                <div>
                  <p className="text-[#64748B]">Email</p>
                  <p className="font-medium text-[#172033] mt-0.5 break-all">
                    {active.email || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Phone</p>
                  <p className="font-medium text-[#172033] mt-0.5">{active.phone || '—'}</p>
                </div>
                <div>
                  <p className="text-[#64748B]">Date of Birth</p>
                  <p className="font-medium text-[#172033] mt-0.5">
                    {active.date_of_birth ? formatDate(active.date_of_birth) : '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                <Plane className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Travel Preferences
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <p className="text-[#64748B]">Preferred Airline</p>
                  <p className="font-semibold text-[#172033] mt-0.5">
                    {formatAirlineLabel(active.preferred_airline)}
                  </p>
                </div>
                <div>
                  <p className="text-[#64748B]">Preferred Cabin Class</p>
                  <p className="font-semibold text-[#172033] mt-0.5">
                    {active.preferred_class || 'Any Class'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Event Participation Summary */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              Event Participation
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#64748B]">Current (Ongoing)</p>
                <p className="text-lg font-bold text-[#D97706] mt-1 tabular-nums">
                  {participation.current}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#64748B]">Upcoming</p>
                <p className="text-lg font-bold text-[#2563EB] mt-1 tabular-nums">
                  {participation.upcoming}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#64748B]">Completed</p>
                <p className="text-lg font-bold text-[#16A34A] mt-1 tabular-nums">
                  {participation.completed}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#64748B]">Cancelled</p>
                <p className="text-lg font-bold text-[#DC2626] mt-1 tabular-nums">
                  {participation.cancelled}
                </p>
              </div>
            </div>
          </div>

          {/* Event Assignment Management + Preview */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Event Assignment Management
                </h3>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Preview event details before assigning. Duplicate links and multiple passengers on Individual events are blocked.
                </p>
              </div>
              <Badge variant="info" size="sm">
                {assignedEvents.length} assigned
              </Badge>
            </div>

            {assignFeedback && (
              <Notification
                variant={assignFeedback.variant}
                message={assignFeedback.message}
                onDismiss={() => setAssignFeedback(null)}
              />
            )}

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5 items-end">
                <Select
                  label="Assign to Existing Event"
                  size="sm"
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  placeholder={
                    availableEvents.length === 0
                      ? 'No unassigned events available'
                      : 'Select an event to preview & assign...'
                  }
                  disabled={availableEvents.length === 0}
                  options={availableEvents.map((evt) => ({
                    value: String(evt.id),
                    label: `${evt.event_code} — ${evt.event_name} (${evt.travel_type})`,
                  }))}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  icon={PlusCircle}
                  loading={assignBusy}
                  disabled={!selectedCandidateEvent || isSelectedIndividualFull}
                  onClick={handleAssignToEvent}
                >
                  Assign Event
                </Button>
              </div>

              {selectedCandidateEvent && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#172033]">
                      {selectedCandidateEvent.event_code} · {selectedCandidateEvent.event_name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={selectedCandidateEvent.travel_type === 'GROUP' ? 'info' : 'navy'}
                        size="sm"
                      >
                        {selectedCandidateEvent.travel_type}
                      </Badge>
                      <Badge variant={getEventStatusVariant(selectedCandidateEvent.status)} size="sm">
                        {selectedCandidateEvent.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      {selectedCandidateEvent.source_city} → {selectedCandidateEvent.destination_city}
                    </span>
                    <span>
                      Departure: {formatDate(selectedCandidateEvent.departure_date)}
                      {selectedCandidateEvent.return_date
                        ? ` · Return: ${formatDate(selectedCandidateEvent.return_date)}`
                        : ' (One-way)'}
                    </span>
                    <span>
                      Passengers: {selectedCandidateEvent.assigned_passengers_count ?? 0} /{' '}
                      {selectedCandidateEvent.passenger_count}
                    </span>
                  </div>
                  {isSelectedIndividualFull && (
                    <div className="flex items-center gap-1.5 text-[#D97706] font-medium pt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Cannot assign: Individual events permit only 1 passenger and this event is already assigned.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Travel History Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
              Travel History ({assignedEvents.length})
            </h3>
            {assignedEvents.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No travel events assigned"
                description="Use the selector above to assign this passenger to an Individual or Group event."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B] uppercase">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Event Name</th>
                      <th className="py-2.5 px-3.5 font-semibold">Type</th>
                      <th className="py-2.5 px-3.5 font-semibold">Source City</th>
                      <th className="py-2.5 px-3.5 font-semibold">Destination City</th>
                      <th className="py-2.5 px-3.5 font-semibold">Departure Date</th>
                      <th className="py-2.5 px-3.5 font-semibold">Return Date</th>
                      <th className="py-2.5 px-3.5 font-semibold">Status</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                    {assignedEvents.map((evt) => (
                      <tr key={evt.id}>
                        <td className="py-2.5 px-3.5">
                          <p className="font-semibold text-[#172033]">{evt.event_name}</p>
                          <p className="font-mono text-[11px] text-[#2563EB]">{evt.event_code}</p>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <Badge variant={evt.travel_type === 'GROUP' ? 'info' : 'navy'} size="sm">
                            {evt.travel_type}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3.5 text-[#172033]">{evt.source_city}</td>
                        <td className="py-2.5 px-3.5 text-[#172033]">{evt.destination_city}</td>
                        <td className="py-2.5 px-3.5 text-[#172033] whitespace-nowrap">
                          {formatDate(evt.departure_date)}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#64748B] whitespace-nowrap">
                          {evt.return_date ? formatDate(evt.return_date) : 'One-way'}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <Badge variant={getEventStatusVariant(evt.status)} size="sm" dot>
                            {evt.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={assignBusy}
                            onClick={() => handleRemoveFromEvent(evt)}
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Financial Overview & Expense History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Passenger Financial Overview
              </h3>
              <span className="text-xs text-[#64748B]">
                {financial.budgets_count} budget(s) · {financial.expenses_count} expense(s)
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Individual Budget</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {financial.individual_budget !== null
                    ? formatINR(financial.individual_budget)
                    : 'Not set'}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Total Allocated Budget</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINR(financial.total_allocated_budget)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Actual Expenses</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINR(financial.total_expenses)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Remaining Balance</p>
                <p
                  className={`text-lg font-bold mt-1 tabular-nums ${
                    financial.remaining_balance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {formatINR(financial.remaining_balance)}
                </p>
              </div>
            </div>

            {(budgets.length > 0 || expenses.length > 0) ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {budgets.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-[#172033]">
                      Associated Budgets ({budgets.length})
                    </p>
                    <div className="divide-y divide-[#E2E8F0]">
                      {budgets.map((b) => (
                        <div
                          key={b.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#172033] truncate">{b.budget_name}</p>
                            <p className="text-[#64748B]">
                              {b.budget_type}
                              {b.event_code ? ` · ${b.event_code}` : ''}
                            </p>
                          </div>
                          <span className="font-semibold text-[#172033] tabular-nums">
                            {formatINR(b.allocated_amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {expenses.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-[#172033] inline-flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      Expense History ({expenses.length})
                    </p>
                    <div className="divide-y divide-[#E2E8F0]">
                      {expenses.map((ex) => (
                        <div
                          key={ex.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#172033] truncate">{ex.description}</p>
                            <p className="text-[#64748B]">
                              {ex.category} · {formatDate(ex.expense_date)}
                              {ex.event_code ? ` · ${ex.event_code}` : ''}
                            </p>
                          </div>
                          <span className="font-semibold text-[#172033] tabular-nums">
                            {formatINR(ex.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] bg-[#F6F8FC] rounded-xl border border-dashed border-[#CBD5E1] px-4 py-3">
                No budgets or expense records are linked to this passenger in TiDB yet.
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
