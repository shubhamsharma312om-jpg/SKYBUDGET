/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildPredictionInputKey } from '../fare-estimator/fareEstimatorDefaults';

export const MAX_BOOKING_TICKETS = 500;
export const CABIN_SEAT_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const PAYMENT_METHOD_OPTIONS = [
  { value: 'UPI / QR', label: 'UPI / QR' },
  { value: 'Corporate Card', label: 'Corporate Card' },
  { value: 'Net Banking', label: 'Net Banking' },
  { value: 'Bank Transfer (NEFT/IMPS)', label: 'Bank Transfer (NEFT/IMPS)' },
  { value: 'Offline / Settlement Pending', label: 'Offline / Settlement Pending' },
];
export const DEMO_PAYMENT_STATUS_OPTIONS = [
  { value: 'Not Paid', label: 'Not Paid (Pending)' },
  { value: 'Paid', label: 'Paid (Demonstration Recorded)' },
  { value: 'Failed', label: 'Failed' },
];

const CITY_AIRPORTS = {
  Delhi: { code: 'DEL', airport: 'Indira Gandhi International' },
  Mumbai: { code: 'BOM', airport: 'Chhatrapati Shivaji Maharaj Intl' },
  Bangalore: { code: 'BLR', airport: 'Kempegowda International' },
  Bengaluru: { code: 'BLR', airport: 'Kempegowda International' },
  Kolkata: { code: 'CCU', airport: 'Netaji Subhas Chandra Bose Intl' },
  Hyderabad: { code: 'HYD', airport: 'Rajiv Gandhi International' },
  Chennai: { code: 'MAA', airport: 'Chennai International' },
  Ahmedabad: { code: 'AMD', airport: 'Sardar Vallabhbhai Patel Intl' },
  Pune: { code: 'PNQ', airport: 'Pune International Airport' },
  Goa: { code: 'GOI', airport: 'Manohar / Dabolim Intl' },
  Jaipur: { code: 'JAI', airport: 'Jaipur International Airport' },
};

export function getAirportByCity(city) {
  if (!city) return { code: 'IND', airport: 'Domestic Terminal' };
  const key = Object.keys(CITY_AIRPORTS).find(
    (c) => c.toLowerCase() === String(city).trim().toLowerCase()
  );
  if (key) return CITY_AIRPORTS[key];
  const fallback = String(city)
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase();
  return { code: fallback || 'IND', airport: `${city} Airport` };
}

