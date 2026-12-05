/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  TrendingDown,
  TrendingUp,
  BarChart3,
  Lightbulb,
  ArrowLeftRight,
} from 'lucide-react';
import { Card, Select, Badge, EmptyState } from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';

function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function FareComparisonPanel({
  predictionsList,
  comparison,
  insights,
  selectedDate,
  compareDate,
  onChangeCompareDate,
  onSelectInsightDate,
}) {
  const otherPredictedDates = predictionsList.filter(
    (item) => item.departureDate !== selectedDate
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Fare Comparison */}
      <Card
        title="Fare Comparison"
        subtitle={
          comparison.count > 0
            ? `Calculated from ${comparison.count} successful CatBoost prediction${
                comparison.count === 1 ? '' : 's'
              }`
            : 'Requires at least 1 successful date prediction'
        }
      >
        {comparison.count === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No predictions to compare yet"
            description="Click any eligible date on the calendar or run Predict Month to compare lowest, highest, and average CatBoost estimates."
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#16A34A]/25 bg-[#F0FDF4] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#16A34A] inline-flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                  Lowest Predicted
                </p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINRPrecise(comparison.lowest?.predictedPrice)}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {comparison.lowest ? formatDate(comparison.lowest.departureDate) : '—'}
                </p>
              </div>

              <div className="rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Highest Predicted
                </p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINRPrecise(comparison.highest?.predictedPrice)}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {comparison.highest ? formatDate(comparison.highest.departureDate) : '—'}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Average Predicted
                </p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINRPrecise(comparison.average)}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Across {comparison.count} date{comparison.count === 1 ? '' : 's'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Selected Date Fare
                </p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {comparison.selectedFare !== null
                    ? formatINRPrecise(comparison.selectedFare)
                    : 'Not predicted'}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {selectedDate ? formatDate(selectedDate) : 'Select a date'}
                </p>
              </div>
            </div>

            {/* Difference Between Selected Dates */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#172033] inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Difference Between Selected Dates
                </span>
                {otherPredictedDates.length > 0 && (
                  <div className="w-full sm:w-52">
                    <Select
                      size="sm"
                      aria-label="Compare selected date against"
                      value={compareDate}
                      onChange={(e) => onChangeCompareDate(e.target.value)}
                      placeholder="Compare with date..."
                      options={otherPredictedDates.map((item) => ({
                        value: item.departureDate,
                        label: `${formatDate(item.departureDate)} (${formatINRPrecise(
                          item.predictedPrice
                        )})`,
                      }))}
                    />
                  </div>
                )}
              </div>

              {comparison.dateDifference ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FFFFFF] rounded-lg border border-[#E2E8F0] px-3 py-2.5">
                  <span className="text-[#64748B]">
                    {formatDate(comparison.dateDifference.primaryDate)} vs{' '}
                    {formatDate(comparison.dateDifference.compareDate)}
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      comparison.dateDifference.delta < 0
                        ? 'text-[#16A34A]'
                        : comparison.dateDifference.delta > 0
                        ? 'text-[#DC2626]'
                        : 'text-[#172033]'
                    }`}
                  >
                    {comparison.dateDifference.delta > 0 ? '+' : ''}
                    {formatINRPrecise(comparison.dateDifference.delta)} (
                    {comparison.dateDifference.pct > 0 ? '+' : ''}
                    {comparison.dateDifference.pct}%)
                  </span>
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  {comparison.count < 2
                    ? 'Predict at least 2 dates to compare the fare difference between departure dates.'
                    : 'Select a predicted primary date and a comparison date to view exact fare difference.'}
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Booking Window Insights */}
      <Card
        title="Booking Window Insights"
        subtitle="Relative fare observations from current CatBoost estimates"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[#172033] text-sm">{insights.headline}</p>
              <p className="text-[#64748B] leading-relaxed">{insights.detail}</p>
            </div>
          </div>

          {insights.status === 'ready' && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-xs">
                <span className="text-[#64748B]">Observed Estimate Spread (Min to Max)</span>
                <span className="font-bold text-[#172033] tabular-nums">
                  {formatINRPrecise(insights.spread)}
                </span>
              </div>

              {insights.lowerDates.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#172033]">
                    Relatively Lower-Estimate Departure Dates
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {insights.lowerDates.map((item) => (
                      <button
                        key={item.departureDate}
                        type="button"
                        onClick={() => onSelectInsightDate(item.departureDate)}
                        className="rounded-lg border border-[#16A34A]/25 bg-[#F0FDF4] hover:border-[#16A34A] px-3 py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#172033]">
                            {formatDate(item.departureDate)}
                          </p>
                          <p className="text-[11px] text-[#64748B]">{item.days_left} days ahead</p>
                        </div>
                        <Badge variant="success" size="sm">
                          {formatINRPrecise(item.predictedPrice)}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
