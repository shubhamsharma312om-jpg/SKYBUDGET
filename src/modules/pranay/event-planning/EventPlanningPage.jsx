/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  ArrowLeft,
  Calculator,
  User,
  Users,
  Save,
  X,
  CheckCircle2,
  ArrowRight,
  Plane,
  Layers,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Notification,
} from '../../../design-system';
import { AIRPORTS } from '../../../shared/constants/airports';
import { createEvent } from '../../../services/travelApiService';
import { formatCatBoostLabel } from '../../shubham/fare-estimator/fareEstimatorDefaults';
import {
  EVENT_STATUS_OPTIONS,
  GROUP_EVENT_TYPE_OPTIONS,
} from '../events/components/eventStatusUtils';
import PlannerStepper from './components/PlannerStepper';
import PredictionSummaryCard from './components/PredictionSummaryCard';
import {
  PLANNER_STEPS,
  clearTransientPlannerPredictionContext,
  formatINRPrecise,
  getTransientPlannerPredictionContext,
  normalizeIncomingPredictionContext,
} from './predictionContext';

function buildAutoIndividualEventName(sourceCity, destinationCity, departureDate) {
  if (!sourceCity || !destinationCity) return 'Individual Travel Plan';
  const base = `${sourceCity} to ${destinationCity} Trip`;
  return departureDate ? `${base} (${departureDate})` : base;
}

