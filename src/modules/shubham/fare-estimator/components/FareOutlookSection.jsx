/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Compass,
  ShieldAlert,
  BookmarkPlus,
} from 'lucide-react';
import { Button } from '../../../../design-system';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import {
  formatINRCurrency,
  formatSignedINRDelta,
  formatSignedPctDelta,
} from '../fareIntelligenceEngine';

export default function FareOutlookSection({
  isOpen,
  onToggle,
  outlook,
  onSaveEvaluatedCarriersToHistory,
  savingToHistory = false,
}) {
  if (!outlook) return null;

  const {
    hasSufficientData,
    currentPredictedFare,
    historicalAverageFare,
    historicalLatestFare,
    deltaFromHistoricalAverage,
    pctFromHistoricalAverage,
    directionalMovement,
    directionCode,
    estimateText,
    confidenceLabel,
    confidenceTone,
    supportingObservationsCount,
    cohortDescription,
    methodologyExplanation,
  } = outlook;

  const DirectionIcon =
    directionCode === 'INCREASE'
      ? TrendingUp
      : directionCode === 'DECREASE'
      ? TrendingDown
      : Minus;

  const statusText = `${directionalMovement} · ${confidenceLabel} (${supportingObservationsCount} supporting obs)`;

  return (
    <CollapsibleIntelligenceSection
      id="section-ai-fare-outlook"
      sectionNumber="03"
      title="AI Fare Increase/Decrease Outlook"
      subtitle="Transparent directional trend evaluation based strictly on genuine saved CatBoost predictions"
      icon={Compass}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText={statusText}
      statusTone={confidenceTone}
    >
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <span className="text-xs text-[#64748B] block">Current Predicted Fare</span>
          <span className="text-base font-bold text-[#2563EB] mt-1 block tabular-nums">
            {formatINRCurrency(currentPredictedFare)}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block">
            Primary CatBoost inference
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <span className="text-xs text-[#64748B] block">Comparable Historical Mean</span>
          <span className="text-base font-bold text-[#172033] mt-1 block tabular-nums">
            {historicalAverageFare !== null
              ? formatINRCurrency(historicalAverageFare)
              : 'Insufficient Data'}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block truncate">
            {historicalLatestFare !== null
              ? `Latest prior: ${formatINRCurrency(historicalLatestFare)}`
              : 'Requires prior route observation'}
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <span className="text-xs text-[#64748B] block">Directional Movement</span>
          <span
            className={`text-sm font-bold mt-1 inline-flex items-center gap-1.5 ${
              directionCode === 'DECREASE'
                ? 'text-[#16A34A]'
                : directionCode === 'INCREASE'
                ? 'text-[#DC2626]'
                : 'text-[#172033]'
            }`}
          >
            <DirectionIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {directionalMovement}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block tabular-nums">
            {deltaFromHistoricalAverage !== null
              ? `${formatSignedINRDelta(deltaFromHistoricalAverage)} (${formatSignedPctDelta(
                  pctFromHistoricalAverage
                )}) vs. mean`
              : '—'}
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <span className="text-xs text-[#64748B] block">Directional Confidence Indicator</span>
          <span
            className={`text-base font-bold mt-1 block ${
              confidenceLabel === 'High confidence'
                ? 'text-[#16A34A]'
                : confidenceLabel === 'Moderate confidence'
                ? 'text-[#2563EB]'
                : confidenceLabel === 'Low confidence'
                ? 'text-[#D97706]'
                : 'text-[#64748B]'
            }`}
          >
            {confidenceLabel}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block tabular-nums">
            {supportingObservationsCount} supporting prior observation
            {supportingObservationsCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Detailed Outlook Explanation Card */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[#172033]">
              Directional Outlook Assessment
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Comparable Cohort: <strong className="text-[#172033]">{cohortDescription}</strong>
            </p>
          </div>
          {!hasSufficientData && typeof onSaveEvaluatedCarriersToHistory === 'function' && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={BookmarkPlus}
              loading={savingToHistory}
              onClick={onSaveEvaluatedCarriersToHistory}
            >
              Record Carrier Predictions to History
            </Button>
          )}
        </div>

        <p className="text-sm font-medium text-[#172033] leading-relaxed">{estimateText}</p>

        <div className="pt-2.5 border-t border-[#E2E8F0] flex items-start gap-2.5 text-xs text-[#64748B]">
          <ShieldAlert className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-[#172033]">
              Statistical Methodology &amp; Scope Notice
            </p>
            <p className="leading-relaxed">{methodologyExplanation}</p>
          </div>
        </div>
      </div>
    </CollapsibleIntelligenceSection>
  );
}
