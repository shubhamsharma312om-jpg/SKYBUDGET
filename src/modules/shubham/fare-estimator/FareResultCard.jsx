/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Sparkles,
  Download,
  Printer,
  Calendar,
  Plane,
  Clock,
  Layers,
  MapPin,
  Info,
  History,
  ArrowRight,
} from 'lucide-react';
import { Card, Button } from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import { SKYBUDGET_MEDIA } from '../../../shared/constants/mediaAssets';
import { formatCatBoostLabel } from './fareEstimatorDefaults';
import {
  downloadFarePredictionPdf,
  openPrintableFarePredictionPdf,
} from './farePredictionReportPdf';

function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function FareResultCard({
  predictionResult,
  submittedSnapshot,
  predictionMeta,
  modelInfo,
  activeModelName,
  onBookFlight,
  onPlanTrip,
  previousPredictionRef = null,
  stagedSelectionNotice = null,
  onRunStagedPrediction = null,
  loading = false,
}) {
  return (
    <Card
      title="Primary Prediction Result"
      subtitle="CatBoost Regressor airfare estimation (INR)"
    >
      {predictionResult && submittedSnapshot ? (
        <div className="space-y-4 mt-1">
          {/* Staged Alternative Selection Notice (when user selects an alternative date/route/carrier) */}
          {stagedSelectionNotice && (
            <div className="rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF] p-3.5 space-y-2 text-xs text-[#142B4A]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#2563EB]">
                  Alternative Selection Loaded in Estimator
                </span>
                <span className="text-[11px] text-[#64748B]">
                  Original prediction preserved below
                </span>
              </div>
              <p className="text-[#172033] leading-relaxed">{stagedSelectionNotice}</p>
              {typeof onRunStagedPrediction === 'function' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={loading}
                  icon={Sparkles}
                  onClick={onRunStagedPrediction}
                >
                  Predict Fare for Selected Alternative
                </Button>
              )}
            </div>
          )}

          {/* Primary Fare Banner */}
          <div className="relative overflow-hidden p-5 bg-gradient-to-br from-[#0D1E36] via-[#142B4A] to-[#1D3B63] text-[#FFFFFF] rounded-2xl border border-[#FCD34D]/25 shadow-[0_12px_28px_-8px_rgba(14,31,54,0.45)] text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#FDE68A] bg-white/10 px-2.5 py-0.5 rounded-full border border-[#FCD34D]/25">
              <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AI Predicted Fare · Not a Live Ticket Price</span>
            </div>

            <div className="pt-1">
              <span className="block text-xs font-medium text-[#BAE6FD]">
                Primary CatBoost Airfare ({predictionResult.currency || 'INR'})
              </span>
              <div className="text-4xl font-extrabold text-[#FFFFFF] mt-1 tabular-nums tracking-tight">
                {formatINRPrecise(predictionResult.predicted_price)}
              </div>
            </div>

            <div className="pt-1 text-xs text-[#E2E8F0]">
              <span>
                {predictionResult.model || activeModelName}
                {predictionResult.model_version ? ` v${predictionResult.model_version}` : ''}
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>Verified Inference</span>
            </div>
          </div>

          {/* Previous Prediction Comparison Strip (if user previously ran a prediction and switched) */}
          {previousPredictionRef && (
            <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#64748B]">
                <History className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Previous Prediction:</span>
                <strong className="text-[#142B4A]">
                  {previousPredictionRef.sourceCity} → {previousPredictionRef.destinationCity}
                </strong>
                <span>·</span>
                <span>{formatDate(previousPredictionRef.departureDate)}</span>
                <span>·</span>
                <span>{formatCatBoostLabel(previousPredictionRef.airline)}</span>
              </div>
              <div className="flex items-center gap-1.5 font-bold text-[#142B4A] tabular-nums">
                <span>{formatINRPrecise(previousPredictionRef.predictedPrice)}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                <span className="text-[#2563EB]">
                  {formatINRPrecise(predictionResult.predicted_price)}
                </span>
              </div>
            </div>
          )}

          {/* Detailed Prediction Breakdown */}
          <div className="space-y-2 text-xs text-[#142B4A] bg-[#FAF7EF] p-4 rounded-xl border border-[#DFD8CA]">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Selected Route
              </span>
              <span className="font-semibold text-[#172033]">
                {submittedSnapshot.source_city} → {submittedSnapshot.destination_city}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Departure Date
              </span>
              <span className="font-semibold text-[#172033] tabular-nums">
                {predictionMeta?.departureDate
                  ? `${formatDate(predictionMeta.departureDate)} (${submittedSnapshot.days_left}d ahead)`
                  : `${submittedSnapshot.days_left} days ahead`}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Selected Airline
              </span>
              <span className="font-semibold text-[#172033]">
                {formatCatBoostLabel(submittedSnapshot.airline)} ({submittedSnapshot.flight})
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Travel Class &amp; Schedule</span>
              <span className="font-semibold text-[#172033]">
                {submittedSnapshot.class} · {formatCatBoostLabel(submittedSnapshot.departure_time)} →{' '}
                {formatCatBoostLabel(submittedSnapshot.arrival_time)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Duration &amp; Stops
              </span>
              <span className="font-semibold text-[#172033] tabular-nums">
                {submittedSnapshot.duration} hrs · {formatCatBoostLabel(submittedSnapshot.stops)}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1.5">
              <span className="text-[#64748B]">Prediction Timestamp</span>
              <span className="font-medium text-[#64748B] tabular-nums">
                {predictionMeta?.predictedAt || 'Just now'}
              </span>
            </div>
          </div>

          {typeof predictionResult.predicted_price === 'number' &&
            Number.isFinite(predictionResult.predicted_price) &&
            (typeof onBookFlight === 'function' || typeof onPlanTrip === 'function') && (
              <div className="pt-1 space-y-2 no-print">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {typeof onBookFlight === 'function' && (
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      fullWidth
                      onClick={onBookFlight}
                    >
                      ✈️ Book This Flight Now
                    </Button>
                  )}
                  {typeof onPlanTrip === 'function' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      fullWidth
                      onClick={onPlanTrip}
                    >
                      📅 Plan This Trip Now
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-center text-[#64748B]">
                  Transfers this exact route, flight context, and predicted fare without re-running inference.
                </p>
              </div>
            )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 no-print">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Download}
              disabled={loading}
              onClick={() =>
                downloadFarePredictionPdf({
                  predictionResult,
                  submittedSnapshot,
                  predictionMeta,
                  modelInfo,
                })
              }
            >
              Download Prediction PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Printer}
              disabled={loading}
              onClick={() =>
                openPrintableFarePredictionPdf({
                  predictionResult,
                  submittedSnapshot,
                  predictionMeta,
                  modelInfo,
                })
              }
            >
              Print Prediction Report
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-5 flex flex-col items-center justify-center text-center px-2 space-y-4 text-[#5B6B82]">
          <div className="w-full rounded-xl overflow-hidden border border-[#DFD8CA] shadow-xs bg-[#FAF7EF]">
            <img
              src={SKYBUDGET_MEDIA.aviation.indiaFlightNetwork.src}
              alt={SKYBUDGET_MEDIA.aviation.indiaFlightNetwork.alt}
              loading="lazy"
              className="w-full h-44 object-cover"
            />
          </div>
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] flex items-center justify-center mb-2.5">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#142B4A]">Ready for AI Fare Intelligence</p>
            <p className="text-xs text-[#5B6B82] mt-1 max-w-sm leading-relaxed">
              Select Source City, Destination City, and Departure Date, then click{' '}
              <strong className="text-[#142B4A]">Predict Fare</strong> to unlock primary prediction, carrier comparison, historical outlook, alternative dates, route intelligence, and model explainability.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
