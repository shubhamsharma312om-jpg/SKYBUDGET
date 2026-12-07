/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildPredictionInputKey } from '../../shubham/fare-estimator/fareEstimatorDefaults';

export const PLANNER_STEPS = [
  {
    id: 1,
    key: 'event-details',
    shortTitle: 'Event Details',
    label: 'Event Details',
    phaseReady: true,
    description: 'Configure core event metadata, travel type, route, dates, and optional flight context.',
  },
  {
    id: 2,
    key: 'passengers',
    shortTitle: 'Passengers',
    label: 'Passengers',
    phaseReady: true,
    description: 'Manage passengers, ticket quantity, and optional seat preferences.',
  },
  {
    id: 3,
    key: 'fare-summary',
    shortTitle: 'Fare Summary',
    label: 'Fare Summary',
    phaseReady: true,
    description: 'Review estimated airfare, apply discounts, and calculate total event fare.',
  },
  {
    id: 4,
    key: 'budget-overview',
    shortTitle: 'Budget Overview',
    label: 'Budget Overview',
    phaseReady: true,
    description: 'Configure total event budget, category allocations, and remaining balance.',
  },
  {
    id: 5,
    key: 'payment-receipt',
    shortTitle: 'Payment & Receipt',
    label: 'Payment & Receipt',
    phaseReady: true,
    description: 'Set payment status, confirm event booking, and generate downloadable receipt.',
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
    input_key: buildPredictionInputKey({
      sourceCity: submittedSnapshot.source_city || '',
      destinationCity: submittedSnapshot.destination_city || '',
      departureDate: predictionMeta?.departureDate || '',
      bookingDate: predictionMeta?.bookingDate || '',
      airline: submittedSnapshot.airline || '',
      flight: predictionResult.flight || submittedSnapshot.flight || '',
      departureTime: submittedSnapshot.departure_time || '',
      arrivalTime: submittedSnapshot.arrival_time || '',
      stops: submittedSnapshot.stops || '',
      classType: submittedSnapshot.class || predictionResult.class || '',
      duration: submittedSnapshot.duration,
    }),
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
    input_key: rawContext.input_key
      ? String(rawContext.input_key)
      : buildPredictionInputKey({
          sourceCity: rawContext.source_city,
          destinationCity: rawContext.destination_city,
          departureDate: rawContext.departure_date,
          bookingDate: rawContext.booking_date,
          airline: rawContext.airline,
          flight: rawContext.flight,
          departureTime: rawContext.departure_time,
          arrivalTime: rawContext.arrival_time,
          stops: rawContext.stops,
          classType: rawContext.class,
          duration: rawContext.duration,
        }),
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
