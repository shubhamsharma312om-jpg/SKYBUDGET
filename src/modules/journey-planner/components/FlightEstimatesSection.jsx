/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Plane,
  RefreshCw,
} from 'lucide-react';
import { formatCatBoostLabel } from '../../shubham/fare-estimator/fareEstimatorDefaults';
import { formatINR, formatDate } from '../../../shared/utilities/formatters';
import { FLIGHT_PLANNING_WINDOWS } from '../services/journeyValidation';

export default function FlightEstimatesSection({
  validationResult,
  flightPredictionState,
  onRetryEstimates,
}) {
  const {
    estimating = false,
    health = null,
    estimatesByLegId = {},
    totalEstimatedAirfare = null,
    estimatedCount = 0,
    unavailableCount = 0,
    allEstimated = false,
    dirty = false,
  } = flightPredictionState || {};

  const legs = validationResult?.legs || [];
  const travellers = validationResult?.travellers || 1;

  return (
    <section
      aria-label="CatBoost Multi-City Airfare Estimation"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              Step 3 · CatBoost Flight Fare Estimation
            </span>
            {health ? (
              health.connected ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[11px] font-bold text-[#047857]">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  CatBoost Model Connected ({health.model_name || 'CatBoost Regressor'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[11px] font-bold text-[#BE123C]">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  CatBoost Service Unavailable
                </span>
              )
            ) : null}
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            Flight Connections &amp; Estimated Airfares ({legs.length} Leg{legs.length === 1 ? '' : 's'} · {travellers} Traveller{travellers === 1 ? '' : 's'})
          </h3>
          <p className="text-xs text-[#64748B]">
            Predictions come live from SKYBUDGET&apos;s deployed CatBoost API. Estimates only — not live airline GDS quotations or confirmed flight times.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {totalEstimatedAirfare !== null && (
            <div className="rounded-xl bg-[#FFFFFF] border border-[#BFDBFE] px-4 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                {allEstimated ? 'Combined Estimated Airfare' : `Partial Estimate (${estimatedCount}/${legs.length} legs)`}
              </p>
              <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
                {formatINR(totalEstimatedAirfare)}
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={!validationResult?.isValid || estimating || legs.length === 0}
            onClick={onRetryEstimates}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] hover:bg-[#1E3A5F] disabled:bg-[#94A3B8] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {estimating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Predicting...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                {Object.keys(estimatesByLegId).length > 0 ? 'Refresh Fares' : 'Predict Fares'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Notices */}
      {dirty && Object.keys(estimatesByLegId).length > 0 && !estimating && (
        <div className="px-5 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-semibold">
            <Info className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            Cities, dates, flight preferences, or traveller count changed — click &ldquo;Refresh Fares&rdquo; to update CatBoost estimates.
          </span>
        </div>
      )}

      {unavailableCount > 0 && (
        <div className="px-5 py-3 bg-[#FFF1F2] border-b border-[#FECDD3] text-xs text-[#BE123C] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">
              CatBoost Prediction Unavailable for {unavailableCount} Flight Leg{unavailableCount > 1 ? 's' : ''}
            </p>
            <p>
              SKYBUDGET never fabricates fallback airfares when the ML prediction backend is unreachable or offline. Verify FastAPI / CatBoost connectivity and retry.
            </p>
          </div>
        </div>
      )}

      {/* Per-Leg Cards */}
      <div className="p-5">
        {legs.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Add at least one destination city in Step 1 to configure consecutive flight connections.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {legs.map((leg) => {
              const est = estimatesByLegId[leg.legId] || null;
              const depWindow = FLIGHT_PLANNING_WINDOWS[leg.departureTime];
              return (
                <div
                  key={leg.legId}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    est?.status === 'UNAVAILABLE'
                      ? 'border-[#FECDD3] bg-[#FFF1F2]/40'
                      : est?.status === 'ESTIMATED'
                        ? 'border-[#BFDBFE] bg-[#F8FAFC]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#142B4A] text-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      <Plane className="w-3 h-3" aria-hidden="true" />
                      {leg.isReturnLeg ? `Return Leg (Flight ${leg.legIndex})` : `Flight ${leg.legIndex}`}
                    </span>
                    <span className="text-xs font-bold text-[#475569]">
                      {leg.departureDate ? formatDate(leg.departureDate) : 'No date'}
                      {typeof leg.daysLeft === 'number' && leg.daysLeft >= 0
                        ? ` (${leg.daysLeft}d lead)`
                        : ''}
                    </span>
                  </div>

                  <p className="text-sm font-extrabold text-[#142B4A] flex flex-wrap items-center gap-1.5">
                    <span>
                      {leg.sourceCity} ({leg.originHub?.code})
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>
                      {leg.destinationCity} ({leg.destHub?.code})
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] font-semibold">
                    <span>{formatCatBoostLabel(leg.airline)}</span>
                    <span>&bull;</span>
                    <span>{leg.classType}</span>
                    <span>&bull;</span>
                    <span>{formatCatBoostLabel(leg.stops)}</span>
                    <span>&bull;</span>
                    <span>~{leg.duration} hr</span>
                  </div>

                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#0F766E]" aria-hidden="true" />
                    Assumed planning slot: {depWindow?.label || leg.departureTime}
                  </p>

                  {/* Prediction Output */}
                  <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    {estimating && !est ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        Querying CatBoost API...
                      </span>
                    ) : est?.status === 'ESTIMATED' ? (
                      <>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                            CatBoost Estimated Fare ({travellers} pax)
                          </p>
                          <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
                            {formatINR(est.totalFare)}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="inline-block rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                            AI Estimate Only
                          </span>
                          <p className="text-[11px] text-[#475569] font-semibold mt-0.5 tabular-nums">
                            {formatINR(est.perTravellerFare)} / traveller
                          </p>
                        </div>
                      </>
                    ) : est?.status === 'UNAVAILABLE' ? (
                      <p className="text-xs font-semibold text-[#BE123C]">
                        Unavailable: {est.error}
                      </p>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        Click &ldquo;Estimate All Flight Fares&rdquo; above to compute CatBoost prediction.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