export function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function roundINR(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Generates expandable 3-3 cabin seat preference rows (16 rows = 96 seats minimum,
 * expanding cleanly if ticketCount requires more rows so large groups of 20-30+ or more
 * are always selectable). No fake airline seat occupancy is fabricated.
 */
export function buildSeatPreferenceGrid(ticketCount = 1) {
  const count = Math.max(1, Math.min(MAX_BOOKING_TICKETS, Number(ticketCount) || 1));
  const rowCount = Math.max(16, Math.ceil(count / CABIN_SEAT_COLUMNS.length) + 2);
  const rows = [];

  for (let row = 1; row <= rowCount; row++) {
    const isExitRow = row === 8 || (rowCount > 18 && row === 18);
    const cabinSection = row <= 4 ? 'front' : 'standard';
    const seats = CABIN_SEAT_COLUMNS.map((col) => ({
      seatId: `${row}${col}`,
      row,
      col,
      isExitRow,
      cabinSection,
      positionLabel:
        col === 'A' || col === 'F' ? 'Window' : col === 'C' || col === 'D' ? 'Aisle' : 'Middle',
    }));
    rows.push({ row, isExitRow, cabinSection, seats });
  }
  return rows;
}

/**
 * Transient handoff between Fare Estimator -> Flight Booking Flow (in-memory, never fake persisted bookings).
 */
let transientBookingContext = null;

export function buildBookingContextFromPrediction({
  predictionResult,
  submittedSnapshot,
  predictionMeta,
}) {
  if (
    !predictionResult ||
    !submittedSnapshot ||
    typeof predictionResult.predicted_price !== 'number' ||
    !Number.isFinite(predictionResult.predicted_price)
  ) {
    return null;
  }

  const predictedPrice = roundINR(predictionResult.predicted_price);
  const resolvedFlight = predictionResult.flight || submittedSnapshot.flight || '';
  const resolvedDuration =
    typeof submittedSnapshot.duration === 'number'
      ? submittedSnapshot.duration
      : Number(submittedSnapshot.duration) || null;

  return Object.freeze({
    prediction_id: predictionResult.prediction_id || predictionResult.id || null,
    input_key: buildPredictionInputKey({
      sourceCity: submittedSnapshot.source_city || '',
      destinationCity: submittedSnapshot.destination_city || '',
      departureDate: predictionMeta?.departureDate || '',
      bookingDate: predictionMeta?.bookingDate || '',
      airline: submittedSnapshot.airline || '',
      flight: resolvedFlight,
      departureTime: submittedSnapshot.departure_time || '',
      arrivalTime: submittedSnapshot.arrival_time || '',
      stops: submittedSnapshot.stops || '',
      classType: submittedSnapshot.class || predictionResult.class || 'Economy',
      duration: resolvedDuration,
    }),
    source_city: submittedSnapshot.source_city || '',
    destination_city: submittedSnapshot.destination_city || '',
    departure_date: predictionMeta?.departureDate || '',
    booking_date: predictionMeta?.bookingDate || '',
    days_left:
      typeof submittedSnapshot.days_left === 'number'
        ? submittedSnapshot.days_left
        : Number(submittedSnapshot.days_left) || null,
    airline: submittedSnapshot.airline || '',
    flight: resolvedFlight,
    departure_time: submittedSnapshot.departure_time || '',
    arrival_time: submittedSnapshot.arrival_time || '',
    class: submittedSnapshot.class || predictionResult.class || 'Economy',
    stops: submittedSnapshot.stops || '',
    duration: resolvedDuration,
    predicted_price: predictedPrice,
    currency: predictionResult.currency || 'INR',
    model: predictionResult.model || 'CatBoost Regressor',
    model_version: predictionResult.model_version || '',
    predicted_at: predictionResult.predicted_at || predictionMeta?.predictedAtIso || new Date().toISOString(),
    predicted_at_display: predictionMeta?.predictedAt || '',
    source_module: 'ai_fare_estimator',
  });
}

export function setTransientBookingContext(ctx) {
  transientBookingContext = ctx || null;
}

export function getTransientBookingContext() {
  return transientBookingContext;
}

export function clearTransientBookingContext() {
  transientBookingContext = null;
}

/**
 * Validates and computes booking pricing breakdown matching backend pricing rules.
 */
export function computeBookingPricing({
  unitFare = 0,
  ticketCount = 1,
  discountType = 'NONE',
  discountScope = 'PER_PASSENGER',
  discountInputValue = 0,
  additionalCharges = 0,
}) {
  const safeCount = Math.max(1, Math.min(MAX_BOOKING_TICKETS, Math.floor(Number(ticketCount) || 1)));
  const safeUnit = Math.max(0, roundINR(unitFare));
  const baseTotal = roundINR(safeUnit * safeCount);

  const rawDiscount = Number(discountInputValue);
  let discountAmount = 0;
  let discountError = '';

  if (discountType !== 'NONE') {
    if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
      discountError = 'Discount must be a non-negative number.';
    } else if (discountType === 'PERCENTAGE') {
      if (rawDiscount > 100) {
        discountError = 'Percentage discount cannot exceed 100%.';
      } else {
        const pct = rawDiscount / 100;
        if (discountScope === 'PER_PASSENGER') {
          discountAmount = roundINR(roundINR(safeUnit * pct) * safeCount);
        } else {
          discountAmount = roundINR(baseTotal * pct);
        }
      }
    } else if (discountType === 'FIXED_INR') {
      if (discountScope === 'PER_PASSENGER' && rawDiscount > safeUnit) {
        discountError = 'Per-ticket discount cannot exceed unit fare.';
      } else if (discountScope === 'ENTIRE_GROUP' && rawDiscount > baseTotal) {
        discountError = 'Group discount cannot exceed total base fare.';
      } else {
        discountAmount =
          discountScope === 'PER_PASSENGER'
            ? roundINR(rawDiscount * safeCount)
            : roundINR(rawDiscount);
      }
    }
  }

  discountAmount = Math.min(baseTotal, roundINR(discountAmount));

  const parsedAdd = Number(additionalCharges);
  const safeAdditional =
    Number.isFinite(parsedAdd) && parsedAdd >= 0 ? roundINR(parsedAdd) : 0;
  const additionalError =
    String(additionalCharges ?? '').trim() !== '' && (!Number.isFinite(parsedAdd) || parsedAdd < 0)
      ? 'Additional charges must be zero or positive.'
      : '';

  const finalAmount = Math.max(0, roundINR(baseTotal - discountAmount + safeAdditional));

  return {
    ticketCount: safeCount,
    unitFare: safeUnit,
    baseFareTotal: baseTotal,
    discountAmount,
    additionalCharges: safeAdditional,
    finalAmount,
    perTicketEffective: roundINR(finalAmount / safeCount),
    isValid: !discountError && !additionalError && safeUnit > 0,
    discountError,
    additionalError,
  };
}

export function getBookingStatusBadgeVariant(status) {
  switch (status) {
    case 'Confirmed':
      return 'success';
    case 'Pending Payment':
      return 'warning';
    case 'Payment Failed':
      return 'error';
    case 'Cancelled':
      return 'neutral';
    default:
      return 'info';
  }
}

export function getPaymentStatusBadgeVariant(status) {
  switch (status) {
    case 'Verified Paid':
    case 'Paid':
      return 'success';
    case 'Failed':
      return 'error';
    case 'Provider Unconfigured':
    case 'Pending Verification':
    case 'Not Paid':
    case 'Unpaid':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function getDemoPaymentStampInfo(booking) {
  const payStatus = String(booking?.payment_status || 'Not Paid');
  const isVerifiedLive = booking?.is_payment_verified === true && payStatus === 'Verified Paid';

  if (isVerifiedLive) {
    return {
      stampText: 'VERIFIED PAID',
      tone: 'success',
      description: 'Verified by payment provider.',
    };
  }
  if (payStatus === 'Paid') {
    return {
      stampText: 'PAYMENT RECORDED – DEMONSTRATION',
      tone: 'success',
      description: 'Manually recorded demonstration status (no live bank transfer executed).',
    };
  }
  if (payStatus === 'Failed') {
    return {
      stampText: 'PAYMENT FAILED',
      tone: 'error',
      description: 'Payment attempt marked Failed.',
    };
  }
  return {
    stampText: 'PAYMENT PENDING',
    tone: 'warning',
    description: 'Payment has not been completed.',
  };
}
