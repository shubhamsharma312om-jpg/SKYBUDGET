/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingDown,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Button, Select } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import {
  DATE_WINDOW_OPTIONS,
  formatINRCurrency,
  formatSignedINRDelta,
  formatSignedPctDelta,
} from '../fareIntelligenceEngine';

export default function AlternativeDateFinderSection({
  isOpen,
  onToggle,
  dateSummary,
  windowRadius,
  onChangeWindowRadius,
  loading,
  onRetryFailed,
  onSelectAlternativeDate,
  activeFormDepartureDate,
  submittedSnapshot,
}) {
  const {
    rows = [],
    lowestDateRow,
    originalRow,
    lowerFareDates = [],
    successfulCount = 0,
    eligibleCount = 0,
  } = dateSummary || {};

  const failedCount = rows.filter((r) => r.isEligible && r.status === 'unavailable').length;

  const chartData = rows
    .filter((r) => r.status === 'completed' && typeof r.predictedFare === 'number')
    .map((r) => ({
      dateLabel: r.departureDate.slice(5),
      fullDate: r.departureDate,
      daysLeft: r.daysLeft,
      predictedFare: r.predictedFare,
    }));

  const statusText = loading
    ? `Evaluating date window (${successfulCount}/${eligibleCount})...`
    : successfulCount > 0
    ? `${successfulCount}/${eligibleCount} Dates Predicted · ${
        lowerFareDates.length > 0
          ? `${lowerFareDates.length} lower-fare alternative${
              lowerFareDates.length === 1 ? '' : 's'
            } found`
          : 'Original date is lowest in window'
      }`
    : 'Unavailable';

  const statusTone = loading
    ? 'info'
    : failedCount > 0 && successfulCount === 0
    ? 'error'
    : 'success';

  return (
    <CollapsibleIntelligenceSection
      id="section-alternative-date-finder"
      sectionNumber="04"
      title="Smart Alternative Date Finder"
      subtitle={`CatBoost predictions around ${
        originalRow?.departureDate || 'selected date'
      } preserving carrier, class, schedule, and 1–49 days_left bounds`}
      icon={CalendarDays}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText={statusText}
      statusTone={statusTone}
      loading={loading}
      onRetry={failedCount > 0 ? onRetryFailed : null}
    >
      {/* Window Configuration & Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-[#172033] block">
            Configurable Departure Date Search Window
          </span>
          <span className="text-xs text-[#64748B] block">
            Evaluates nearby dates for {submittedSnapshot?.source_city} →{' '}
            {submittedSnapshot?.destination_city} within the CatBoost 1–49 day lead window.
          </span>
        </div>

        <div className="w-56">
          <Select
            aria-label="Date search window"
            size="sm"
            value={String(windowRadius)}
            onChange={(e) => onChangeWindowRadius?.(Number(e.target.value))}
            options={DATE_WINDOW_OPTIONS.map((o) => ({
              value: String(o.value),
              label: o.label,
            }))}
          />
        </div>
      </div>

      {/* Interactive Date Cards / Fare Calendar Strip */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#172033]">
            Interactive Fare Calendar Strip (Click any date card to load into Estimator)
          </h3>
          <span className="text-[11px] text-[#64748B]">
            Selecting a date updates the form and keeps your original prediction intact until you click Predict Fare
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {rows.map((row) => {
            const isStagedInForm = activeFormDepartureDate === row.departureDate;
            let cardBorder = 'border-[#E2E8F0] bg-[#FFFFFF]';
            if (row.isLowest) {
              cardBorder = 'border-[#16A34A] bg-[#F0FDF4]/60';
            } else if (row.isOriginalDate) {
              cardBorder = 'border-[#2563EB] bg-[#EFF6FF]/60';
            } else if (row.isLowerThanOriginal) {
              cardBorder = 'border-[#16A34A]/50 bg-[#F0FDF4]/30';
            }

            return (
              <button
                key={row.departureDate}
                type="button"
                disabled={!row.isEligible}
                onClick={() => row.isEligible && onSelectAlternativeDate?.(row.departureDate)}
                className={`rounded-xl border p-3 text-left transition-all flex flex-col justify-between gap-2 ${cardBorder} ${
                  row.isEligible
                    ? 'hover:border-[#2563EB] cursor-pointer'
                    : 'opacity-60 cursor-not-allowed bg-[#F8FAFC]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {row.dayOffset === 0
                        ? 'Original'
                        : row.dayOffset > 0
                        ? `+${row.dayOffset}d`
                        : `${row.dayOffset}d`}
                    </span>
                    <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                      {row.daysLeft !== null ? `${row.daysLeft}d left` : '—'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#172033] mt-0.5 tabular-nums">
                    {formatDate(row.departureDate)}
                  </div>
                </div>

                <div>
                  {!row.isEligible ? (
                    <span className="text-[11px] text-[#DC2626] font-medium block">
                      Outside 1–49d window
                    </span>
                  ) : row.status === 'completed' ? (
                    <>
                      <div className="text-sm font-extrabold text-[#172033] tabular-nums">
                        {formatINRCurrency(row.predictedFare)}
                      </div>
                      <div
                        className={`text-[11px] font-semibold tabular-nums mt-0.5 ${
                          row.isOriginalDate
                            ? 'text-[#2563EB]'
                            : row.differenceFromOriginal < -0.01
                            ? 'text-[#16A34A]'
                            : row.differenceFromOriginal > 0.01
                            ? 'text-[#DC2626]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {row.isOriginalDate
                          ? 'Baseline Date'
                          : formatSignedINRDelta(row.differenceFromOriginal)}
                      </div>
                    </>
                  ) : row.status === 'loading' ? (
                    <span className="text-xs text-[#2563EB] font-medium block">
                      Predicting...
                    </span>
                  ) : (
                    <span className="text-xs text-[#DC2626] font-medium block">
                      Unavailable
                    </span>
                  )}

                  {row.isLowest && (
                    <span className="text-[10px] font-bold text-[#16A34A] mt-1 block">
                      Lowest Fare Date
                    </span>
                  )}
                  {isStagedInForm && !row.isOriginalDate && (
                    <span className="text-[10px] font-bold text-[#2563EB] mt-1 block">
                      Selected in Form
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date-versus-Predicted-Fare Chart + Comparison Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-[#172033]">
              Departure Date vs. Predicted Fare Curve
            </h3>
            <span className="text-[11px] text-[#64748B]">CatBoost INR</span>
          </div>
          {chartData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatINRCurrency(Number(value)),
                      'CatBoost Predicted Fare',
                    ]}
                    labelFormatter={(label, payload) =>
                      payload?.[0]?.payload
                        ? `${payload[0].payload.fullDate} (${payload[0].payload.daysLeft}d left)`
                        : label
                    }
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="predictedFare"
                    stroke="#2563EB"
                    fill="#EFF6FF"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-[#64748B]">
              {loading ? 'Evaluating alternative dates...' : 'No date curve data available.'}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-2.5 px-3 font-semibold">Departure Date</th>
                <th className="py-2.5 px-3 font-semibold text-right">Days Left</th>
                <th className="py-2.5 px-3 font-semibold text-right">Predicted Fare</th>
                <th className="py-2.5 px-3 font-semibold text-right">Diff vs. Original</th>
                <th className="py-2.5 px-3 font-semibold text-right">% Diff</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
              {rows.map((row) => {
                const highlight = row.isLowest
                  ? 'bg-[#F0FDF4]/60'
                  : row.isOriginalDate
                  ? 'bg-[#EFF6FF]/60'
                  : '';

                return (
                  <tr key={row.departureDate} className={`${highlight} hover:bg-[#F8FAFC]`}>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#172033] tabular-nums">
                          {formatDate(row.departureDate)}
                        </span>
                        {row.isOriginalDate && (
                          <span className="text-[11px] font-medium text-[#2563EB]">
                            · Original
                          </span>
                        )}
                        {row.isLowest && (
                          <span className="text-[11px] font-semibold text-[#16A34A] inline-flex items-center gap-0.5">
                            · <TrendingDown className="w-3 h-3" aria-hidden="true" /> Lowest
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#172033] tabular-nums">
                      {row.daysLeft !== null ? `${row.daysLeft}d` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#172033] tabular-nums">
                      {!row.isEligible
                        ? 'Out of Range'
                        : row.status === 'completed'
                        ? formatINRCurrency(row.predictedFare)
                        : row.status === 'loading'
                        ? 'Predicting...'
                        : 'Unavailable'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                        row.differenceFromOriginal === null
                          ? 'text-[#64748B]'
                          : row.differenceFromOriginal < -0.01
                          ? 'text-[#16A34A]'
                          : row.differenceFromOriginal > 0.01
                          ? 'text-[#DC2626]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {row.status === 'completed'
                        ? row.isOriginalDate
                          ? 'Baseline'
                          : formatSignedINRDelta(row.differenceFromOriginal)
                        : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-medium tabular-nums ${
                        row.percentageDifference === null
                          ? 'text-[#64748B]'
                          : row.percentageDifference < -0.05
                          ? 'text-[#16A34A]'
                          : row.percentageDifference > 0.05
                          ? 'text-[#DC2626]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {row.status === 'completed'
                        ? row.isOriginalDate
                          ? '0.0%'
                          : formatSignedPctDelta(row.percentageDifference)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      {!row.isEligible ? (
                        <span className="text-[#64748B]" title={row.outOfRangeReason || ''}>
                          1–49d Limit
                        </span>
                      ) : row.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Predicted
                        </span>
                      ) : row.status === 'loading' ? (
                        <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                          <Clock className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          Evaluating
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#DC2626] font-medium">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {!row.isEligible ? (
                        <span className="text-[11px] text-[#64748B]">Ineligible</span>
                      ) : activeFormDepartureDate === row.departureDate ? (
                        <span className="text-[11px] font-semibold text-[#2563EB]">
                          In Form
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={ArrowUpRight}
                          onClick={() => onSelectAlternativeDate?.(row.departureDate)}
                        >
                          Use Date
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </CollapsibleIntelligenceSection>
  );
}
