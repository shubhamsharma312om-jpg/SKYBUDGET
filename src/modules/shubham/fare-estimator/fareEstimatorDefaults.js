/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const CATBOOST_AIRLINES = [
  { value: 'Air_India', label: 'Air India' },
  { value: 'Vistara', label: 'Vistara' },
  { value: 'Indigo', label: 'IndiGo' },
  { value: 'SpiceJet', label: 'SpiceJet' },
  { value: 'AirAsia', label: 'AirAsia' },
  { value: 'GO_FIRST', label: 'GO FIRST' },
];

export const CATBOOST_CITIES = [
  { value: 'Delhi', label: 'Delhi (DEL)' },
  { value: 'Mumbai', label: 'Mumbai (BOM)' },
  { value: 'Bangalore', label: 'Bangalore (BLR)' },
  { value: 'Kolkata', label: 'Kolkata (CCU)' },
  { value: 'Hyderabad', label: 'Hyderabad (HYD)' },
  { value: 'Chennai', label: 'Chennai (MAA)' },
];

export const CATBOOST_TIMES = [
  { value: 'Early_Morning', label: 'Early Morning' },
  { value: 'Morning', label: 'Morning' },
  { value: 'Afternoon', label: 'Afternoon' },
  { value: 'Evening', label: 'Evening' },
  { value: 'Night', label: 'Night' },
  { value: 'Late_Night', label: 'Late Night' },
];

export const CATBOOST_STOPS = [
  { value: 'zero', label: 'Non-stop' },
  { value: 'one', label: 'One Stop' },
  { value: 'two_or_more', label: 'Two or More Stops' },
];

export const CATBOOST_CLASSES = [
  { value: 'Economy', label: 'Economy' },
  { value: 'Business', label: 'Business' },
];

export const DEFAULT_HIDDEN_FLIGHT = 'AI-505';
export const MIN_DAYS_LEFT = 1;
export const MAX_DAYS_LEFT = 49;
export const DEFAULT_LEAD_DAYS = 15;

export const DEFAULT_ADVANCED_PREFERENCES = {
  airline: 'Air_India',
  departureTime: 'Morning',
  arrivalTime: 'Afternoon',
  duration: '3.75',
  stops: 'one',
  classType: 'Economy',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoUtcMs(isoDate) {
  if (!isoDate || !ISO_DATE_RE.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const verify = new Date(utc);
  if (
    verify.getUTCFullYear() !== y ||
    verify.getUTCMonth() !== m - 1 ||
    verify.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

export function addDaysToIso(isoDate, daysToAdd) {
  const utc = parseIsoUtcMs(isoDate);
  if (utc === null) return '';
  const next = new Date(utc + daysToAdd * 86400000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateDaysLeft(bookingDateIso, departureDateIso) {
  const bookMs = parseIsoUtcMs(bookingDateIso);
  const depMs = parseIsoUtcMs(departureDateIso);
  if (bookMs === null || depMs === null) return null;
  return Math.round((depMs - bookMs) / 86400000);
}

export function formatCatBoostLabel(value) {
  if (value === 'zero') return 'Non-stop';
  if (value === 'one') return 'One Stop';
  if (value === 'two_or_more') return 'Two or More Stops';
  if (value === 'Indigo') return 'IndiGo';
  if (value === 'Air_India') return 'Air India';
  if (value === 'GO_FIRST') return 'GO FIRST';
  return typeof value === 'string' ? value.replace(/_/g, ' ') : String(value ?? '');
}

export function validateEstimatorInputs({
  sourceCity,
  destinationCity,
  bookingDate,
  departureDate,
  duration,
}) {
  if (!sourceCity || !destinationCity) {
    return 'Please select both a Source City and a Destination City.';
  }
  if (sourceCity === destinationCity) {
    return 'Source City and Destination City must be different.';
  }
  if (parseIsoUtcMs(bookingDate) === null) {
    return 'Please select a valid Booking Date in Advanced Travel Preferences.';
  }
  if (parseIsoUtcMs(departureDate) === null) {
    return 'Please select a valid Departure Date.';
  }

  const daysLeft = calculateDaysLeft(bookingDate, departureDate);
  if (daysLeft === null) {
    return 'Unable to calculate booking window from the selected dates.';
  }
  if (daysLeft < 0) {
    return 'Departure Date cannot be earlier than the Booking Date.';
  }
  if (daysLeft < MIN_DAYS_LEFT) {
    return `Departure Date must be at least ${MIN_DAYS_LEFT} day after the Booking Date (CatBoost supports 1–${MAX_DAYS_LEFT} days ahead).`;
  }
  if (daysLeft > MAX_DAYS_LEFT) {
    return `Selected departure is ${daysLeft} days after booking; the CatBoost model supports up to ${MAX_DAYS_LEFT} days ahead. Choose a closer Departure Date or adjust Booking Date in Advanced Travel Preferences.`;
  }

  const parsedDuration = Number(duration);
  if (!Number.isFinite(parsedDuration) || parsedDuration <= 0 || parsedDuration > 48) {
    return 'Flight duration must be greater than 0 and at most 48 hours.';
  }

  return null;
}

export function buildCatBoostPredictionPayload({
  airline,
  sourceCity,
  destinationCity,
  departureTime,
  arrivalTime,
  stops,
  classType,
  duration,
  bookingDate,
  departureDate,
}) {
  return {
    airline,
    flight: DEFAULT_HIDDEN_FLIGHT,
    source_city: sourceCity,
    departure_time: departureTime,
    stops,
    arrival_time: arrivalTime,
    destination_city: destinationCity,
    class: classType,
    duration: Number(duration),
    days_left: calculateDaysLeft(bookingDate, departureDate),
  };
}
