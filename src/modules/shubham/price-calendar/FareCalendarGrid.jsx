/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Card, Button, EmptyState } from '../../../design-system';
import { formatINR } from '../../../shared/utilities/formatters';
import {
  CALENDAR_WEEKDAYS,
  buildPredictionCacheKey,
  isDateEligibleForCatBoost,
} from './fareCalendarUtils';

const TIER_CELL_CLASSES = {
  low: 'bg-[#F0FDF4] border-[#16A34A]/35 hover:border-[#16A34A]',
  moderate: 'bg-[#FFFBEB] border-[#D97706]/35 hover:border-[#D97706]',
  high: 'bg-[#FEF2F2] border-[#DC2626]/35 hover:border-[#DC2626]',
  neutral: 'bg-[#EFF6FF] border-[#2563EB]/30 hover:border-[#2563EB]',
};

const TIER_DOT_CLASSES = {
  low: 'bg-[#16A34A]',
  moderate: 'bg-[#D97706]',
  high: 'bg-[#DC2626]',
  neutral: 'bg-[#64748B]',
};

const TIER_TEXT_CLASSES = {
  low: 'text-[#16A34A]',
  moderate: 'text-[#D97706]',
  high: 'text-[#DC2626]',
  neutral: 'text-[#142B4A]',
};

export default function FareCalendarGrid({
  hasValidRoute,
  periodLabel,
  monthCells,
  todayIso,
  bookingDate,
  sourceCity,
  destinationCity,
  airline,
  classType,
  selectedDate,
  predictionsByKey,
  loadingDates,
  errorsByDate,
  tiersByDate,
  scanningMonth,
  onPrevMonth,
  onTodayMonth,
  onNextMonth,
  onSelectDate,
  onScanMonth,
  onStopScan,
  eligibleMonthCount,
}) {
  return (
    <Card
      title="Monthly Fare Calendar"
      subtitle={
        hasValidRoute
          ? `${sourceCity} → ${destinationCity} · Click any eligible date (1–49 days ahead) to generate a CatBoost fare estimate`
          : 'Select distinct Source and Destination cities above to inspect eligible departure dates'
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          {hasValidRoute &&
            (scanningMonth ? (
              <Button type="button" variant="danger" size="sm" onClick={onStopScan}>
                Stop Scan
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={Sparkles}
                disabled={eligibleMonthCount === 0}
                onClick={onScanMonth}
              >
                Predict Month ({eligibleMonthCount})
              </Button>
            ))}
        </div>
      }
    >
      {/* Month Navigation + Relative Indicator Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ChevronLeft}
            aria-label="Previous month"
            onClick={onPrevMonth}
          />
          <h2 className="text-sm font-bold text-[#172033] min-w-[140px] text-center">
            {periodLabel}
          </h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ChevronRight}
            aria-label="Next month"
            onClick={onNextMonth}
          />
          <Button type="button" variant="ghost" size="sm" onClick={onTodayMonth}>
            Today
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
            Lower
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" aria-hidden="true" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
            Higher
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" aria-hidden="true" />
            Insufficient Comparison (&lt;3)
          </span>
        </div>
      </div>

      {!hasValidRoute ? (
        <EmptyState
          title="No route selected"
          description="Choose different Source and Destination cities above to activate date-by-date CatBoost predictions."
        />
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B] pb-2">
            {CALENDAR_WEEKDAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const eligibility = isDateEligibleForCatBoost(bookingDate, cell.iso);
              const cacheKey = buildPredictionCacheKey({
                sourceCity,
                destinationCity,
                airline,
                classType,
                departureDate: cell.iso,
                bookingDate,
              });
              const prediction = predictionsByKey.get(cacheKey);
              const isLoading = Boolean(loadingDates[cell.iso]);
              const cellError = errorsByDate[cell.iso];
              const isSelected = selectedDate === cell.iso;
              const isToday = cell.iso === todayIso;
              const tierInfo = prediction ? tiersByDate.get(cell.iso) : null;
              const tier = tierInfo?.tier || 'neutral';

              let cardClasses = 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]';
              if (!cell.inCurrentMonth) {
                cardClasses = 'border-[#E2E8F0]/60 bg-[#F6F8FC]/60 opacity-75';
              } else if (!eligibility.eligible) {
                cardClasses = 'border-[#E2E8F0]/70 bg-[#F8FAFC] text-[#64748B]';
              } else if (prediction) {
                cardClasses = TIER_CELL_CLASSES[tier] || TIER_CELL_CLASSES.neutral;
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => onSelectDate(cell.iso)}
                  className={`min-h-[86px] rounded-xl border p-2 text-left transition-all flex flex-col justify-between cursor-pointer ${cardClasses} ${
                    isSelected ? 'ring-2 ring-[#2563EB] border-[#2563EB]' : ''
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-semibold inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        isToday
                          ? 'bg-[#2563EB] text-[#FFFFFF]'
                          : cell.inCurrentMonth
                          ? 'text-[#172033]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {prediction && (
                      <span
                        title={tierInfo?.label || 'Estimated'}
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          TIER_DOT_CLASSES[tier] || TIER_DOT_CLASSES.neutral
                        }`}
                      />
                    )}
                  </div>

                  <div className="mt-1.5 w-full">
                    {isLoading ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2563EB]">
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        Estimating
                      </span>
                    ) : prediction ? (
                      <div>
                        <p
                          className={`text-xs font-bold tabular-nums leading-tight ${
                            TIER_TEXT_CLASSES[tier] || TIER_TEXT_CLASSES.neutral
                          }`}
                        >
                          {formatINR(prediction.predictedPrice)}
                        </p>
                        <p className="text-[10px] text-[#64748B] mt-0.5 truncate">
                          {eligibility.daysLeft}d ahead
                        </p>
                      </div>
                    ) : cellError ? (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#DC2626]"
                        title={cellError}
                      >
                        <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        Retry
                      </span>
                    ) : eligibility.eligible ? (
                      <span className="text-[10px] font-medium text-[#64748B] block">
                        Predict ({eligibility.daysLeft}d)
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#64748B]/70 block truncate">
                        {eligibility.daysLeft !== null && eligibility.daysLeft < 1
                          ? 'Past / Today'
                          : '> 49d window'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}
