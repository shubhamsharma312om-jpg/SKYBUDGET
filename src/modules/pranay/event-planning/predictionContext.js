/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const PLANNER_STEPS = [
  {
    id: 1,
    key: 'event-details',
    shortTitle: 'Event Details',
    label: 'STEP 1 — EVENT DETAILS',
    phaseReady: true,
    description: 'Configure core event metadata, travel type, route, dates, and flight prediction context.',
  },
  {
    id: 2,
    key: 'passengers',
    shortTitle: 'Passengers',
    label: 'STEP 2 — PASSENGERS',
    phaseReady: false,
    description: 'Assign individual or group travellers to this itinerary (scheduled for upcoming phase).',
  },
  {
    id: 3,
    key: 'fare-summary',
    shortTitle: 'Fare Summary',
    label: 'STEP 3 — FARE SUMMARY',
    phaseReady: false,
    description: 'Review per-passenger and group fare projections (scheduled for upcoming phase).',
  },
  {
    id: 4,
    key: 'budget-overview',
    shortTitle: 'Budget Overview',
    label: 'STEP 4 — BUDGET OVERVIEW',
    phaseReady: false,
    description: 'Align INR travel budget allocations and thresholds (scheduled for upcoming phase).',
  },
  {
    id: 5,
    key: 'review-save',
    shortTitle: 'Review & Save',
    label: 'STEP 5 — REVIEW AND SAVE',
    phaseReady: false,
    description: 'Final multi-step review and consolidated commit (scheduled for upcoming phase).',
  },
];

let transientInMemoryContext = null;

export function setTransientPlannerPredictionContext(context) {
  transientInMemoryContext = context || null;
}

export function getTransientPlannerPredictionContext() {
  return transientInMemoryContext;
}

export function clearTransientPlannerPredictionContext() {
  transientInMemoryContext = null;
}

export function buildPlannerPredictionContext({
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

  return Object.freeze({
    source_city: submittedSnapshot.source_city || '',
    destination_city: submittedSnapshot.destination_city || '',
    departure_date: predictionMeta?.departureDate || '',
    booking_date: predictionMeta?.bookingDate || '',
    days_left:
      typeof submittedSnapshot.days_left === 'number'
        ? submittedSnapshot.days_left
        : Number(submittedSnapshot.days_left) || null,
    airline: submittedSnapshot.airline || '',
    flight: predictionResult.flight || submittedSnapshot.flight || '',
    departure_time: submittedSnapshot.departure_time || '',
    arrival_time: submittedSnapshot.arrival_time || '',
    class: submittedSnapshot.class || predictionResult.class || '',
    stops: submittedSnapshot.stops || '',
    duration:
      typeof submittedSnapshot.duration === 'number'
        ? submittedSnapshot.duration
        : Number(submittedSnapshot.duration) || null,
    predicted_price: predictionResult.predicted_price,
    currency: predictionResult.currency || 'INR',
    predicted_at: predictionMeta?.predictedAtIso || new Date().toISOString(),
    predicted_at_display: predictionMeta?.predictedAt || '',
    prediction_id: predictionResult.prediction_id || predictionResult.id || null,
    model: predictionResult.model || 'CatBoost Regressor',
    model_version:
      predictionResult.model_version !== undefined && predictionResult.model_version !== null
        ? String(predictionResult.model_version)
        : null,
    route:
      predictionResult.route ||
      `${submittedSnapshot.source_city} to ${submittedSnapshot.destination_city}`,
    source_module: 'ai_fare_estimator',
  });
}

export function normalizeIncomingPredictionContext(rawContext) {
  if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) {
    return null;
  }
  const price = Number(rawContext.predicted_price);
  if (!rawContext.source_city || !rawContext.destination_city || !Number.isFinite(price)) {
    return null;
  }

  return Object.freeze({
    source_city: String(rawContext.source_city),
    destination_city: String(rawContext.destination_city),
    departure_date: rawContext.departure_date ? String(rawContext.departure_date).slice(0, 10) : '',
    booking_date: rawContext.booking_date ? String(rawContext.booking_date).slice(0, 10) : '',
    days_left:
      rawContext.days_left !== undefined && rawContext.days_left !== null
        ? Number(rawContext.days_left)
        : null,
    airline: rawContext.airline ? String(rawContext.airline) : '',
    flight: rawContext.flight ? String(rawContext.flight) : '',
    departure_time: rawContext.departure_time ? String(rawContext.departure_time) : '',
    arrival_time: rawContext.arrival_time ? String(rawContext.arrival_time) : '',
    class: rawContext.class ? String(rawContext.class) : '',
    stops: rawContext.stops ? String(rawContext.stops) : '',
    duration:
      rawContext.duration !== undefined && rawContext.duration !== null
        ? Number(rawContext.duration)
        : null,
    predicted_price: price,
    currency: rawContext.currency ? String(rawContext.currency) : 'INR',
    predicted_at: rawContext.predicted_at ? String(rawContext.predicted_at) : '',
    predicted_at_display: rawContext.predicted_at_display
      ? String(rawContext.predicted_at_display)
      : '',
    prediction_id: rawContext.prediction_id ? String(rawContext.prediction_id) : null,
    model: rawContext.model ? String(rawContext.model) : 'CatBoost Regressor',
    model_version: rawContext.model_version ? String(rawContext.model_version) : null,
    route: rawContext.route
      ? String(rawContext.route)
      : `${rawContext.source_city} to ${rawContext.destination_city}`,
    source_module: rawContext.source_module ? String(rawContext.source_module) : 'ai_fare_estimator',
  });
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
