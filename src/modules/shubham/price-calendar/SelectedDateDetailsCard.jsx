/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Calendar,
  MapPin,
  Plane,
  Clock,
  Layers,
  Bookmark,
  BookmarkCheck,
  Sparkles,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { Card, Button, Badge, Notification } from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../fare-estimator/fareEstimatorDefaults';
import { isDateEligibleForCatBoost } from './fareCalendarUtils';

function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const TIER_BADGE_MAP = {
  low: { variant: 'success', text: 'Relatively Low' },
  moderate: { variant: 'warning', text: 'Moderate' },
  high: { variant: 'error', text: 'Relatively High' },
  neutral: { variant: 'neutral', text: 'Estimated' },
};

export default function SelectedDateDetailsCard({
  hasValidRoute,
  sourceCity,
  destinationCity,
  airline,
  classType,
  duration,
  stops,
  bookingDate,
  selectedDate,
  selectedEntry,
  tierInfo,
  isLoading,
  cellError,
  isAlreadySaved,
  onPredictSelectedDate,
  onSavePrediction,
}) {
  if (!hasValidRoute) {
    return (
      <Card title="Selected Date Details" subtitle="Choose a route to inspect fare details">
        <p className="text-xs text-[#64748B] py-6 text-center">
          Select different Source and Destination cities to view date details.
        </p>
      </Card>
    );
  }

  if (!selectedDate) {
    return (
      <Card title="Selected Date Details" subtitle="Click any date on the calendar">
        <p className="text-xs text-[#64748B] py-6 text-center">
          Select a calendar date to inspect its CatBoost fare estimate and parameters.
        </p>
      </Card>
    );
  }

  const eligibility = isDateEligibleForCatBoost(bookingDate, selectedDate);
  const badgeCfg = TIER_BADGE_MAP[tierInfo?.tier || 'neutral'] || TIER_BADGE_MAP.neutral;

  return (
    <Card
      title="Selected Date Details"
      subtitle={formatDate(selectedDate)}
      action={
        selectedEntry ? (
          <Badge variant={badgeCfg.variant} size="sm" dot>
            {badgeCfg.text}
          </Badge>
        ) : null
      }
    >
      <div className="space-y-4">
        {selectedEntry ? (
          <>
            <div className="p-4 rounded-xl bg-[#142B4A] text-[#FFFFFF] text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFFFF]/12 text-[#EFF6FF]">
                <Info className="w-3 h-3" aria-hidden="true" />
                AI Predicted Fare – Not a Live Ticket Price
              </span>
              <p className="text-3xl font-extrabold tabular-nums pt-1">
                {formatINRPrecise(selectedEntry.predictedPrice)}
              </p>
              <p className="text-[11px] text-[#93C5FD]">
                {selectedEntry.model || 'CatBoost Regressor'}
                {selectedEntry.model_version ? ` v${selectedEntry.model_version}` : ''}
              </p>
            </div>

            <div className="space-y-2 text-xs bg-[#F6F8FC] p-3.5 rounded-xl border border-[#E2E8F0]">
              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B] inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Departure Date
                </span>
                <span className="font-semibold text-[#172033]">
                  {formatDate(selectedEntry.departureDate)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Route
                </span>
                <span className="font-semibold text-[#172033]">
                  {selectedEntry.source_city} → {selectedEntry.destination_city}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B] inline-flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Airline
                </span>
                <span className="font-semibold text-[#172033]">
                  {formatCatBoostLabel(selectedEntry.airline)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Travel Class</span>
                <span className="font-semibold text-[#172033]">{selectedEntry.class}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Duration
                </span>
                <span className="font-semibold text-[#172033]">{selectedEntry.duration} hrs</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B] inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Stops
                </span>
                <span className="font-semibold text-[#172033]">
                  {formatCatBoostLabel(selectedEntry.stops)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[#64748B]">Days Remaining</span>
                <span className="font-semibold text-[#172033]">{selectedEntry.days_left} days</span>
              </div>
            </div>

            <Button
              type="button"
              variant={isAlreadySaved ? 'outline' : 'primary'}
              size="md"
              fullWidth
              icon={isAlreadySaved ? BookmarkCheck : Bookmark}
              disabled={isAlreadySaved}
              onClick={() => onSavePrediction(selectedEntry)}
            >
              {isAlreadySaved ? 'Saved to Estimates' : 'Save Prediction'}
            </Button>
          </>
        ) : (
          <div className="space-y-4">
            {cellError && (
              <Notification
                variant="error"
                title="Prediction failed"
                message={cellError}
              />
            )}

            {!eligibility.eligible && (
              <div className="rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 text-xs text-[#172033]">
                <AlertTriangle
                  className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Date outside CatBoost prediction window</p>
                  <p className="text-[#64748B] mt-0.5">{eligibility.reason}</p>
                </div>
              </div>
            )}

            <div className="space-y-2 text-xs bg-[#F6F8FC] p-3.5 rounded-xl border border-[#E2E8F0]">
              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Departure Date</span>
                <span className="font-semibold text-[#172033]">{formatDate(selectedDate)}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Route</span>
                <span className="font-semibold text-[#172033]">
                  {sourceCity} → {destinationCity}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Airline / Class</span>
                <span className="font-semibold text-[#172033]">
                  {formatCatBoostLabel(airline)} · {classType}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Duration / Stops</span>
                <span className="font-semibold text-[#172033]">
                  {duration} hrs · {formatCatBoostLabel(stops)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#64748B]">Days Remaining</span>
                <span className="font-semibold text-[#172033]">
                  {eligibility.daysLeft !== null ? `${eligibility.daysLeft} days` : '—'}
                </span>
              </div>
            </div>

            {eligibility.eligible && (
              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                icon={Sparkles}
                loading={isLoading}
                onClick={() => onPredictSelectedDate(selectedDate)}
              >
                {isLoading ? 'Predicting Fare...' : 'Predict Fare for Date'}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
