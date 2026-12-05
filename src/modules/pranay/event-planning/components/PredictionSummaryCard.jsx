/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Plane,
  Calendar,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  SlidersHorizontal,
  ChevronDown,
  Calculator,
  Info,
} from 'lucide-react';
import {
  Card,
  Badge,
  Button,
  Input,
  Select,
  Notification,
} from '../../../../design-system';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  CATBOOST_TIMES,
  DEFAULT_ADVANCED_PREFERENCES,
  buildCatBoostPredictionPayload,
  calculateDaysLeft,
  formatCatBoostLabel,
  getLocalTodayIso,
  validateEstimatorInputs,
} from '../../../shubham/fare-estimator/fareEstimatorDefaults';
import { predictAirfare } from '../../../../services/predictionService';
import { getCachedSettings } from '../../../../services/settingsService';
import {
  buildPlannerPredictionContext,
  formatINRPrecise,
} from '../predictionContext';

function formatReadableDate(iso) {
  if (!iso) return 'Not set';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function PredictionSummaryCard({
  predictionContext,
  formSourceCity,
  formDestinationCity,
  formDepartureDate,
  onPredictionAttached,
  onOpenFullEstimator,
}) {
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [airline, setAirline] = useState(
    () =>
      predictionContext?.airline ||
      getCachedSettings().travelPreferences.defaultAirline ||
      DEFAULT_ADVANCED_PREFERENCES.airline
  );
  const [classType, setClassType] = useState(
    () =>
      predictionContext?.class ||
      getCachedSettings().travelPreferences.defaultTravelClass ||
      DEFAULT_ADVANCED_PREFERENCES.classType
  );
  const [stops, setStops] = useState(
    () =>
      predictionContext?.stops ||
      getCachedSettings().travelPreferences.defaultStops ||
      DEFAULT_ADVANCED_PREFERENCES.stops
  );
  const [departureTime, setDepartureTime] = useState(
    () =>
      predictionContext?.departure_time ||
      getCachedSettings().travelPreferences.defaultDepartureTime ||
      DEFAULT_ADVANCED_PREFERENCES.departureTime
  );
  const [arrivalTime, setArrivalTime] = useState(
    () =>
      predictionContext?.arrival_time ||
      getCachedSettings().travelPreferences.defaultArrivalTime ||
      DEFAULT_ADVANCED_PREFERENCES.arrivalTime
  );
  const [duration, setDuration] = useState(
    () =>
      (predictionContext?.duration ? String(predictionContext.duration) : '') ||
      getCachedSettings().travelPreferences.defaultDuration ||
      DEFAULT_ADVANCED_PREFERENCES.duration
  );
  const [bookingDate, setBookingDate] = useState(
    () => predictionContext?.booking_date || getLocalTodayIso()
  );

  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState('');

  const routeOrDateChanged = Boolean(
    predictionContext &&
      (formSourceCity !== predictionContext.source_city ||
        formDestinationCity !== predictionContext.destination_city ||
        (formDepartureDate &&
          predictionContext.departure_date &&
          formDepartureDate !== predictionContext.departure_date))
  );

  const handleRunCatBoostPrediction = async () => {
    setPredictError('');
    const validationErr = validateEstimatorInputs({
      sourceCity: formSourceCity,
      destinationCity: formDestinationCity,
      bookingDate,
      departureDate: formDepartureDate,
      duration,
    });
    if (validationErr) {
      setPredictError(validationErr);
      return;
    }

    const payload = buildCatBoostPredictionPayload({
      airline,
      sourceCity: formSourceCity,
      destinationCity: formDestinationCity,
      departureTime,
      arrivalTime,
      stops,
      classType,
      duration,
      bookingDate,
      departureDate: formDepartureDate,
    });

    setPredicting(true);
    try {
      const result = await predictAirfare(payload);
      const now = new Date();
      const nextContext = buildPlannerPredictionContext({
        predictionResult: result,
        submittedSnapshot: payload,
        predictionMeta: {
          departureDate: formDepartureDate,
          bookingDate,
          predictedAtIso: now.toISOString(),
          predictedAt: now.toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
        },
      });
      if (nextContext) {
        onPredictionAttached?.(nextContext);
      }
    } catch (err) {
      setPredictError(
        err?.message || 'Failed to generate CatBoost airfare prediction for this event.'
      );
    } finally {
      setPredicting(false);
    }
  };

  const daysLeftPreview = calculateDaysLeft(bookingDate, formDepartureDate);

  return (
    <Card
      title="Prediction Summary Card"
      subtitle={
        predictionContext
          ? 'Imported CatBoost airfare context attached to this plan'
          : 'Optional CatBoost airfare estimate for this route'
      }
    >
      <div className="space-y-4">
        {/* Status Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Prediction Status
          </span>
          {predictionContext ? (
            <Badge variant="success" size="sm" dot>
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              CatBoost Verified
            </Badge>
          ) : (
            <Badge variant="neutral" size="sm">
              No Prediction Attached
            </Badge>
          )}
        </div>

        {predictionContext ? (
          <>
            {/* Predicted Fare Highlight */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#142B4A]">
                  Predicted Fare (Per Passenger)
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">
                  {predictionContext.currency || 'INR'}
                </span>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#142B4A] tracking-tight tabular-nums">
                {formatINRPrecise(predictionContext.predicted_price)}
              </p>
              <div className="pt-2 border-t border-[#E2E8F0] flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>AI PREDICTED FARE — NOT A LIVE TICKET PRICE</span>
              </div>
            </div>

            {/* Key Route & Flight Attributes */}
            <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Route
                </span>
                <span className="font-semibold text-[#172033] text-right">
                  {predictionContext.source_city} → {predictionContext.destination_city}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Departure Date
                </span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {formatReadableDate(predictionContext.departure_date)}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Airline</span>
                <span className="font-semibold text-[#172033]">
                  {predictionContext.airline
                    ? formatCatBoostLabel(predictionContext.airline)
                    : 'Not specified'}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Travel Class</span>
                <span className="font-semibold text-[#172033]">
                  {predictionContext.class || 'Not specified'}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Stops &amp; Duration</span>
                <span className="font-semibold text-[#172033] tabular-nums text-right">
                  {predictionContext.stops ? formatCatBoostLabel(predictionContext.stops) : '—'}
                  {predictionContext.duration ? ` · ${predictionContext.duration} hrs` : ''}
                </span>
              </div>

              {(predictionContext.departure_time || predictionContext.arrival_time) && (
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">Timing Window</span>
                  <span className="font-medium text-[#172033] text-right">
                    {formatCatBoostLabel(predictionContext.departure_time || '—')} →{' '}
                    {formatCatBoostLabel(predictionContext.arrival_time || '—')}
                  </span>
                </div>
              )}

              {predictionContext.days_left !== null &&
                predictionContext.days_left !== undefined && (
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[#64748B]">Booking Lead Window</span>
                    <span className="font-medium text-[#172033] tabular-nums">
                      {predictionContext.days_left}{' '}
                      {predictionContext.days_left === 1 ? 'day' : 'days'} ahead
                    </span>
                  </div>
                )}

              {(predictionContext.predicted_at_display || predictionContext.predicted_at) && (
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[#64748B]">Predicted At</span>
                  <span className="text-[11px] font-medium text-[#64748B] text-right tabular-nums">
                    {predictionContext.predicted_at_display ||
                      formatReadableDate(predictionContext.predicted_at)}
                  </span>
                </div>
              )}
            </div>

            {/* Route/Date Divergence Notice */}
            {routeOrDateChanged && (
              <div className="rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] p-3 space-y-2 text-xs text-[#92400E]">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                  <p>
                    Event route or departure date was edited in Step 1. Your original{' '}
                    <strong className="tabular-nums">
                      {formatINRPrecise(predictionContext.predicted_price)}
                    </strong>{' '}
                    prediction remains preserved until you choose to re-predict.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  icon={Sparkles}
                  loading={predicting}
                  onClick={handleRunCatBoostPrediction}
                  className="w-full"
                >
                  Re-Predict for Updated Route
                </Button>
              </div>
            )}
          </>
        ) : (
          /* Manual Entry Mode — No Prediction Imported */
          <div className="space-y-3.5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 space-y-2">
              <p className="text-xs font-semibold text-[#172033]">
                Direct Planning Mode (Optional Prediction)
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                You opened Event Planner without a pre-computed fare estimate. You can save the
                event directly, or run the CatBoost model for{' '}
                <strong className="text-[#172033]">
                  {formSourceCity || 'Origin'} → {formDestinationCity || 'Destination'}
                </strong>{' '}
                ({formDepartureDate ? formatReadableDate(formDepartureDate) : 'select date'}).
              </p>
              <div className="pt-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>AI PREDICTED FARE — NOT A LIVE TICKET PRICE</span>
              </div>
            </div>

            {/* Optional CatBoost Flight Parameters */}
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
              <button
                type="button"
                aria-expanded={prefsOpen}
                onClick={() => setPrefsOpen((prev) => !prev)}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#172033] hover:bg-[#F6F8FC] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Flight Preferences ({formatCatBoostLabel(airline)} · {classType})
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#64748B] transition-transform ${
                    prefsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {prefsOpen && (
                <div className="p-3 border-t border-[#E2E8F0] bg-[#F6F8FC]/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Select
                    label="Airline"
                    size="sm"
                    value={airline}
                    onChange={(e) => setAirline(e.target.value)}
                    options={CATBOOST_AIRLINES}
                  />
                  <Select
                    label="Class"
                    size="sm"
                    value={classType}
                    onChange={(e) => setClassType(e.target.value)}
                    options={CATBOOST_CLASSES}
                  />
                  <Select
                    label="Stops"
                    size="sm"
                    value={stops}
                    onChange={(e) => setStops(e.target.value)}
                    options={CATBOOST_STOPS}
                  />
                  <Input
                    label="Duration (hrs)"
                    size="sm"
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="48"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                  <Select
                    label="Departure Time"
                    size="sm"
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <Select
                    label="Arrival Time"
                    size="sm"
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Booking Date"
                      size="sm"
                      type="date"
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      helperText={
                        daysLeftPreview !== null && daysLeftPreview >= 1 && daysLeftPreview <= 49
                          ? `Lead window: ${daysLeftPreview} days ahead`
                          : 'CatBoost requires departure 1–49 days after booking date'
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                variant="primary"
                size="md"
                icon={Sparkles}
                loading={predicting}
                onClick={handleRunCatBoostPrediction}
                className="w-full"
              >
                {predicting ? 'Predicting Airfare...' : 'Predict Airfare'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={Calculator}
                onClick={onOpenFullEstimator}
                className="w-full"
              >
                Open Full AI Fare Estimator
              </Button>
            </div>
          </div>
        )}

        {predictError && (
          <Notification
            variant="error"
            title="Prediction validation"
            message={predictError}
            onDismiss={() => setPredictError('')}
          />
        )}
      </div>
    </Card>
  );
}
