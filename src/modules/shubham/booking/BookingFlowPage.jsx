/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plane,
  Users,
  Armchair,
  UserCheck,
  Calculator,
  FileCheck2,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  CheckCircle2,
  Ticket,
  AlertTriangle,
  QrCode,
  Info,
  Lock,
  Sparkles,
  RefreshCw,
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
import { formatDate } from '../../../shared/utilities/formatters';
import CityRoutePreview from '../../../shared/components/CityRoutePreview';
import {
  formatCatBoostLabel,
  CATBOOST_CITIES,
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  CATBOOST_TIMES,
  CATBOOST_STOPS,
  MIN_DAYS_LEFT,
  MAX_DAYS_LEFT,
  addDaysToIso,
  getLocalTodayIso,
  getAuthoritativeDefaultFlightPreferences,
} from '../fare-estimator/fareEstimatorDefaults';
import { getCachedSettings } from '../../../services/settingsService';
import { useAutoCatBoostPrediction } from '../../../shared/hooks/useAutoCatBoostPrediction';
import {
  MAX_BOOKING_TICKETS,
  PAYMENT_METHOD_OPTIONS,
  DEMO_PAYMENT_STATUS_OPTIONS,
  computeBookingPricing,
  formatINRPrecise,
  getAirportByCity,
  getBookingStatusBadgeVariant,
  getPaymentStatusBadgeVariant,
  getTransientBookingContext,
  clearTransientBookingContext,
} from './bookingUtils';
import CabinSeatMap from './CabinSeatMap';
import BookingQrCode from './BookingQrCode';
import BookingReceipt from './BookingReceipt';
import CustomerProposalWorkspace from '../../proposals/CustomerProposalWorkspace';
import {
  createBooking,
  fetchPaymentGatewayConfig,
} from '../../../services/bookingsService';
import { createUnpaidBookingWithEvent } from '../../../services/proposalsService';

const BOOKING_SECTIONS = [
  { id: 1, label: 'Trip & Tickets', icon: Ticket },
  { id: 2, label: 'Seat Preferences', icon: Armchair },
  { id: 3, label: 'Fare Summary', icon: Calculator },
];