export default function EventPlanningPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [predictionContext, setPredictionContext] = useState(() => {
    const fromRoute = normalizeIncomingPredictionContext(location.state?.predictionContext);
    if (fromRoute) return fromRoute;
    return normalizeIncomingPredictionContext(getTransientPlannerPredictionContext());
  });

  const [activeStepId, setActiveStepId] = useState(1);

  // Step 1 — Event Details State
  const [travelType, setTravelType] = useState('INDIVIDUAL');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Individual');
  const [organizerName, setOrganizerName] = useState('');
  const [status, setStatus] = useState('Planned');
  const [sourceCity, setSourceCity] = useState(() => predictionContext?.source_city || 'Delhi');
  const [destinationCity, setDestinationCity] = useState(
    () => predictionContext?.destination_city || 'Mumbai'
  );
  const [departureDate, setDepartureDate] = useState(
    () => predictionContext?.departure_date || ''
  );
  const [returnDate, setReturnDate] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // Submission / Feedback State
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedEvent, setSavedEvent] = useState(null);

  // Sync if user arrives with a fresh navigation state from AI Fare Estimator
  useEffect(() => {
    const incoming = normalizeIncomingPredictionContext(location.state?.predictionContext);
    if (!incoming) return;
    setPredictionContext(incoming);
    setSourceCity(incoming.source_city);
    setDestinationCity(incoming.destination_city);
    setDepartureDate(incoming.departure_date || '');
    setActiveStepId(1);
    setSavedEvent(null);
    setFormError('');
  }, [location.state]);

  const cityOptions = useMemo(() => {
    const base = AIRPORTS.map((airport) => ({
      value: airport.city,
      label: `${airport.city} (${airport.code})`,
    }));
    const seen = new Set(base.map((item) => item.value));
    [sourceCity, destinationCity, predictionContext?.source_city, predictionContext?.destination_city].forEach(
      (city) => {
        if (city && !seen.has(city)) {
          base.push({ value: city, label: city });
          seen.add(city);
        }
      }
    );
    return base;
  }, [sourceCity, destinationCity, predictionContext]);

  const handleTravelTypeChange = (nextType) => {
    setFormError('');
    setTravelType(nextType);
    if (nextType === 'INDIVIDUAL') {
      setEventType('Individual');
      setOrganizerName('');
    } else {
      setEventType((prev) => (prev === 'Individual' ? 'Corporate' : prev));
    }
  };

  // Structured integration state ready for Steps 2–5 in subsequent phases
  const plannerState = useMemo(
    () => ({
      currentStep: activeStepId,
      eventDetails: {
        travelType,
        eventName: eventName.trim(),
        eventType: travelType === 'INDIVIDUAL' ? 'Individual' : eventType,
        organizerName: travelType === 'GROUP' ? organizerName.trim() : '',
        status,
        sourceCity,
        destinationCity,
        departureDate,
        returnDate,
        eventDescription: eventDescription.trim(),
        additionalNotes: additionalNotes.trim(),
      },
      predictionContext,
      integrationSlots: {
        passengers: null,
        fareSummary: predictionContext
          ? {
              perPassengerFare: predictionContext.predicted_price,
              currency: predictionContext.currency || 'INR',
              airline: predictionContext.airline,
              travelClass: predictionContext.class,
            }
          : null,
        budgetOverview: null,
        reviewAndSave: savedEvent ? { savedEventId: savedEvent.id, eventCode: savedEvent.event_code } : null,
      },
    }),
    [
      activeStepId,
      travelType,
      eventName,
      eventType,
      organizerName,
      status,
      sourceCity,
      destinationCity,
      departureDate,
      returnDate,
      eventDescription,
      additionalNotes,
      predictionContext,
      savedEvent,
    ]
  );

  const stepOneReady = Boolean(
    sourceCity &&
      destinationCity &&
      sourceCity !== destinationCity &&
      departureDate &&
      (!returnDate || returnDate >= departureDate) &&
      (travelType === 'INDIVIDUAL' || eventName.trim())
  );

  const handleCancel = () => {
    clearTransientPlannerPredictionContext();
    if (predictionContext?.source_module === 'ai_fare_estimator') {
      navigate('/fare-estimator');
    } else {
      navigate('/events');
    }
  };

  const handleResetPlanner = () => {
    clearTransientPlannerPredictionContext();
    setPredictionContext(null);
    setTravelType('INDIVIDUAL');
    setEventName('');
    setEventType('Individual');
    setOrganizerName('');
    setStatus('Planned');
    setSourceCity('Delhi');
    setDestinationCity('Mumbai');
    setDepartureDate('');
    setReturnDate('');
    setEventDescription('');
    setAdditionalNotes('');
    setFormError('');
    setSavedEvent(null);
    setActiveStepId(1);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!sourceCity || !destinationCity) {
      setFormError('Both Source City and Destination City are required.');
      return;
    }
    if (sourceCity === destinationCity) {
      setFormError('Source City and Destination City must be different.');
      return;
    }
    if (!departureDate) {
      setFormError('Departure Date is required to save this event.');
      return;
    }
    if (returnDate && returnDate < departureDate) {
      setFormError('Return Date cannot be earlier than Departure Date.');
      return;
    }
    if (travelType === 'GROUP' && !eventName.trim()) {
      setFormError('Event Name is required for Group travel events.');
      return;
    }

    const resolvedEventName =
      eventName.trim() ||
      buildAutoIndividualEventName(sourceCity, destinationCity, departureDate);

    const combinedDescriptionParts = [];
    if (eventDescription.trim()) {
      combinedDescriptionParts.push(eventDescription.trim());
    }
    if (additionalNotes.trim()) {
      combinedDescriptionParts.push(`Additional Notes: ${additionalNotes.trim()}`);
    }

    const payload = {
      travel_type: travelType,
      event_name: resolvedEventName,
      event_type: travelType === 'INDIVIDUAL' ? 'Individual' : eventType,
      organizer_name: travelType === 'GROUP' ? organizerName.trim() || null : null,
      source_city: sourceCity,
      destination_city: destinationCity,
      departure_date: departureDate,
      return_date: returnDate || null,
      passenger_count: travelType === 'INDIVIDUAL' ? 1 : 2,
      description: combinedDescriptionParts.length > 0 ? combinedDescriptionParts.join('\n\n') : null,
      status,
    };

    setSubmitting(true);
    try {
      const created = await createEvent(payload);
      clearTransientPlannerPredictionContext();
      setSavedEvent(created);
    } catch (err) {
      setFormError(err?.message || 'Failed to save event to TiDB Cloud.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedStepMeta = useMemo(
    () => PLANNER_STEPS.find((step) => step.id === activeStepId) || PLANNER_STEPS[0],
    [activeStepId]
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#172033]">Event Planner</h1>
              <Badge variant="info" size="sm">
                Step 1 — Event Details
              </Badge>
              {predictionContext && (
                <Badge variant="success" size="sm" dot>
                  Fare Context Attached
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#64748B] mt-0.5">
              Convert an AI airfare estimate or plan a fresh Individual or Group travel event in TiDB.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/events')}
          >
            Back to Events
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Calculator}
            onClick={() => navigate('/fare-estimator')}
          >
            AI Fare Estimator
          </Button>
        </div>
      </div>

      {/* Imported Prediction Context Banner */}
      {predictionContext && !savedEvent && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Plane className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-[#142B4A] space-y-0.5">
              <p className="font-semibold">
                Flight &amp; fare details populated from{' '}
                {predictionContext.source_module === 'planner_manual_predict'
                  ? 'Event Planner CatBoost check'
                  : 'AI Fare Estimator'}
                : {predictionContext.source_city} → {predictionContext.destination_city} ·{' '}
                <span className="tabular-nums">
                  {formatINRPrecise(predictionContext.predicted_price)}
                </span>{' '}
                ({formatCatBoostLabel(predictionContext.airline)} · {predictionContext.class})
              </p>
              <p className="text-[#475569]">
                CatBoost will not be called again unless you explicitly request a new prediction. No
                event is saved until you click &ldquo;Save Event&rdquo;.
              </p>
            </div>
          </div>
          {predictionContext.departure_date && (
            <Badge variant="navy" size="sm">
              {predictionContext.departure_date}
            </Badge>
          )}
        </div>
      )}

      {/* Save Confirmation Banner */}
      {savedEvent && (
        <Notification
          variant="success"
          title={`Event ${savedEvent.event_code} saved to TiDB`}
          message={`"${savedEvent.event_name}" (${savedEvent.source_city} → ${savedEvent.destination_city}, Departure: ${String(
            savedEvent.departure_date || ''
          ).slice(0, 10)}) has been created successfully.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                icon={ArrowRight}
                onClick={() => navigate('/events')}
              >
                View Events Directory
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleResetPlanner}
              >
                Plan Another Event
              </Button>
            </div>
          }
        />
      )}

      {/* 5-Step Progress Stepper */}
      <PlannerStepper
        activeStepId={activeStepId}
        onSelectStep={setActiveStepId}
        stepOneReady={stepOneReady || Boolean(savedEvent)}
      />

      {/* Step Content */}
      {activeStepId === 1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left 2 Columns: Step 1 — Event Details Form */}
          <div className="lg:col-span-2">
            <Card
              title="STEP 1 — EVENT DETAILS"
              subtitle="Review pre-filled itinerary details and enter event metadata before saving"
              action={
                <Badge variant={travelType === 'GROUP' ? 'info' : 'navy'} size="sm">
                  {travelType === 'GROUP' ? 'Group Travel' : 'Individual Travel'}
                </Badge>
              }
            >
              <form onSubmit={handleSaveEvent} className="space-y-6" noValidate>
                {formError && (
                  <Notification
                    variant="error"
                    title="Event validation error"
                    message={formError}
                    onDismiss={() => setFormError('')}
                  />
                )}

                {/* Travel Type Selection */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    Travel Type
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleTravelTypeChange('INDIVIDUAL')}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        travelType === 'INDIVIDUAL'
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#172033]">
                          <User className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          Individual Travel
                        </span>
                        {travelType === 'INDIVIDUAL' && (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">
                        Single-traveller trip. Group and organization details are not required.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTravelTypeChange('GROUP')}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        travelType === 'GROUP'
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#172033]">
                          <Users className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          Group Travel
                        </span>
                        {travelType === 'GROUP' && (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">
                        Corporate, Family, Friends, Educational, or Team travel event.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Core Event Information */}
                <div className="space-y-3.5 pt-1 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] pt-3">
                    Event Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label={
                        travelType === 'INDIVIDUAL'
                          ? 'Event Name (Optional)'
                          : 'Event Name'
                      }
                      required={travelType === 'GROUP'}
                      value={eventName}
                      onChange={(e) => {
                        setEventName(e.target.value);
                        setFormError('');
                      }}
                      placeholder={
                        travelType === 'INDIVIDUAL'
                          ? buildAutoIndividualEventName(
                              sourceCity,
                              destinationCity,
                              departureDate
                            )
                          : 'e.g. Annual Engineering Summit'
                      }
                      helperText={
                        travelType === 'INDIVIDUAL'
                          ? 'Optional for individual trips; auto-named from route if blank.'
                          : 'Required title identifying this group travel event.'
                      }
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
                      <Input
                        label="Event Type"
                        value="Individual"
                        disabled
                        helperText="Individual travel uses single-traveller defaults."
                      />
                    )}

                    {travelType === 'GROUP' && (
                      <Input
                        label="Organizer / Company Name (Optional)"
                        value={organizerName}
                        onChange={(e) => setOrganizerName(e.target.value)}
                        placeholder="e.g. Operations Desk or Organization Name"
                      />
                    )}

                    <Select
                      label="Initial Status"
                      required
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      options={EVENT_STATUS_OPTIONS}
                    />
                  </div>
                </div>

                {/* Route & Dates */}
                <div className="space-y-3.5 pt-1 border-t border-[#E2E8F0]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                      Route &amp; Schedule
                    </h3>
                    {predictionContext && (
                      <span className="text-[11px] font-medium text-[#2563EB]">
                        Pre-populated from CatBoost prediction
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select
                      label="Source City"
                      required
                      value={sourceCity}
                      onChange={(e) => {
                        setSourceCity(e.target.value);
                        setFormError('');
                      }}
                      options={cityOptions}
                    />

                    <Select
                      label="Destination City"
                      required
                      value={destinationCity}
                      onChange={(e) => {
                        setDestinationCity(e.target.value);
                        setFormError('');
                      }}
                      options={cityOptions}
                    />

                    <Input
                      label="Departure Date"
                      type="date"
                      required
                      value={departureDate}
                      onChange={(e) => {
                        setDepartureDate(e.target.value);
                        setFormError('');
                      }}
                    />

                    <Input
                      label="Return Date (Optional)"
                      type="date"
                      min={departureDate || undefined}
                      value={returnDate}
                      onChange={(e) => {
                        setReturnDate(e.target.value);
                        setFormError('');
                      }}
                    />
                  </div>
                </div>

                {/* Description & Notes */}
                <div className="space-y-3.5 pt-1 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] pt-3">
                    Description &amp; Notes
                  </h3>

                  <Textarea
                    label="Event Description (Optional)"
                    rows={3}
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                    placeholder="Purpose of travel, business agenda, or itinerary overview..."
                  />

                  <Textarea
                    label="Additional Notes (Optional)"
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Special scheduling reminders, terminal preferences, or internal remarks..."
                  />
                </div>

                {/* Action Footer */}
                <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    icon={X}
                    onClick={handleCancel}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {savedEvent && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleResetPlanner}
                      >
                        Plan Another Event
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="primary"
                      icon={Save}
                      loading={submitting}
                    >
                      {submitting ? 'Saving Event...' : 'Save Event'}
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          </div>

          {/* Right Column: Prediction Summary Card */}
          <div className="lg:sticky lg:top-6">
            <PredictionSummaryCard
              predictionContext={predictionContext}
              formSourceCity={sourceCity}
              formDestinationCity={destinationCity}
              formDepartureDate={departureDate}
              onPredictionAttached={(nextContext) => {
                setPredictionContext({
                  ...nextContext,
                  source_module: 'planner_manual_predict',
                });
              }}
              onOpenFullEstimator={() => navigate('/fare-estimator')}
            />
          </div>
        </div>
      ) : (
        /* Steps 2–5 Integration Point Panel */
        <Card
          title={selectedStepMeta.label}
          subtitle={selectedStepMeta.description}
          action={
            <Badge variant="neutral" size="sm">
              Integration Point Ready
            </Badge>
          }
        >
          <div className="space-y-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex items-start gap-3">
              <Layers className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-sm text-[#172033]">
                <p className="font-semibold">
                  {selectedStepMeta.shortTitle} workflow is reserved for the next SKYBUDGET phase.
                </p>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Phase 16 prepares your Step 1 Event Details and CatBoost prediction context cleanly
                  for handoff without modifying or fabricating passenger rosters, budgets, or fare
                  breakdowns.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2">
                <span className="block font-semibold uppercase tracking-wider text-[#142B4A]">
                  Prepared Step 1 Context
                </span>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Travel Type</span>
                  <span className="font-semibold text-[#172033]">
                    {plannerState.eventDetails.travelType === 'GROUP' ? 'Group' : 'Individual'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Route</span>
                  <span className="font-semibold text-[#172033]">
                    {plannerState.eventDetails.sourceCity} → {plannerState.eventDetails.destinationCity}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#64748B]">Departure Date</span>
                  <span className="font-semibold text-[#172033] tabular-nums">
                    {plannerState.eventDetails.departureDate || 'Not set'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2">
                <span className="block font-semibold uppercase tracking-wider text-[#142B4A]">
                  Attached Fare Prediction Slot
                </span>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Status</span>
                  <span className="font-semibold text-[#172033]">
                    {plannerState.predictionContext ? 'CatBoost Context Attached' : 'Manual Mode'}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Predicted Fare</span>
                  <span className="font-semibold text-[#142B4A] tabular-nums">
                    {plannerState.predictionContext
                      ? formatINRPrecise(plannerState.predictionContext.predicted_price)
                      : 'Not predicted'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#64748B]">Saved Event Record</span>
                  <span className="font-semibold text-[#172033]">
                    {savedEvent ? savedEvent.event_code : 'Pending explicit Save Event'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={ArrowLeft}
                onClick={() => setActiveStepId(1)}
              >
                Back to Step 1 — Event Details
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/events')}
              >
                Open Events Directory
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
