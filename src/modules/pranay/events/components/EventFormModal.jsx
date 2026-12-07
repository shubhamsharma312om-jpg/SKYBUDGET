/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { User, Users, UserPlus, Trash2, Search, CheckCircle2, CreditCard } from 'lucide-react';
import {
  Modal,
  Button,
  Input,
  Select,
  Textarea,
  Badge,
  Notification,
} from '../../../../design-system';
import { AIRPORTS } from '../../../../shared/constants/airports';
import {
  DEMO_PAYMENT_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from '../../../shubham/booking/bookingUtils';
import {
  assignEventPassengers,
  createEvent,
  fetchEventById,
  removeEventPassenger,
  updateEvent,
} from '../../../../services/travelApiService';
import {
  EVENT_STATUS_OPTIONS,
  GROUP_EVENT_TYPE_OPTIONS,
  normalizeDisplayStatus,
} from './eventStatusUtils';

const AIRLINE_OPTIONS = [
  { value: '', label: 'No Preference' },
  { value: 'Vistara', label: 'Vistara' },
  { value: 'Indigo', label: 'IndiGo' },
  { value: 'Air_India', label: 'Air India' },
  { value: 'AirAsia', label: 'AirAsia' },
  { value: 'SpiceJet', label: 'SpiceJet' },
  { value: 'GO_FIRST', label: 'GO FIRST' },
];

const CLASS_OPTIONS = [
  { value: '', label: 'Any Class' },
  { value: 'Economy', label: 'Economy' },
  { value: 'Business', label: 'Business' },
];

function emptyPassengerDraft() {
  return {
    full_name: '',
    email: '',
    phone: '',
    preferred_airline: '',
    preferred_class: '',
  };
}

function toInputDate(val) {
  if (!val) return '';
  return String(val).slice(0, 10);
}

export default function EventFormModal({
  isOpen,
  onClose,
  initialEvent = null,
  passengers = [],
  onSaved,
  onPassengersChanged,
}) {
  const isEdit = Boolean(initialEvent?.id);

  // Basic & Travel fields
  const [travelType, setTravelType] = useState('INDIVIDUAL');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Individual');
  const [organizerName, setOrganizerName] = useState('');
  const [status, setStatus] = useState('Planned');
  const [sourceCity, setSourceCity] = useState('Delhi');
  const [destinationCity, setDestinationCity] = useState('Mumbai');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [passengerCount, setPassengerCount] = useState(1);
  const [description, setDescription] = useState('');

  // Create Mode — Individual Passenger assignment
  const [individualMode, setIndividualMode] = useState('new'); // 'new' | 'existing'
  const [selectedIndividualId, setSelectedIndividualId] = useState('');
  const [individualDraft, setIndividualDraft] = useState(emptyPassengerDraft());

  // Create Mode — Group Passenger assignment
  const [passengerSearch, setPassengerSearch] = useState('');
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [groupNewDrafts, setGroupNewDrafts] = useState([]);

  // Edit Mode — Live Assigned Passengers management
  const [assignedPassengers, setAssignedPassengers] = useState([]);
  const [loadingAssigned, setLoadingAssigned] = useState(false);
  const [editAssignMode, setEditAssignMode] = useState('existing'); // 'existing' | 'new'
  const [editExistingId, setEditExistingId] = useState('');
  const [editNewDraft, setEditNewDraft] = useState(emptyPassengerDraft());
  const [assignBusy, setAssignBusy] = useState(false);
  const [assignFeedback, setAssignFeedback] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Edit Mode — Payment Status & Proposal-to-Receipt Conversion
  const [initialPaymentStatus, setInitialPaymentStatus] = useState('Not Set');
  const [paymentStatus, setPaymentStatus] = useState('Not Paid');
  const [paymentMethod, setPaymentMethod] = useState('UPI / QR');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Dynamic city options preserving any non-default city already saved in TiDB
  const cityOptions = useMemo(() => {
    const base = AIRPORTS.map((a) => ({
      value: a.city,
      label: `${a.city} (${a.code})`,
    }));
    const existingCities = new Set(base.map((c) => c.value));
    [sourceCity, destinationCity].forEach((city) => {
      if (city && !existingCities.has(city)) {
        base.push({ value: city, label: city });
        existingCities.add(city);
      }
    });
    return base;
  }, [sourceCity, destinationCity]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setAssignFeedback(null);
    setPassengerSearch('');

    if (initialEvent) {
      const tType = initialEvent.travel_type === 'GROUP' ? 'GROUP' : 'INDIVIDUAL';
      setTravelType(tType);
      setEventName(initialEvent.event_name || '');
      setEventType(initialEvent.event_type || (tType === 'INDIVIDUAL' ? 'Individual' : 'Corporate'));
      setOrganizerName(initialEvent.organizer_name || '');
      setStatus(normalizeDisplayStatus(initialEvent.status));
      setSourceCity(initialEvent.source_city || 'Delhi');
      setDestinationCity(initialEvent.destination_city || 'Mumbai');
      setDepartureDate(toInputDate(initialEvent.departure_date));
      setReturnDate(toInputDate(initialEvent.return_date));
      setPassengerCount(Number(initialEvent.passenger_count) || 1);
      setDescription(initialEvent.description || '');
      setAssignedPassengers(Array.isArray(initialEvent.passengers) ? initialEvent.passengers : []);
      setEditAssignMode(passengers.length > 0 ? 'existing' : 'new');
      setEditExistingId('');
      setEditNewDraft(emptyPassengerDraft());

      const initPay = initialEvent.payment_status || 'Not Set';
      setInitialPaymentStatus(initPay);
      setPaymentStatus(
        initPay === 'Paid' || initPay === 'Not Paid' || initPay === 'Failed'
          ? initPay
          : 'Not Paid'
      );
      setPaymentMethod(initialEvent.payment_method || 'UPI / QR');
      setPaymentNotes('');

      setLoadingAssigned(true);
      fetchEventById(initialEvent.id)
        .then((detail) => {
          if (Array.isArray(detail?.passengers)) {
            setAssignedPassengers(detail.passengers);
          }
          if (detail?.payment_status) {
            setInitialPaymentStatus(detail.payment_status);
            if (['Paid', 'Not Paid', 'Failed'].includes(detail.payment_status)) {
              setPaymentStatus(detail.payment_status);
            }
          }
          if (detail?.payment_method) {
            setPaymentMethod(detail.payment_method);
          }
        })
        .catch(() => {
          // Retain initialEvent.passengers fallback if background refresh fails
        })
        .finally(() => {
          setLoadingAssigned(false);
        });
    } else {
      setTravelType('INDIVIDUAL');
      setEventName('');
      setEventType('Individual');
      setOrganizerName('');
      setStatus('Planned');
      setSourceCity('Delhi');
      setDestinationCity('Mumbai');
      setDepartureDate('');
      setReturnDate('');
      setPassengerCount(1);
      setDescription('');
      setIndividualMode(passengers.length > 0 ? 'existing' : 'new');
      setSelectedIndividualId('');
      setIndividualDraft(emptyPassengerDraft());
      setSelectedGroupIds([]);
      setGroupNewDrafts([]);
      setAssignedPassengers([]);
    }
  }, [isOpen, initialEvent, passengers.length]);

  const handleTravelTypeSwitch = (nextType) => {
    if (isEdit && nextType === 'INDIVIDUAL' && assignedPassengers.length > 1) {
      setFormError(
        `Remove ${assignedPassengers.length - 1} assigned passenger(s) before switching this event to Individual.`
      );
      return;
    }
    setFormError('');
    setTravelType(nextType);
    if (nextType === 'INDIVIDUAL') {
      setEventType('Individual');
      setPassengerCount(1);
    } else {
      if (eventType === 'Individual') setEventType('Corporate');
      setPassengerCount((prev) => (Number(prev) < 2 ? 2 : Number(prev)));
    }
  };

  // Filtered existing passengers for Group creation multi-select
  const filteredExistingPassengers = useMemo(() => {
    const q = passengerSearch.trim().toLowerCase();
    if (!q) return passengers;
    return passengers.filter(
      (p) =>
        String(p.full_name || '').toLowerCase().includes(q) ||
        String(p.passenger_code || '').toLowerCase().includes(q) ||
        String(p.email || '').toLowerCase().includes(q)
    );
  }, [passengers, passengerSearch]);

  // Available passengers not yet assigned in Edit Mode
  const unassignedPassengers = useMemo(() => {
    const assignedSet = new Set(assignedPassengers.map((p) => Number(p.id)));
    return passengers.filter((p) => !assignedSet.has(Number(p.id)));
  }, [passengers, assignedPassengers]);

  const toggleGroupExisting = (id) => {
    const numericId = Number(id);
    setSelectedGroupIds((prev) =>
      prev.includes(numericId) ? prev.filter((item) => item !== numericId) : [...prev, numericId]
    );
  };

  const handleAddGroupDraftRow = () => {
    setGroupNewDrafts((prev) => [...prev, emptyPassengerDraft()]);
  };

  const handleUpdateGroupDraftRow = (idx, field, val) => {
    setGroupNewDrafts((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const handleRemoveGroupDraftRow = (idx) => {
    setGroupNewDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const validGroupNewDraftsCount = useMemo(
    () => groupNewDrafts.filter((d) => d.full_name.trim()).length,
    [groupNewDrafts]
  );

  const selectedCreatePassengerCount = useMemo(() => {
    if (travelType === 'INDIVIDUAL') {
      if (individualMode === 'existing') return selectedIndividualId ? 1 : 0;
      return individualDraft.full_name.trim() ? 1 : 0;
    }
    return selectedGroupIds.length + validGroupNewDraftsCount;
  }, [
    travelType,
    individualMode,
    selectedIndividualId,
    individualDraft.full_name,
    selectedGroupIds.length,
    validGroupNewDraftsCount,
  ]);

  const handleEditAssignPassenger = async () => {
    if (!initialEvent?.id) return;
    setAssignFeedback(null);

    if (travelType === 'INDIVIDUAL' && assignedPassengers.length >= 1) {
      setAssignFeedback({
        variant: 'warning',
        message:
          'Individual events allow only 1 passenger. Remove the current passenger first to assign another.',
      });
      return;
    }

    let body;
    if (editAssignMode === 'existing') {
      if (!editExistingId) {
        setAssignFeedback({ variant: 'error', message: 'Select an unassigned passenger to add.' });
        return;
      }
      if (assignedPassengers.some((p) => Number(p.id) === Number(editExistingId))) {
        setAssignFeedback({
          variant: 'error',
          message: 'This passenger is already assigned to the event.',
        });
        return;
      }
      body = { passenger_id: Number(editExistingId) };
    } else {
      if (!editNewDraft.full_name.trim()) {
        setAssignFeedback({ variant: 'error', message: 'Passenger full name is required.' });
        return;
      }
      body = {
        passenger: {
          full_name: editNewDraft.full_name.trim(),
          email: editNewDraft.email.trim() || null,
          phone: editNewDraft.phone.trim() || null,
          preferred_airline: editNewDraft.preferred_airline || null,
          preferred_class: editNewDraft.preferred_class || null,
        },
      };
    }

    setAssignBusy(true);
    try {
      const updatedList = await assignEventPassengers(initialEvent.id, body);
      setAssignedPassengers(Array.isArray(updatedList) ? updatedList : []);
      setEditExistingId('');
      setEditNewDraft(emptyPassengerDraft());
      setAssignFeedback({
        variant: 'success',
        message: 'Passenger assigned to event in TiDB.',
      });
      onPassengersChanged?.();
    } catch (err) {
      setAssignFeedback({
        variant: 'error',
        message: err?.message || 'Unable to assign passenger to event.',
      });
    } finally {
      setAssignBusy(false);
    }
  };

  const handleEditRemovePassenger = async (passengerId) => {
    if (!initialEvent?.id) return;
    setAssignFeedback(null);
    setAssignBusy(true);
    try {
      await removeEventPassenger(initialEvent.id, passengerId);
      setAssignedPassengers((prev) => prev.filter((p) => Number(p.id) !== Number(passengerId)));
      setAssignFeedback({
        variant: 'success',
        message: 'Passenger removed from event.',
      });
      onPassengersChanged?.();
    } catch (err) {
      setAssignFeedback({
        variant: 'error',
        message: err?.message || 'Unable to remove passenger.',
      });
    } finally {
      setAssignBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!sourceCity || !destinationCity) {
      setFormError('Both source city and destination city are required.');
      return;
    }
    if (sourceCity === destinationCity) {
      setFormError('Source city and destination city must be different.');
      return;
    }
    if (!departureDate) {
      setFormError('Departure date is required.');
      return;
    }
    if (returnDate && returnDate < departureDate) {
      setFormError('Return date cannot be earlier than departure date.');
      return;
    }

    if (isEdit) {
      if (!eventName.trim()) {
        setFormError('Event name is required.');
        return;
      }
      if (travelType === 'INDIVIDUAL' && assignedPassengers.length > 1) {
        setFormError('Individual events cannot have more than one assigned passenger.');
        return;
      }

      const shouldSendPayment =
        initialPaymentStatus !== 'Not Set' || paymentStatus === 'Paid' || paymentStatus === 'Failed';
      const convertingToPaid = initialPaymentStatus !== 'Paid' && paymentStatus === 'Paid';

      const editPayload = {
        event_name: eventName.trim(),
        event_type: travelType === 'INDIVIDUAL' ? 'Individual' : eventType,
        travel_type: travelType,
        organizer_name: travelType === 'GROUP' ? organizerName.trim() || null : null,
        source_city: sourceCity,
        destination_city: destinationCity,
        departure_date: departureDate,
        return_date: returnDate || null,
        passenger_count:
          travelType === 'INDIVIDUAL'
            ? 1
            : Math.max(Number(passengerCount) || 1, assignedPassengers.length, 1),
        description: description.trim() || null,
        status,
        ...(shouldSendPayment
          ? {
              payment_status: paymentStatus,
              payment_method: paymentMethod,
              payment_notes: paymentNotes.trim() || null,
            }
          : {}),
      };

      setSubmitting(true);
      try {
        const updated = await updateEvent(initialEvent.id, editPayload);
        const msg = convertingToPaid
          ? `Event ${updated.event_code} converted to Paid cleanly! Official Payment Receipt unlocked on this same event.`
          : `Event ${updated.event_code} updated successfully.`;
        onSaved?.(updated, msg, { convertedToPaid: convertingToPaid });
        onClose();
      } catch (err) {
        setFormError(err?.message || 'Unable to update event.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Create Mode validation & payload
    let payload;
    if (travelType === 'INDIVIDUAL') {
      if (individualMode === 'existing') {
        if (!selectedIndividualId) {
          setFormError('Select an existing passenger or switch to Create New Passenger.');
          return;
        }
        const matched = passengers.find((p) => String(p.id) === String(selectedIndividualId));
        const resolvedName =
          eventName.trim() ||
          (matched ? `${matched.full_name} — ${sourceCity} to ${destinationCity}` : '');
        payload = {
          travel_type: 'INDIVIDUAL',
          event_type: 'Individual',
          event_name: resolvedName || undefined,
          source_city: sourceCity,
          destination_city: destinationCity,
          departure_date: departureDate,
          return_date: returnDate || null,
          passenger_count: 1,
          description: description.trim() || null,
          status,
          passenger_id: Number(selectedIndividualId),
        };
      } else {
        if (!individualDraft.full_name.trim()) {
          setFormError('Passenger full name is required for Individual travel.');
          return;
        }
        payload = {
          travel_type: 'INDIVIDUAL',
          event_type: 'Individual',
          event_name: eventName.trim() || undefined,
          source_city: sourceCity,
          destination_city: destinationCity,
          departure_date: departureDate,
          return_date: returnDate || null,
          passenger_count: 1,
          description: description.trim() || null,
          status,
          passenger: {
            full_name: individualDraft.full_name.trim(),
            email: individualDraft.email.trim() || null,
            phone: individualDraft.phone.trim() || null,
            preferred_airline: individualDraft.preferred_airline || null,
            preferred_class: individualDraft.preferred_class || null,
          },
        };
      }
    } else {
      if (!eventName.trim()) {
        setFormError('Event name is required for Group events.');
        return;
      }
      const uniqueExistingIds = Array.from(new Set(selectedGroupIds.map((id) => Number(id))));
      const newPassengersList = groupNewDrafts
        .filter((row) => row.full_name.trim())
        .map((row) => ({
          full_name: row.full_name.trim(),
          email: row.email.trim() || null,
          phone: row.phone.trim() || null,
          preferred_airline: row.preferred_airline || null,
          preferred_class: row.preferred_class || null,
        }));

      const totalLinked = uniqueExistingIds.length + newPassengersList.length;
      if (totalLinked === 0) {
        setFormError('Assign at least one existing or newly created passenger to the Group event.');
        return;
      }

      payload = {
        travel_type: 'GROUP',
        event_name: eventName.trim(),
        event_type: eventType === 'Individual' ? 'Corporate' : eventType,
        organizer_name: organizerName.trim() || null,
        source_city: sourceCity,
        destination_city: destinationCity,
        departure_date: departureDate,
        return_date: returnDate || null,
        passenger_count: Math.max(Number(passengerCount) || 1, totalLinked, 1),
        description: description.trim() || null,
        status,
        passenger_ids: uniqueExistingIds,
        passengers: newPassengersList,
      };
    }

    setSubmitting(true);
    try {
      const created = await createEvent(payload);
      onSaved?.(created, `Event ${created.event_code} created successfully.`);
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Unable to create event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Event — ${initialEvent?.event_code}` : 'Create Travel Event'}
      subtitle={
        isEdit
          ? 'Update itinerary details, status, and assigned passengers'
          : 'Configure Individual or Group travel itinerary and assign passengers'
      }
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {formError && <Notification variant="error" title="Validation error" message={formError} />}

        {/* Travel Type Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleTravelTypeSwitch('INDIVIDUAL')}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              travelType === 'INDIVIDUAL'
                ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-sm text-[#172033]">
                <User className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Individual Travel
              </span>
              {travelType === 'INDIVIDUAL' && (
                <Badge variant="info" size="sm">
                  1 Passenger
                </Badge>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Single-traveller itinerary without group coordinator overhead.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleTravelTypeSwitch('GROUP')}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              travelType === 'GROUP'
                ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold text-sm text-[#172033]">
                <Users className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Group Travel
              </span>
              {travelType === 'GROUP' && (
                <Badge variant="info" size="sm">
                  Multi-Passenger
                </Badge>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Corporate, Family, Friends, or Team travel with multiple assigned passengers.
            </p>
          </button>
        </div>

        {/* Basic Info Section */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
            Basic Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Input
              label={travelType === 'INDIVIDUAL' && !isEdit ? 'Event Name (Optional)' : 'Event Name'}
              required={travelType === 'GROUP' || isEdit}
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder={
                travelType === 'INDIVIDUAL'
                  ? 'Auto-generated from passenger & route if blank'
                  : 'e.g. Annual Engineering Summit'
              }
              className="sm:col-span-2 lg:col-span-1"
            />

            {travelType === 'GROUP' ? (
              <Select
                label="Event Type"
                required
                value={eventType === 'Individual' ? 'Corporate' : eventType}
                onChange={(e) => setEventType(e.target.value)}
                options={GROUP_EVENT_TYPE_OPTIONS}
              />
            ) : (
              <Input label="Event Type" value="Individual" disabled />
            )}

            <Select
              label="Event Status"
              required
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={EVENT_STATUS_OPTIONS}
            />

            {travelType === 'GROUP' && (
              <>
                <Input
                  label="Organizer Name (Optional)"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  placeholder="e.g. Travel Coordinator"
                />
                <Input
                  label="Planned Passenger Capacity"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={passengerCount}
                  onChange={(e) => setPassengerCount(e.target.value)}
                />
              </>
            )}
          </div>
        </div>

        {/* Travel Route & Schedule */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
            Travel Route & Dates
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Select
              label="Source City"
              required
              value={sourceCity}
              onChange={(e) => setSourceCity(e.target.value)}
              options={cityOptions}
            />
            <Select
              label="Destination City"
              required
              value={destinationCity}
              onChange={(e) => setDestinationCity(e.target.value)}
              options={cityOptions}
            />
            <Input
              label="Departure Date"
              type="date"
              required
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
            />
            <Input
              label="Return Date (Optional)"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          </div>

          <Textarea
            label="Description / Trip Notes (Optional)"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional itinerary details or travel policy notes..."
          />
        </div>

        {/* Edit Mode: Payment Status & Proposal-to-Receipt Conversion */}
        {isEdit && (
          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Payment Status &amp; Proposal-to-Receipt Conversion
                </h3>
              </div>
              <Badge
                variant={
                  initialPaymentStatus === 'Paid'
                    ? 'success'
                    : initialPaymentStatus === 'Not Paid'
                    ? 'warning'
                    : initialPaymentStatus === 'Failed'
                    ? 'error'
                    : 'neutral'
                }
                size="sm"
              >
                Current: {initialPaymentStatus}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Select
                label="Payment Status"
                value={paymentStatus}
                disabled={initialPaymentStatus === 'Paid'}
                onChange={(e) => setPaymentStatus(e.target.value)}
                options={DEMO_PAYMENT_STATUS_OPTIONS}
              />
              <Select
                label="Payment Method"
                value={paymentMethod}
                disabled={initialPaymentStatus === 'Paid'}
                onChange={(e) => setPaymentMethod(e.target.value)}
                options={PAYMENT_METHOD_OPTIONS}
              />
              <Input
                label="Settlement Note (Optional)"
                disabled={initialPaymentStatus === 'Paid'}
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="e.g. Client wire settled"
              />
            </div>

            {initialPaymentStatus === 'Paid' ? (
              <p className="text-[11px] text-[#166534] font-medium">
                Payment is already settled (Paid). Original proposals and receipt history remain preserved without duplication.
              </p>
            ) : paymentStatus === 'Paid' ? (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-xs text-[#166534] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Saving will update <strong>{initialEvent?.event_code}</strong> to <strong>Paid</strong>, mark linked proposals as <strong>Confirmed / Paid</strong> (preserving proposal history), and unlock the official PDF <strong>Payment Receipt</strong> without duplicating any event or expense.
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                Change Payment Status from <strong>Not Paid</strong> to <strong>Paid</strong> after customer confirmation to convert this event directly into an official Payment Receipt.
              </p>
            )}
          </div>
        )}

        {/* Passenger Assignment Section */}
        {!isEdit ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  {travelType === 'INDIVIDUAL'
                    ? 'Assign Passenger (Single Traveller)'
                    : 'Assign Group Passengers'}
                </h3>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  {travelType === 'INDIVIDUAL'
                    ? 'Select an existing passenger or create a new passenger record.'
                    : 'Select existing passengers and/or add new passenger profiles. Duplicate IDs are prevented.'}
                </p>
              </div>
              <Badge variant={selectedCreatePassengerCount > 0 ? 'success' : 'neutral'}>
                Selected: {selectedCreatePassengerCount}
                {travelType === 'INDIVIDUAL' ? ' / 1' : ' passenger(s)'}
              </Badge>
            </div>

            {travelType === 'INDIVIDUAL' ? (
              <div className="space-y-3">
                {passengers.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={individualMode === 'existing' ? 'primary' : 'outline'}
                      onClick={() => setIndividualMode('existing')}
                    >
                      Existing Passenger ({passengers.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={individualMode === 'new' ? 'primary' : 'outline'}
                      onClick={() => setIndividualMode('new')}
                    >
                      Create New Passenger
                    </Button>
                  </div>
                )}

                {individualMode === 'existing' && passengers.length > 0 ? (
                  <Select
                    label="Select Existing Passenger"
                    required
                    value={selectedIndividualId}
                    onChange={(e) => setSelectedIndividualId(e.target.value)}
                    placeholder="Choose passenger..."
                    options={passengers.map((p) => ({
                      value: String(p.id),
                      label: `${p.passenger_code} — ${p.full_name}${p.email ? ` (${p.email})` : ''}`,
                    }))}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FFFFFF] p-3.5 rounded-lg border border-[#E2E8F0]">
                    <Input
                      label="Passenger Full Name"
                      required
                      value={individualDraft.full_name}
                      onChange={(e) =>
                        setIndividualDraft((d) => ({ ...d, full_name: e.target.value }))
                      }
                      placeholder="e.g. Aarav Mehta"
                      className="sm:col-span-2"
                    />
                    <Input
                      label="Email (Optional)"
                      type="email"
                      value={individualDraft.email}
                      onChange={(e) => setIndividualDraft((d) => ({ ...d, email: e.target.value }))}
                      placeholder="name@example.com"
                    />
                    <Input
                      label="Phone (Optional)"
                      value={individualDraft.phone}
                      onChange={(e) => setIndividualDraft((d) => ({ ...d, phone: e.target.value }))}
                      placeholder="+91 98XXXXXXXX"
                    />
                    <Select
                      label="Preferred Airline (Optional)"
                      value={individualDraft.preferred_airline}
                      onChange={(e) =>
                        setIndividualDraft((d) => ({ ...d, preferred_airline: e.target.value }))
                      }
                      options={AIRLINE_OPTIONS}
                    />
                    <Select
                      label="Preferred Class (Optional)"
                      value={individualDraft.preferred_class}
                      onChange={(e) =>
                        setIndividualDraft((d) => ({ ...d, preferred_class: e.target.value }))
                      }
                      options={CLASS_OPTIONS}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Existing Multi-select */}
                {passengers.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#172033]">
                        Select Existing Passengers ({selectedGroupIds.length} chosen)
                      </span>
                      <div className="w-full sm:w-64">
                        <Input
                          type="search"
                          size="sm"
                          icon={Search}
                          value={passengerSearch}
                          onChange={(e) => setPassengerSearch(e.target.value)}
                          placeholder="Filter by name, ID, email..."
                        />
                      </div>
                    </div>

                    <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
                      {filteredExistingPassengers.length === 0 ? (
                        <p className="text-xs text-[#64748B] col-span-full py-2 text-center">
                          No matching passengers found.
                        </p>
                      ) : (
                        filteredExistingPassengers.map((p) => {
                          const selected = selectedGroupIds.includes(Number(p.id));
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => toggleGroupExisting(p.id)}
                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#142B4A]'
                                  : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#64748B] hover:bg-[#F6F8FC]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#172033] truncate">
                                  {p.full_name}
                                </p>
                                <p className="text-[11px] font-mono text-[#2563EB] truncate">
                                  {p.passenger_code}
                                </p>
                              </div>
                              {selected && (
                                <CheckCircle2
                                  className="w-4 h-4 text-[#2563EB] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Inline New Group Passengers */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#172033]">
                      Add New Passengers ({validGroupNewDraftsCount})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={UserPlus}
                      onClick={handleAddGroupDraftRow}
                    >
                      Add New Passenger
                    </Button>
                  </div>

                  {groupNewDrafts.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      Click &ldquo;Add New Passenger&rdquo; if any travellers are not yet registered in TiDB.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {groupNewDrafts.map((row, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-[#FFFFFF] p-3 rounded-lg border border-[#E2E8F0]"
                        >
                          <div className="sm:col-span-4">
                            <Input
                              label={`New Passenger ${idx + 1} Name`}
                              size="sm"
                              required
                              value={row.full_name}
                              onChange={(e) =>
                                handleUpdateGroupDraftRow(idx, 'full_name', e.target.value)
                              }
                              placeholder="Full name"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <Input
                              label="Email (Optional)"
                              size="sm"
                              type="email"
                              value={row.email}
                              onChange={(e) =>
                                handleUpdateGroupDraftRow(idx, 'email', e.target.value)
                              }
                              placeholder="Optional"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <Input
                              label="Phone (Optional)"
                              size="sm"
                              value={row.phone}
                              onChange={(e) =>
                                handleUpdateGroupDraftRow(idx, 'phone', e.target.value)
                              }
                              placeholder="Optional"
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              icon={Trash2}
                              aria-label={`Remove new passenger row ${idx + 1}`}
                              onClick={() => handleRemoveGroupDraftRow(idx)}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Edit Mode — Manage Assigned Passengers */
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Assigned Passengers ({assignedPassengers.length})
                </h3>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Add or remove passengers linked to this event directly in TiDB.
                </p>
              </div>
              {loadingAssigned && (
                <span className="text-xs text-[#64748B]">Refreshing list...</span>
              )}
            </div>

            {assignFeedback && (
              <Notification
                variant={assignFeedback.variant}
                message={assignFeedback.message}
                onDismiss={() => setAssignFeedback(null)}
              />
            )}

            {assignedPassengers.length === 0 ? (
              <p className="text-xs text-[#64748B] bg-[#FFFFFF] rounded-lg border border-dashed border-[#CBD5E1] px-3 py-3">
                No passengers currently assigned to this event.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]">
                {assignedPassengers.map((p) => (
                  <div
                    key={p.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#172033] truncate">
                        <span className="font-mono text-xs text-[#2563EB] mr-2">
                          {p.passenger_code}
                        </span>
                        {p.full_name}
                      </p>
                      {(p.email || p.phone) && (
                        <p className="text-xs text-[#64748B] truncate">
                          {[p.email, p.phone].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      disabled={assignBusy}
                      aria-label={`Remove ${p.full_name}`}
                      onClick={() => handleEditRemovePassenger(p.id)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {travelType === 'INDIVIDUAL' && assignedPassengers.length >= 1 ? (
              <p className="text-xs text-[#64748B]">
                Individual events allow 1 passenger. Remove the current passenger to assign another.
              </p>
            ) : (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#172033]">Add Passenger</span>
                  <div className="flex items-center gap-2">
                    {unassignedPassengers.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant={editAssignMode === 'existing' ? 'primary' : 'outline'}
                        onClick={() => setEditAssignMode('existing')}
                      >
                        Existing ({unassignedPassengers.length})
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={editAssignMode === 'new' ? 'primary' : 'outline'}
                      onClick={() => setEditAssignMode('new')}
                    >
                      Create New
                    </Button>
                  </div>
                </div>

                {editAssignMode === 'existing' && unassignedPassengers.length > 0 ? (
                  <div className="flex flex-col sm:flex-row gap-2 items-end">
                    <Select
                      label="Choose Unassigned Passenger"
                      size="sm"
                      value={editExistingId}
                      onChange={(e) => setEditExistingId(e.target.value)}
                      placeholder="Select passenger..."
                      options={unassignedPassengers.map((p) => ({
                        value: String(p.id),
                        label: `${p.passenger_code} — ${p.full_name}`,
                      }))}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={assignBusy}
                      onClick={handleEditAssignPassenger}
                    >
                      Assign
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                    <Input
                      label="Full Name"
                      size="sm"
                      value={editNewDraft.full_name}
                      onChange={(e) =>
                        setEditNewDraft((d) => ({ ...d, full_name: e.target.value }))
                      }
                      placeholder="Passenger name"
                    />
                    <Input
                      label="Email (Optional)"
                      size="sm"
                      type="email"
                      value={editNewDraft.email}
                      onChange={(e) => setEditNewDraft((d) => ({ ...d, email: e.target.value }))}
                      placeholder="Optional"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={assignBusy}
                      onClick={handleEditAssignPassenger}
                    >
                      Create & Assign
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