const TICKET_PRESETS = [1, 2, 5, 10, 20, 25, 30];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `bk-${crypto.randomUUID()}`;
  }
  return `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function BookingFlowPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const authoritativeDefaults = useMemo(
    () => getAuthoritativeDefaultFlightPreferences(getCachedSettings().travelPreferences),
    []
  );

  const inheritedContext = useMemo(() => {
    const candidates = [location.state?.bookingContext, getTransientBookingContext()];
    for (const ctx of candidates) {
      if (
        ctx &&
        ctx.source_city &&
        ctx.destination_city &&
        ctx.prediction_id &&
        typeof ctx.predicted_price === 'number' &&
        Number.isFinite(ctx.predicted_price) &&
        ctx.predicted_price > 0
      ) {
        return ctx;
      }
    }
    return null;
  }, [location.state]);

  const isInheritedLocked = Boolean(inheritedContext);

  const [section, setSection] = useState(1);

  // Section 1: Always-visible Trip Fields (empty in Direct Mode until user chooses route + date; locked in Inherited Mode)
  const [sourceCity, setSourceCity] = useState(
    () => inheritedContext?.source_city || ''
  );
  const [destinationCity, setDestinationCity] = useState(
    () => inheritedContext?.destination_city || ''
  );
  const [departureDate, setDepartureDate] = useState(
    () => inheritedContext?.departure_date || ''
  );
  const [bookingDate] = useState(
    () => inheritedContext?.booking_date || getLocalTodayIso()
  );

  // Section 1: Collapsible Additional Flight Information (uses authoritative CatBoost defaults)
  const [additionalFlightOpen, setAdditionalFlightOpen] = useState(false);
  const [airline, setAirline] = useState(
    () => inheritedContext?.airline || authoritativeDefaults.airline
  );
  const [flightNumber, setFlightNumber] = useState(
    () => inheritedContext?.flight || authoritativeDefaults.flight
  );
  const [travelClass, setTravelClass] = useState(
    () => inheritedContext?.class || authoritativeDefaults.classType
  );
  const [departureTime, setDepartureTime] = useState(
    () => inheritedContext?.departure_time || authoritativeDefaults.departureTime
  );
  const [arrivalTime, setArrivalTime] = useState(
    () => inheritedContext?.arrival_time || authoritativeDefaults.arrivalTime
  );
  const [stops, setStops] = useState(
    () => inheritedContext?.stops || authoritativeDefaults.stops
  );
  const [durationHours, setDurationHours] = useState(
    () =>
      inheritedContext?.duration !== null && inheritedContext?.duration !== undefined
        ? String(inheritedContext.duration)
        : authoritativeDefaults.duration
  );

  // Section 1: Ticket Count
  const [ticketCountInput, setTicketCountInput] = useState('1');
  const ticketCount = useMemo(() => {
    const n = Math.floor(Number(ticketCountInput));
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(MAX_BOOKING_TICKETS, n);
  }, [ticketCountInput]);

  // Section 1: Organizer & Primary Contact + Optional Collapsed Passenger Details
  const [organizerName, setOrganizerName] = useState('');
  const [organizerEmail, setOrganizerEmail] = useState('');
  const [organizerPhone, setOrganizerPhone] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [showDetailedPassengers, setShowDetailedPassengers] = useState(false);
  const [passengerDetails, setPassengerDetails] = useState([]);

  // Section 2: Seat Preferences
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seatPruneWarning, setSeatPruneWarning] = useState('');

  // Section 3: Adjustments & Demonstration Payment Details
  const [discountType, setDiscountType] = useState('NONE');
  const [discountScope, setDiscountScope] = useState('PER_PASSENGER');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [additionalChargesInput, setAdditionalChargesInput] = useState('0');
  const [additionalChargesNote, setAdditionalChargesNote] = useState('');

  const [paymentMethod, setPaymentMethod] = useState('UPI / QR');
  const [demoPaymentStatus, setDemoPaymentStatus] = useState('Not Paid');

  // Persistence state
  const idempotencyKeyRef = useRef(generateIdempotencyKey());
  const submitInFlightRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [gatewayConfig, setGatewayConfig] = useState(null);
  const [persistedBooking, setPersistedBooking] = useState(null);
  const [unpaidProposalContext, setUnpaidProposalContext] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Shared prediction consistency controller (Direct Auto-Predict & Re-Predict + Locked Inherited Mode)
  const flightInputs = useMemo(
    () => ({
      sourceCity,
      destinationCity,
      departureDate,
      bookingDate,
      airline,
      flight: flightNumber,
      departureTime,
      arrivalTime,
      stops,
      classType: travelClass,
      duration: durationHours,
    }),
    [
      sourceCity,
      destinationCity,
      departureDate,
      bookingDate,
      airline,
      flightNumber,
      departureTime,
      arrivalTime,
      stops,
      travelClass,
      durationHours,
    ]
  );

  const predictionState = useAutoCatBoostPrediction({
    inputs: flightInputs,
    lockedContext: inheritedContext,
    enabled: !persistedBooking,
    origin: 'direct_booking',
    debounceMs: 280,
  });

  const activePrediction = predictionState.predictionContext;

  useEffect(() => {
    fetchPaymentGatewayConfig()
      .then((cfg) => setGatewayConfig(cfg))
      .catch(() => setGatewayConfig(null));
  }, []);

  const activeUnitFare = useMemo(() => {
    if (!predictionState.isValid || !activePrediction) return 0;
    const parsed = Number(activePrediction.predicted_price);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [predictionState.isValid, activePrediction]);

  const minDepartureDate = useMemo(
    () => addDaysToIso(bookingDate, MIN_DAYS_LEFT),
    [bookingDate]
  );
  const maxDepartureDate = useMemo(
    () => addDaysToIso(bookingDate, MAX_DAYS_LEFT),
    [bookingDate]
  );

  const pricing = useMemo(
    () =>
      computeBookingPricing({
        unitFare: activeUnitFare,
        ticketCount,
        discountType,
        discountScope,
        discountInputValue: discountValueInput,
        additionalCharges: additionalChargesInput,
      }),
    [
      activeUnitFare,
      ticketCount,
      discountType,
      discountScope,
      discountValueInput,
      additionalChargesInput,
    ]
  );

  const handleTicketCountChange = (rawVal) => {
    const cleaned = String(rawVal ?? '').replace(/[^\d]/g, '');
    setTicketCountInput(cleaned || '1');
    const parsed = Math.max(1, Math.min(MAX_BOOKING_TICKETS, Math.floor(Number(cleaned) || 1)));
    if (selectedSeats.length > parsed) {
      setSeatPruneWarning(
        `You previously selected ${selectedSeats.length} seat preferences, which exceeds ${parsed} ticket(s). Trim excess seats or update your ticket count.`
      );
    } else {
      setSeatPruneWarning('');
    }
  };

  const handleTrimExcessSeats = () => {
    setSelectedSeats((prev) => prev.slice(0, ticketCount));
    setSeatPruneWarning('');
  };

  const handleToggleSeat = (seatId) => {
    setErrorMsg('');
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) {
        const next = prev.filter((s) => s !== seatId);
        if (next.length <= ticketCount) setSeatPruneWarning('');
        return next;
      }
      if (prev.length >= ticketCount) {
        return prev;
      }
      return [...prev, seatId];
    });
  };

  const handleAddPassengerRow = () => {
    if (passengerDetails.length >= ticketCount) {
      setErrorMsg(
        `Individual passenger rows (${passengerDetails.length}) cannot exceed ${ticketCount} ticket(s).`
      );
      return;
    }
    setPassengerDetails((prev) => [
      ...prev,
      {
        full_name: '',
        email: '',
        phone: '',
        seat_preference: selectedSeats[prev.length] || '',
      },
    ]);
  };

  const handleUpdatePassengerRow = (index, field, value) => {
    setPassengerDetails((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemovePassengerRow = (index) => {
    setPassengerDetails((prev) => prev.filter((_, idx) => idx !== index));
  };

  const validateSectionOne = () => {
    if (!sourceCity || !destinationCity || sourceCity === destinationCity) {
      setErrorMsg('Select different Source City and Destination City values.');
      return false;
    }
    if (!departureDate) {
      setErrorMsg('Departure Date is required.');
      return false;
    }
    if (predictionState.loading) {
      setErrorMsg('Wait for the live CatBoost airfare prediction to finish before continuing.');
      return false;
    }
    if (!predictionState.isValid || !activePrediction || activeUnitFare <= 0) {
      setErrorMsg(
        predictionState.error ||
          'A valid CatBoost airfare prediction matching these flight details is required before continuing.'
      );
      return false;
    }
    if (ticketCount < 1 || ticketCount > MAX_BOOKING_TICKETS) {
      setErrorMsg(`Ticket count must be between 1 and ${MAX_BOOKING_TICKETS}.`);
      return false;
    }
    if (!organizerName.trim()) {
      setErrorMsg('Primary Contact / Organizer Name is required.');
      return false;
    }
    if (organizerEmail.trim() && !EMAIL_RE.test(organizerEmail.trim())) {
      setErrorMsg('Please enter a valid Organizer Email Address or leave it blank.');
      return false;
    }
    return true;
  };

  const handleReturnToEstimator = () => {
    clearTransientBookingContext();
    navigate('/fare-estimator');
  };

  const handleSaveBookingAndGenerateReceipt = async () => {
    if (submitInFlightRef.current || submitting || persistedBooking) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!validateSectionOne()) {
      setSection(1);
      return;
    }
    if (selectedSeats.length > ticketCount) {
      setErrorMsg(
        `Selected seats (${selectedSeats.length}) exceed ticket count (${ticketCount}). Adjust seats before saving.`
      );
      setSection(2);
      return;
    }
    if (!pricing.isValid) {
      setErrorMsg(
        pricing.discountError ||
          pricing.additionalError ||
          'Please verify fare inputs before saving.'
      );
      return;
    }

    const cleanPassengers = passengerDetails
      .filter((p) => p.full_name.trim())
      .map((p) => ({
        full_name: p.full_name.trim(),
        email: p.email?.trim() || null,
        phone: p.phone?.trim() || null,
        seat_preference: p.seat_preference?.trim() || null,
      }));

    const payload = {
      idempotency_key: idempotencyKeyRef.current,
      save_as_draft: false,
      booking_source: 'DIRECT_BOOKING',
      travel_type: ticketCount > 1 ? 'GROUP' : 'INDIVIDUAL',
      organizer_name: organizerName.trim(),
      organizer_email: organizerEmail.trim() || null,
      organizer_phone: organizerPhone.trim() || null,
      source_city: sourceCity,
      destination_city: destinationCity,
      departure_date: departureDate,
      airline,
      flight_number: flightNumber.trim() || null,
      travel_class: travelClass,
      departure_time: departureTime,
      arrival_time: arrivalTime,
      stops,
      duration_hours: Number(durationHours) || null,
      ticket_count: ticketCount,
      seat_preferences: selectedSeats,
      passenger_details: cleanPassengers,
      predicted_fare_per_ticket: activeUnitFare,
      unit_fare_inr: activeUnitFare,
      fare_source_type: 'CATBOOST_PREDICTED',
      discount_type: discountType,
      discount_scope: discountScope,
      discount_input_value: Number(discountValueInput) || 0,
      additional_charges_inr: Number(additionalChargesInput) || 0,
      additional_charges_note: additionalChargesNote.trim() || null,
      payment_method: paymentMethod,
      demo_payment_status: demoPaymentStatus,
      prediction_snapshot: activePrediction || null,
      notes: bookingNotes.trim() || null,
    };

    submitInFlightRef.current = true;
    setSubmitting(true);
    try {
      if (demoPaymentStatus === 'Not Paid') {
        const res = await createUnpaidBookingWithEvent(payload);
        clearTransientBookingContext();
        setPersistedBooking(null);
        setUnpaidProposalContext({ event: res.event, booking: res.booking });
        setSuccessMsg(
          `Saved unpaid trip as Event ${res.event.event_code} (Booking ${res.booking.booking_ref} · Payment: Not Paid). No receipt issued — customize and send your Customer Proposal below.`
        );
      } else {
        const created = await createBooking(payload);
        clearTransientBookingContext();
        setUnpaidProposalContext(null);
        setPersistedBooking(created);
        setSuccessMsg(
          `Booking ${created.booking_ref} saved cleanly (${created.booking_status} · Payment: ${created.payment_status}). View or download your receipt below or anytime in My Bookings.`
        );
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save booking record in TiDB Cloud.');
    } finally {
      setSubmitting(false);
      submitInFlightRef.current = false;
    }
  };

  const originCode = getAirportByCity(sourceCity).code;
  const destCode = getAirportByCity(destinationCity).code;

  const merchantUpiId = gatewayConfig?.merchant_upi_id || null;
  const previewQrPayload = persistedBooking
    ? persistedBooking.qr_payload
    : merchantUpiId && paymentMethod === 'UPI / QR'
    ? `upi://pay?pa=${encodeURIComponent(merchantUpiId)}&am=${pricing.finalAmount.toFixed(2)}&cu=INR`
    : `SB|PREVIEW|${originCode}-${destCode}|T${ticketCount}|INR${pricing.finalAmount.toFixed(2)}`;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
            <Plane className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#142B4A]">Flight Booking</h1>
            <p className="text-xs text-[#64748B] mt-1">
              Configure trip &amp; organizer contact, pick preferred seats, set payment details, and generate your receipt.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/fare-estimator')}
          >
            AI Fare Estimator
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/my-bookings')}
          >
            My Bookings
          </Button>
        </div>
      </div>

      {/* Section Navigation */}
      <nav
        aria-label="Flight booking workflow sections"
        className="bg-gradient-to-b from-[#FFFFFF] to-[#FCFBF8] p-3 rounded-2xl border border-[#DFD8CA]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {BOOKING_SECTIONS.map((item) => {
            const IconComp = item.icon;
            const active = section === item.id;
            const completed =
              (item.id === 1 && section > 1) ||
              (item.id === 2 && section > 2) ||
              Boolean(persistedBooking);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 2 && !validateSectionOne()) return;
                  if (item.id === 3 && !validateSectionOne()) return;
                  setErrorMsg('');
                  setSection(item.id);
                }}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-[#FFFFFF] shadow-xs'
                    : completed
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] hover:bg-[#EFF6FF]/60'
                }`}
              >
                <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.id === 2 && (
                  <span className="ml-auto tabular-nums text-[11px] opacity-85">
                    {selectedSeats.length}/{ticketCount}
                  </span>
                )}
                {item.id === 3 && (
                  <span className="ml-auto tabular-nums text-[11px] opacity-85">
                    {predictionState.isValid ? formatINRPrecise(pricing.finalAmount) : 'Pending Prediction'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {errorMsg && (
        <Notification
          variant="error"
          title="Booking Check"
          message={errorMsg}
          onClose={() => setErrorMsg('')}
        />
      )}

      {successMsg && (
        <Notification
          variant="success"
          title="Booking Saved & Receipt Ready"
          message={successMsg}
          onClose={() => setSuccessMsg('')}
        />
      )}

      {/* SECTION 1: TRIP AND TICKETS (WITH COLLAPSIBLE FLIGHT INFO & ORGANIZER CONTACT) */}
      {section === 1 && (
        <Card
          title="Trip & Tickets"
          subtitle={
            isInheritedLocked
              ? 'Flight details and predicted fare are locked from your AI Fare Estimator session'
              : 'Select route & departure date to auto-predict genuine CatBoost airfare, then enter booking details'
          }
          action={
            isInheritedLocked ? (
              <Badge variant="success" size="sm" icon={Lock}>
                Locked Estimate
              </Badge>
            ) : (
              <Badge
                variant={
                  predictionState.isValid
                    ? 'success'
                    : predictionState.loading
                    ? 'warning'
                    : predictionState.error
                    ? 'error'
                    : 'neutral'
                }
                size="sm"
                dot
              >
                {predictionState.isValid
                  ? 'CatBoost Verified'
                  : predictionState.loading
                  ? 'Predicting...'
                  : predictionState.error
                  ? 'Prediction Required'
                  : 'Awaiting Route'}
              </Badge>
            )
          }
        >
          <div className="space-y-6">
            {/* Mode B Banner: Locked Estimator Context */}
            {isInheritedLocked && activePrediction && (
              <div className="rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 text-xs text-[#142B4A]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#142B4A]">
                      <Lock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      Inherited Prediction Locked from AI Fare Estimator
                    </span>
                    <Badge variant="navy" size="sm">
                      {activePrediction.prediction_id}
                    </Badge>
                  </div>
                  <p className="text-[#475569]">
                    <strong>
                      {sourceCity} → {destinationCity}
                    </strong>{' '}
                    · {formatDate(departureDate)} · {formatCatBoostLabel(airline)} ({flightNumber}) ·{' '}
                    {travelClass} · {formatCatBoostLabel(stops)} · {durationHours} hrs ·{' '}
                    <strong className="text-[#142B4A] tabular-nums">
                      {formatINRPrecise(activePrediction.predicted_price)}/pax
                    </strong>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReturnToEstimator}
                  disabled={Boolean(persistedBooking)}
                  className="shrink-0"
                >
                  Change Flight in Estimator
                </Button>
              </div>
            )}

            {/* Always-Visible Primary Flight Fields */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Source City"
                required
                placeholder="Select Source City"
                value={sourceCity}
                disabled={isInheritedLocked || Boolean(persistedBooking)}
                onChange={(e) => {
                  setErrorMsg('');
                  setSourceCity(e.target.value);
                }}
                options={CATBOOST_CITIES}
              />
              <Select
                label="Destination City"
                required
                placeholder="Select Destination City"
                value={destinationCity}
                disabled={isInheritedLocked || Boolean(persistedBooking)}
                onChange={(e) => {
                  setErrorMsg('');
                  setDestinationCity(e.target.value);
                }}
                options={CATBOOST_CITIES}
              />
              <Input
                label="Departure Date"
                type="date"
                required
                min={isInheritedLocked ? undefined : minDepartureDate}
                max={isInheritedLocked ? undefined : maxDepartureDate}
                value={departureDate}
                disabled={isInheritedLocked || Boolean(persistedBooking)}
                onChange={(e) => {
                  setErrorMsg('');
                  setDepartureDate(e.target.value);
                }}
                helperText={
                  isInheritedLocked
                    ? 'Locked from Estimator'
                    : 'CatBoost window: 1–49 days ahead'
                }
              />
            </div>

            {/* Dynamic Route City Landmark Preview */}
            <CityRoutePreview
              sourceCity={sourceCity}
              destinationCity={destinationCity}
              compact
            />

            {/* Collapsible Additional Flight Information (Collapsed by default) */}
            <div className="rounded-xl border border-[#DFD8CA] overflow-hidden">
              <button
                type="button"
                aria-expanded={additionalFlightOpen}
                onClick={() => setAdditionalFlightOpen((prev) => !prev)}
                className="w-full px-4 py-3 bg-[#FAF7EF] hover:bg-[#F3EFE4] flex items-center justify-between text-left cursor-pointer"
              >
                <div className="text-xs">
                  <span className="font-bold text-[#142B4A] inline-flex items-center gap-1.5">
                    {isInheritedLocked && <Lock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />}
                    Additional Flight Information
                  </span>
                  <span className="text-[#64748B] block mt-0.5">
                    {formatCatBoostLabel(airline)} ({flightNumber || 'AI-505'}) · {travelClass} ·{' '}
                    {formatCatBoostLabel(departureTime)} → {formatCatBoostLabel(arrivalTime)} ·{' '}
                    {durationHours} hrs · {formatCatBoostLabel(stops)}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] shrink-0">
                  <span>{additionalFlightOpen ? 'Hide' : 'Show'}</span>
                  {additionalFlightOpen ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              {additionalFlightOpen && (
                <div className="p-4 border-t border-[#DFD8CA] bg-[#FFFFFF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <Select
                    label="Airline"
                    value={airline}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setAirline(e.target.value)}
                    options={CATBOOST_AIRLINES}
                  />
                  <Input
                    label="Flight Number"
                    value={flightNumber}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setFlightNumber(e.target.value)}
                    placeholder="e.g. AI-505"
                  />
                  <Select
                    label="Travel Class"
                    value={travelClass}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setTravelClass(e.target.value)}
                    options={CATBOOST_CLASSES}
                  />
                  <Input
                    label="Flight Duration (Hrs)"
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="48"
                    value={durationHours}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setDurationHours(e.target.value)}
                  />
                  <Select
                    label="Departure Time"
                    value={departureTime}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <Select
                    label="Arrival Time"
                    value={arrivalTime}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <Select
                    label="Stops"
                    value={stops}
                    disabled={isInheritedLocked || Boolean(persistedBooking)}
                    onChange={(e) => setStops(e.target.value)}
                    options={CATBOOST_STOPS}
                  />
                </div>
              )}
            </div>

            {/* Live CatBoost Fare Prediction Status Card (Issues 1 & 2) */}
            {!isInheritedLocked && (
              <div
                className={`rounded-xl border p-4 space-y-2.5 ${
                  predictionState.isValid
                    ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                    : predictionState.error
                    ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                    : predictionState.loading
                    ? 'border-[#FDE68A] bg-[#FFFBEB]'
                    : 'border-[#DFD8CA] bg-[#FAF7EF]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    Live CatBoost Fare Prediction
                  </span>
                  {predictionState.loading && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      Calculating live fare...
                    </span>
                  )}
                  {predictionState.isValid && activePrediction?.prediction_id && (
                    <Badge variant="success" size="sm">
                      {activePrediction.prediction_id}
                    </Badge>
                  )}
                </div>

                {predictionState.status === 'incomplete' && (
                  <p className="text-xs text-[#5B6B82]">
                    Select Source City, Destination City, and Departure Date above to automatically fetch a genuine CatBoost airfare prediction for this booking.
                  </p>
                )}

                {predictionState.status === 'loading' && (
                  <p className="text-xs text-[#92400E]">
                    Requesting live airfare prediction from CatBoost for{' '}
                    <strong>
                      {sourceCity} → {destinationCity}
                    </strong>{' '}
                    ({formatDate(departureDate)})...
                  </p>
                )}

                {(predictionState.status === 'error' || predictionState.status === 'invalid_inputs') && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#991B1B]">
                    <span>{predictionState.error}</span>
                    {predictionState.status === 'error' && (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        icon={RefreshCw}
                        onClick={predictionState.retry}
                      >
                        Retry Prediction
                      </Button>
                    )}
                  </div>
                )}

                {predictionState.isValid && activePrediction && (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                    <div className="text-xs text-[#166534]">
                      Verified estimate per passenger for{' '}
                      <strong>
                        {activePrediction.source_city} → {activePrediction.destination_city}
                      </strong>{' '}
                      ({activePrediction.days_left}d ahead · {formatCatBoostLabel(activePrediction.airline)} ·{' '}
                      {activePrediction.class})
                    </div>
                    <div className="text-xl font-extrabold text-[#142B4A] tabular-nums">
                      {formatINRPrecise(activePrediction.predicted_price)}
                      <span className="text-[11px] font-medium text-[#64748B] ml-1">/ ticket</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Ticket & Passenger Quantity */}
            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#142B4A]">
                    Passengers &amp; Number of Tickets
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Choose exact ticket quantity for individual or multi-passenger group bookings.
                  </p>
                </div>
                <Badge variant={ticketCount > 1 ? 'info' : 'navy'} size="sm">
                  {ticketCount} {ticketCount === 1 ? 'Ticket' : 'Tickets'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4">
                  <Input
                    label="Number of Tickets"
                    type="number"
                    min="1"
                    max={String(MAX_BOOKING_TICKETS)}
                    value={ticketCountInput}
                    onChange={(e) => handleTicketCountChange(e.target.value)}
                  />
                </div>
                <div className="md:col-span-8 flex flex-wrap items-center gap-2 pt-3">
                  <span className="text-xs font-medium text-[#64748B] mr-1">Quick Presets:</span>
                  {TICKET_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleTicketCountChange(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                        ticketCount === preset
                          ? 'bg-[#2563EB] text-[#FFFFFF] border-[#2563EB]'
                          : 'bg-[#FFFFFF] text-[#142B4A] border-[#CBD5E1] hover:border-[#2563EB]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {seatPruneWarning && (
                <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {seatPruneWarning}
                  </span>
                  <Button type="button" size="sm" variant="outline" onClick={handleTrimExcessSeats}>
                    Trim Selected Seats to {ticketCount}
                  </Button>
                </div>
              )}
            </div>

            {/* Organizer & Primary Contact (Directly Inside First Section) */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#142B4A]">
                    Organizer &amp; Primary Contact
                  </h3>
                </div>
                <span className="text-xs text-[#64748B]">
                  Single contact manages all {ticketCount} ticket{ticketCount === 1 ? '' : 's'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="Primary Contact / Organizer Name *"
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                />
                <Input
                  label="Email Address (Optional)"
                  type="email"
                  value={organizerEmail}
                  onChange={(e) => setOrganizerEmail(e.target.value)}
                  placeholder="organizer@company.com"
                />
                <Input
                  label="Phone Number (Optional)"
                  value={organizerPhone}
                  onChange={(e) => setOrganizerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>

              <Textarea
                label="Booking Notes (Optional)"
                rows={2}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="Baggage notes, cost center reference, or special requirements..."
              />

              {/* Collapsible Optional Individual Passenger Details */}
              <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showDetailedPassengers}
                  onClick={() => setShowDetailedPassengers((prev) => !prev)}
                  className="w-full px-4 py-2.5 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-between text-xs text-left cursor-pointer"
                >
                  <span className="font-semibold text-[#142B4A]">
                    Additional Passenger Details (Optional · {passengerDetails.length} added)
                  </span>
                  {showDetailedPassengers ? (
                    <ChevronUp className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  )}
                </button>

                {showDetailedPassengers && (
                  <div className="p-4 border-t border-[#E2E8F0] bg-[#FFFFFF] space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#64748B]">
                        Optional passenger names for this booking (never auto-creates TiDB passenger records).
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={Plus}
                        onClick={handleAddPassengerRow}
                      >
                        Add Passenger
                      </Button>
                    </div>

                    {passengerDetails.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                      >
                        <div className="sm:col-span-4">
                          <Input
                            label={`Passenger #${idx + 1} Name`}
                            size="sm"
                            value={row.full_name}
                            onChange={(e) =>
                              handleUpdatePassengerRow(idx, 'full_name', e.target.value)
                            }
                            placeholder="Full Name"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <Input
                            label="Email"
                            size="sm"
                            type="email"
                            value={row.email}
                            onChange={(e) => handleUpdatePassengerRow(idx, 'email', e.target.value)}
                            placeholder="Optional email"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <Input
                            label="Phone"
                            size="sm"
                            value={row.phone}
                            onChange={(e) => handleUpdatePassengerRow(idx, 'phone', e.target.value)}
                            placeholder="Optional phone"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1.5">
                          <Input
                            label="Seat"
                            size="sm"
                            value={row.seat_preference}
                            onChange={(e) =>
                              handleUpdatePassengerRow(idx, 'seat_preference', e.target.value)
                            }
                            placeholder="e.g. 3A"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePassengerRow(idx)}
                            aria-label={`Remove passenger ${idx + 1}`}
                            className="p-2 text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                iconRight={ArrowRight}
                disabled={predictionState.loading}
                onClick={() => {
                  setErrorMsg('');
                  if (validateSectionOne()) setSection(2);
                }}
              >
                Continue to Seat Preferences ({ticketCount} Ticket{ticketCount === 1 ? '' : 's'})
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* SECTION 2: SEAT PREFERENCES */}
      {section === 2 && (
        <Card
          title="Seat Preferences"
          subtitle={`Choose up to ${ticketCount} preferred seat${ticketCount === 1 ? '' : 's'} for ${sourceCity} (${originCode}) → ${destinationCity} (${destCode})`}
        >
          <CabinSeatMap
            ticketCount={ticketCount}
            selectedSeats={selectedSeats}
            onToggleSeat={handleToggleSeat}
            onClearSeats={() => setSelectedSeats([])}
            airlineLabel={`${formatCatBoostLabel(airline)} (${flightNumber || 'TBD'})`}
            travelClass={travelClass}
            showNavigationFooter
            backLabel="Back to Trip & Tickets"
            onBack={() => setSection(1)}
            continueLabel={`Continue to Fare Summary (${selectedSeats.length} Seat${
              selectedSeats.length === 1 ? '' : 's'
            })`}
            onContinue={() => {
              setErrorMsg('');
              setSection(3);
            }}
          />
        </Card>
      )}

      {/* SECTION 3: FARE SUMMARY, PAYMENT DETAILS & RECEIPT */}
      {section === 3 && (
        <div className="space-y-6">
          <Card
            title="Fare Summary & Payment Details"
            subtitle="Review airfare totals, optional discounts or charges, set demonstration payment status, and generate receipt"
          >
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Customer-Facing Adjustments + Payment Details */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Essential Base Fare & Discount Controls */}
                  <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <Input
                        label="Predicted Fare Per Passenger (₹ INR)"
                        type="text"
                        value={activeUnitFare > 0 ? String(activeUnitFare) : 'Awaiting verified prediction'}
                        disabled
                        helperText={
                          activePrediction?.prediction_id
                            ? `Locked to CatBoost prediction ${activePrediction.prediction_id}.`
                            : 'Locked to verified CatBoost prediction.'
                        }
                      />
                      <Input
                        label="Additional Charges (₹ INR)"
                        type="number"
                        min="0"
                        step="0.01"
                        value={additionalChargesInput}
                        error={pricing.additionalError}
                        onChange={(e) => setAdditionalChargesInput(e.target.value)}
                        helperText="Optional extras (defaults to ₹0)."
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F1F5F9]">
                      <Select
                        label="Applicable Discount"
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value)}
                        options={[
                          { value: 'NONE', label: 'No Discount (₹0)' },
                          { value: 'PERCENTAGE', label: 'Percentage (%)' },
                          { value: 'FIXED_INR', label: 'Fixed Amount (₹)' },
                        ]}
                      />
                      <Select
                        label="Discount Scope"
                        value={discountScope}
                        disabled={discountType === 'NONE'}
                        onChange={(e) => setDiscountScope(e.target.value)}
                        options={[
                          { value: 'PER_PASSENGER', label: 'Per Ticket' },
                          { value: 'ENTIRE_GROUP', label: 'Entire Group' },
                        ]}
                      />
                      <Input
                        label={discountType === 'PERCENTAGE' ? 'Discount (%)' : 'Discount (₹ INR)'}
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={discountType === 'NONE'}
                        value={discountType === 'NONE' ? '0' : discountValueInput}
                        error={pricing.discountError}
                        onChange={(e) => setDiscountValueInput(e.target.value)}
                      />
                    </div>

                    {Number(additionalChargesInput) > 0 && (
                      <Input
                        label="Additional Charges Description (Optional)"
                        value={additionalChargesNote}
                        onChange={(e) => setAdditionalChargesNote(e.target.value)}
                        placeholder="e.g. Extra baggage allowance or handling fee"
                      />
                    )}
                  </div>

                  {/* Compact Payment Details (Demonstration Workflow) */}
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#142B4A]">
                        Payment Information (Demonstration Workflow)
                      </h3>
                      <Badge variant={getPaymentStatusBadgeVariant(demoPaymentStatus)} size="sm">
                        {demoPaymentStatus}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <Select
                        label="Payment Method"
                        value={paymentMethod}
                        disabled={Boolean(persistedBooking || unpaidProposalContext)}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        options={PAYMENT_METHOD_OPTIONS}
                      />
                      <Select
                        label="Payment Status (Manual)"
                        value={demoPaymentStatus}
                        disabled={Boolean(persistedBooking || unpaidProposalContext)}
                        onChange={(e) => setDemoPaymentStatus(e.target.value)}
                        options={DEMO_PAYMENT_STATUS_OPTIONS}
                      />
                    </div>

                    <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-3 text-xs text-[#475569] flex items-start gap-2">
                      <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        {merchantUpiId ? (
                          <p>
                            Configured UPI ID: <strong className="text-[#172033]">{merchantUpiId}</strong>
                          </p>
                        ) : (
                          <p>
                            No merchant UPI ID configured. Demonstration workflow active — no live
                            bank settlement occurs.
                          </p>
                        )}
                        <p className="text-[11px] text-[#64748B]">
                          Authorized staff can set status to Paid, Not Paid, or Failed manually.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Clean INR Summary + Reference QR + Save Action */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 space-y-3 text-xs">
                    <h4 className="text-sm font-extrabold text-[#142B4A]">Booking Cost Summary</h4>
                    <p className="text-[#64748B]">
                      {sourceCity} ({originCode}) → {destinationCity} ({destCode}) ·{' '}
                      {formatDate(departureDate)} · {organizerName}
                    </p>

                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Predicted Fare Per Passenger</span>
                        <strong className="tabular-nums text-[#172033]">
                          {formatINRPrecise(pricing.unitFare)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Number of Tickets</span>
                        <strong className="tabular-nums text-[#172033]">
                          {ticketCount} ({selectedSeats.length} seat pref{selectedSeats.length === 1 ? '' : 's'})
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Base Group Fare</span>
                        <strong className="tabular-nums text-[#172033]">
                          {formatINRPrecise(pricing.baseFareTotal)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Applicable Discount</span>
                        <strong className="tabular-nums text-[#16A34A]">
                          {pricing.discountAmount > 0
                            ? `- ${formatINRPrecise(pricing.discountAmount)}`
                            : formatINRPrecise(0)}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B]">Additional Charges</span>
                        <strong className="tabular-nums text-[#172033]">
                          {formatINRPrecise(pricing.additionalCharges)}
                        </strong>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#142B4A] text-[#FFFFFF] p-4 flex items-center justify-between">
                      <div>
                        <span className="block text-[11px] text-[#93C5FD]">
                          Final Booking Amount (INR)
                        </span>
                        <span className="text-[11px] text-[#E2E8F0]">
                          Method: {paymentMethod} · {demoPaymentStatus}
                        </span>
                      </div>
                      <span className="text-xl font-extrabold tabular-nums">
                        {formatINRPrecise(pricing.finalAmount)}
                      </span>
                    </div>

                    {/* Distinct Reference QR Preview */}
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 flex items-center gap-3">
                      <BookingQrCode
                        value={previewQrPayload}
                        bookingStatus={persistedBooking?.booking_status || 'Pending Payment'}
                        paymentStatus={persistedBooking?.payment_status || demoPaymentStatus}
                        qrMode={
                          merchantUpiId && paymentMethod === 'UPI / QR'
                            ? 'upi_payment'
                            : 'booking_ref'
                        }
                        size={86}
                      />
                      <div className="text-[11px] text-[#64748B] space-y-1">
                        <span className="font-bold text-[#142B4A] flex items-center gap-1">
                          <QrCode className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          {merchantUpiId && paymentMethod === 'UPI / QR'
                            ? 'Configured UPI Reference QR'
                            : 'Booking Reference QR'}
                        </span>
                        <p>
                          Identifies this booking reference only. Does not verify transfer or alter
                          selected payment status.
                        </p>
                      </div>
                    </div>

                    {!persistedBooking && !unpaidProposalContext ? (
                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        fullWidth
                        icon={FileCheck2}
                        loading={submitting}
                        disabled={!pricing.isValid || !predictionState.isValid || activeUnitFare <= 0}
                        onClick={handleSaveBookingAndGenerateReceipt}
                      >
                        {demoPaymentStatus === 'Not Paid'
                          ? 'Save Event & Open Proposal Generator'
                          : demoPaymentStatus === 'Failed'
                          ? 'Save Payment Failed Record'
                          : 'Save Booking & Generate Receipt'}
                      </Button>
                    ) : unpaidProposalContext ? (
                      <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Saved Event <strong>{unpaidProposalContext.event.event_code}</strong> (
                          {unpaidProposalContext.booking.booking_ref}) · Payment: Not Paid ·
                          Proposal Ready
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#166534]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          Saved as <strong>{persistedBooking.booking_ref}</strong> in TiDB &amp; My
                          Bookings
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                <Button
                  type="button"
                  variant="outline"
                  icon={ArrowLeft}
                  disabled={Boolean(persistedBooking || unpaidProposalContext)}
                  onClick={() => setSection(2)}
                >
                  Back to Seat Preferences
                </Button>
                {(persistedBooking || unpaidProposalContext) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {unpaidProposalContext && (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => navigate('/events')}
                      >
                        Open Events Module
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate('/my-bookings')}
                    >
                      Open My Bookings
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        clearTransientBookingContext();
                        idempotencyKeyRef.current = generateIdempotencyKey();
                        setPersistedBooking(null);
                        setUnpaidProposalContext(null);
                        setSelectedSeats([]);
                        setSuccessMsg('');
                        setSourceCity('');
                        setDestinationCity('');
                        setDepartureDate('');
                        setSection(1);
                        navigate('/booking', { replace: true, state: null });
                      }}
                    >
                      New Booking
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Unpaid Flow -> Launch Shared Customer Proposal Generator (No Receipt Issued) */}
          {unpaidProposalContext && (
            <Card
              title={`Customer Proposal Generator — ${unpaidProposalContext.event.event_code}`}
              subtitle="Prepare bespoke PDF proposal & prefilled Gmail email. Payment remains Not Paid until settled inside Events."
            >
              <CustomerProposalWorkspace
                event={unpaidProposalContext.event}
                linkedBooking={unpaidProposalContext.booking}
                onOpenEventsDirectory={() => navigate('/events')}
              />
            </Card>
          )}

          {/* Paid / Non-Proposal Flow -> Generated Receipt View immediately after saving */}
          {persistedBooking && !unpaidProposalContext && (
            <Card
              title={`Official Booking Receipt — ${persistedBooking.booking_ref}`}
              subtitle="Download PDF or print your saved booking summary"
            >
              <BookingReceipt booking={persistedBooking} />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
