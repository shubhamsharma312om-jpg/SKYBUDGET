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
  Lock,
  RefreshCw,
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
  calculateDaysLeft,
  formatCatBoostLabel,
} from '../../../shubham/fare-estimator/fareEstimatorDefaults';
import { formatINRPrecise } from '../predictionContext';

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
  predictionState,
  isInheritedLocked = false,
  flightInputs,
  onFlightInputChange,
  onChangeTripInEstimator,
  onOpenFullEstimator,
}) {
  const [prefsOpen, setPrefsOpen] = useState(false);

  const predictionContext = predictionState?.predictionContext || null;
  const previousContext = predictionState?.previousContext || null;
  const status = predictionState?.status || 'incomplete';
  const loading = Boolean(predictionState?.loading);
  const error = predictionState?.error || '';
  const isValid = Boolean(predictionState?.isValid);

  const daysLeftPreview = calculateDaysLeft(flightInputs?.bookingDate, flightInputs?.departureDate);

  const statusBadge = isInheritedLocked ? (
    <Badge variant="success" size="sm" icon={Lock}>
      Inherited &amp; Locked
    </Badge>
  ) : status === 'verified' ? (
    <Badge variant="success" size="sm" dot>
      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      CatBoost Verified
    </Badge>
  ) : loading ? (
    <Badge variant="warning" size="sm">
      <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
      Predicting Fare...
    </Badge>
  ) : error ? (
    <Badge variant="error" size="sm">
      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
      Prediction Required
    </Badge>
  ) : (
    <Badge variant="neutral" size="sm">
      Awaiting Route &amp; Date
    </Badge>
  );

  return (
    <Card
      title="Prediction Summary Card"
      subtitle={
        isInheritedLocked
          ? 'Locked CatBoost airfare prediction imported from AI Fare Estimator'
          : 'Live CatBoost airfare estimate synced with your Step 1 itinerary & flight preferences'
      }
    >
      <div className="space-y-4">
        {/* Status Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Prediction Status
          </span>
          {statusBadge}
        </div>

        {/* Loading State (also cleanly hides/replaces stale fare when inputs changed!) */}
        {loading && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2 text-xs text-[#92400E]">
            <div className="flex items-center gap-2 font-semibold">
              <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>Refreshing live CatBoost airfare prediction...</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Evaluating{' '}
              <strong>
                {flightInputs?.sourceCity || 'Origin'} → {flightInputs?.destinationCity || 'Destination'}
              </strong>{' '}
              ({formatReadableDate(flightInputs?.departureDate)} ·{' '}
              {formatCatBoostLabel(flightInputs?.airline)} · {flightInputs?.classType} ·{' '}
              {formatCatBoostLabel(flightInputs?.stops)} · {flightInputs?.duration} hrs). Progression stays paused until the updated prediction completes.
            </p>
            {previousContext && (
              <p className="text-[11px] text-[#78350F] border-t border-[#FDE68A] pt-1.5 tabular-nums">
                Previous estimate ({formatINRPrecise(previousContext.predicted_price)}) was invalidated due to edited flight inputs.
              </p>
            )}
          </div>
        )}

        {/* Valid Verified Prediction */}
        {!loading && isValid && predictionContext && (
          <>
            <div className="rounded-xl border border-[#DFD8CA] bg-gradient-to-br from-[#FAF7EF] to-[#F3F7FD] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#142B4A]">
                  Predicted Fare (Per Passenger)
                </span>
                {predictionContext.prediction_id && (
                  <span className="text-[11px] font-mono font-semibold text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded border border-[#2563EB]/20">
                    {predictionContext.prediction_id}
                  </span>
                )}
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-[#142B4A] tracking-tight tabular-nums">
                {formatINRPrecise(predictionContext.predicted_price)}
              </p>
              <div className="pt-2 border-t border-[#E5DFD2] flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>AI PREDICTED FARE — NOT A LIVE TICKET PRICE</span>
              </div>
            </div>

            {/* Key Route & Complete Flight Attributes */}
            <div className="divide-y divide-[#EAE3D5] rounded-xl border border-[#DFD8CA] bg-[#FFFFFF] text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Route
                </span>
                <span className="font-semibold text-[#142B4A] text-right">
                  {predictionContext.source_city} → {predictionContext.destination_city}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Departure Date
                </span>
                <span className="font-semibold text-[#142B4A] tabular-nums">
                  {formatReadableDate(predictionContext.departure_date)}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Airline &amp; Flight</span>
                <span className="font-semibold text-[#142B4A]">
                  {formatCatBoostLabel(predictionContext.airline)} ({predictionContext.flight || 'AI-505'})
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Travel Class</span>
                <span className="font-semibold text-[#142B4A]">
                  {predictionContext.class || 'Economy'}
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Stops &amp; Duration</span>
                <span className="font-semibold text-[#142B4A] tabular-nums text-right">
                  {formatCatBoostLabel(predictionContext.stops)} · {predictionContext.duration} hrs
                </span>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[#64748B]">Timing Window</span>
                <span className="font-medium text-[#142B4A] text-right">
                  {formatCatBoostLabel(predictionContext.departure_time)} →{' '}
                  {formatCatBoostLabel(predictionContext.arrival_time)}
                </span>
              </div>

              {predictionContext.days_left !== null &&
                predictionContext.days_left !== undefined && (
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[#64748B]">Booking Lead Window</span>
                    <span className="font-medium text-[#142B4A] tabular-nums">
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
          </>
        )}

        {/* Incomplete State (No 3 essential trip inputs yet in Direct Mode) */}
        {!loading && !isValid && !error && (
          <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3.5 space-y-2 text-xs">
            <p className="font-semibold text-[#142B4A]">
              Direct Planning Auto-Prediction
            </p>
            <p className="text-[#5B6B82] leading-relaxed">
              Select <strong className="text-[#142B4A]">Source City</strong>,{' '}
              <strong className="text-[#142B4A]">Destination City</strong>, and{' '}
              <strong className="text-[#142B4A]">Departure Date</strong> to automatically generate a genuine CatBoost airfare estimate using your configured flight defaults.
            </p>
            <div className="pt-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B45309]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AI PREDICTED FARE — NOT A LIVE TICKET PRICE</span>
            </div>
          </div>
        )}

        {/* Validation / API Error State (never substitutes fabricated fare) */}
        {!loading && error && (
          <Notification
            variant="error"
            title="Prediction unavailable / invalid inputs"
            message={error}
            action={
              predictionState?.status === 'error' && typeof predictionState?.retry === 'function' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  icon={RefreshCw}
                  onClick={predictionState.retry}
                >
                  Retry Prediction
                </Button>
              ) : null
            }
          />
        )}

        {/* Mode B: Change Trip button back to AI Fare Estimator */}
        {isInheritedLocked ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Calculator}
            onClick={onChangeTripInEstimator}
            className="w-full"
          >
            Change Trip in AI Fare Estimator
          </Button>
        ) : (
          /* Mode A: Direct Customizable CatBoost Flight Preferences (synced cleanly with Step 1) */
          <div className="space-y-3">
            <div className="rounded-xl border border-[#DFD8CA] bg-[#FFFFFF] overflow-hidden">
              <button
                type="button"
                aria-expanded={prefsOpen}
                onClick={() => setPrefsOpen((prev) => !prev)}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#142B4A] hover:bg-[#FAF7EF] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Customize Flight ({formatCatBoostLabel(flightInputs?.airline)} · {flightInputs?.classType})
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#64748B] shrink-0 transition-transform ${
                    prefsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {prefsOpen && (
                <div className="p-3 border-t border-[#EAE3D5] bg-[#FAF7EF]/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Select
                    label="Airline"
                    size="sm"
                    value={flightInputs?.airline || ''}
                    onChange={(e) => onFlightInputChange('airline', e.target.value)}
                    options={CATBOOST_AIRLINES}
                  />
                  <Input
                    label="Flight Number"
                    size="sm"
                    value={flightInputs?.flight || ''}
                    onChange={(e) => onFlightInputChange('flight', e.target.value)}
                  />
                  <Select
                    label="Class"
                    size="sm"
                    value={flightInputs?.classType || 'Economy'}
                    onChange={(e) => onFlightInputChange('classType', e.target.value)}
                    options={CATBOOST_CLASSES}
                  />
                  <Select
                    label="Stops"
                    size="sm"
                    value={flightInputs?.stops || 'one'}
                    onChange={(e) => onFlightInputChange('stops', e.target.value)}
                    options={CATBOOST_STOPS}
                  />
                  <Input
                    label="Duration (hrs)"
                    size="sm"
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="48"
                    value={flightInputs?.duration || ''}
                    onChange={(e) => onFlightInputChange('duration', e.target.value)}
                  />
                  <Select
                    label="Departure Time"
                    size="sm"
                    value={flightInputs?.departureTime || 'Morning'}
                    onChange={(e) => onFlightInputChange('departureTime', e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <Select
                    label="Arrival Time"
                    size="sm"
                    value={flightInputs?.arrivalTime || 'Afternoon'}
                    onChange={(e) => onFlightInputChange('arrivalTime', e.target.value)}
                    options={CATBOOST_TIMES}
                  />
                  <Input
                    label="Booking Date"
                    size="sm"
                    type="date"
                    value={flightInputs?.bookingDate || ''}
                    onChange={(e) => onFlightInputChange('bookingDate', e.target.value)}
                    helperText={
                      daysLeftPreview !== null && daysLeftPreview >= 1 && daysLeftPreview <= 49
                        ? `Lead window: ${daysLeftPreview}d`
                        : 'Must be 1–49d before departure'
                    }
                  />
                </div>
              )}
            </div>

            {typeof onOpenFullEstimator === 'function' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={Sparkles}
                onClick={onOpenFullEstimator}
                className="w-full"
              >
                Open Full AI Fare Estimator
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
