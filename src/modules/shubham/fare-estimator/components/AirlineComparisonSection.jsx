/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Plane,
  TrendingDown,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { Button } from '../../../../design-system';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import {
  formatINRCurrency,
  formatSignedINRDelta,
  formatSignedPctDelta,
} from '../fareIntelligenceEngine';

export default function AirlineComparisonSection({
  isOpen,
  onToggle,
  airlineSummary,
  loading,
  onRetryFailed,
  onSelectAirlineInForm,
  submittedSnapshot,
}) {
  const {
    rows = [],
    lowestAirline,
    highestAirline,
    selectedAirline,
    averagePredictedFare,
    differenceSelectedToLowest,
    percentageSelectedToLowest,
    successfulCount = 0,
    totalCount = 0,
    insights = [],
  } = airlineSummary || {};

  const failedCount = rows.filter((r) => r.status === 'unavailable').length;
  const chartData = rows
    .filter((r) => r.status === 'completed' && typeof r.predictedFare === 'number')
    .map((r) => ({
      name: r.airlineLabel,
      code: r.airlineCode,
      predictedFare: r.predictedFare,
      isSelected: r.isSelectedAirline,
      isLowest: r.isLowest,
      isHighest: r.isHighest,
    }));

  const statusText = loading
    ? `Evaluating carriers (${successfulCount}/${totalCount})...`
    : successfulCount > 0
    ? `${successfulCount}/${totalCount} Carriers Evaluated · Lowest: ${
        lowestAirline ? `${lowestAirline.airlineLabel} (${formatINRCurrency(lowestAirline.predictedFare)})` : '—'
      }`
    : 'Unavailable';

  const statusTone = loading
    ? 'info'
    : failedCount > 0 && successfulCount === 0
    ? 'error'
    : 'success';

  return (
    <CollapsibleIntelligenceSection
      id="section-airline-comparison"
      sectionNumber="01"
      title="Airline-wise Predicted Fare Comparison"
      subtitle={`Genuine CatBoost predictions holding route (${
        submittedSnapshot?.source_city || ''
      } → ${submittedSnapshot?.destination_city || ''}), date (${
        submittedSnapshot?.days_left || ''
      }d ahead), class (${submittedSnapshot?.class || ''}), stops, and duration constant`}
      icon={Plane}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText={statusText}
      statusTone={statusTone}
      loading={loading}
      onRetry={failedCount > 0 ? onRetryFailed : null}
    >
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sb-card-elevate">
          <span className="text-xs text-[#64748B] block">Lowest Predicted Carrier</span>
          <span className="text-base font-bold text-[#16A34A] mt-1 block tabular-nums">
            {lowestAirline ? formatINRCurrency(lowestAirline.predictedFare) : '—'}
          </span>
          <span className="text-xs text-[#172033] font-medium mt-0.5 block">
            {lowestAirline ? lowestAirline.airlineLabel : 'Pending evaluation'}
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sb-card-elevate">
          <span className="text-xs text-[#64748B] block">Selected Carrier Prediction</span>
          <span className="text-base font-bold text-[#2563EB] mt-1 block tabular-nums">
            {selectedAirline?.predictedFare
              ? formatINRCurrency(selectedAirline.predictedFare)
              : '—'}
          </span>
          <span className="text-xs text-[#172033] font-medium mt-0.5 block">
            {selectedAirline ? `${selectedAirline.airlineLabel} (Original)` : '—'}
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sb-card-elevate">
          <span className="text-xs text-[#64748B] block">Average Predicted Fare</span>
          <span className="text-base font-bold text-[#172033] mt-1 block tabular-nums">
            {averagePredictedFare !== null ? formatINRCurrency(averagePredictedFare) : '—'}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block">
            Across {successfulCount} evaluated airlines
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sb-card-elevate">
          <span className="text-xs text-[#64748B] block">Highest Predicted Carrier</span>
          <span className="text-base font-bold text-[#D97706] mt-1 block tabular-nums">
            {highestAirline ? formatINRCurrency(highestAirline.predictedFare) : '—'}
          </span>
          <span className="text-xs text-[#172033] font-medium mt-0.5 block">
            {highestAirline ? highestAirline.airlineLabel : '—'}
          </span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sb-card-elevate">
          <span className="text-xs text-[#64748B] block">Selected vs. Lowest Carrier</span>
          <span
            className={`text-base font-bold mt-1 block tabular-nums ${
              differenceSelectedToLowest !== null && differenceSelectedToLowest > 0
                ? 'text-[#16A34A]'
                : 'text-[#172033]'
            }`}
          >
            {differenceSelectedToLowest !== null
              ? differenceSelectedToLowest > 0
                ? `Save ${formatINRCurrency(differenceSelectedToLowest)}`
                : 'Optimal Carrier Selected'
              : '—'}
          </span>
          <span className="text-xs text-[#64748B] mt-0.5 block tabular-nums">
            {percentageSelectedToLowest !== null && differenceSelectedToLowest > 0
              ? `${percentageSelectedToLowest.toFixed(1)}% below selected airline`
              : `${successfulCount}/${totalCount} successful`}
          </span>
        </div>
      </div>

      {/* Airline Comparison Intelligence Insights */}
      {insights.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#142B4A]">
              CatBoost Carrier Intelligence Summary
            </span>
            <span className="text-xs text-[#64748B]">
              100% CatBoost model inference · Not live airline ticket prices
            </span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#172033]">
            {insights.map((text, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#2563EB] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Compact Comparison Bar Chart + Comparison Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Compact Chart */}
        <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-[#172033]">
              Carrier Predicted Fare Distribution (INR)
            </h3>
            <span className="text-[11px] text-[#64748B]">
              Green: Lowest · Blue: Selected
            </span>
          </div>
          {chartData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={78}
                    tick={{ fontSize: 11, fill: '#172033', fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(value) => [formatINRCurrency(Number(value)), 'CatBoost Predicted Fare']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="predictedFare" radius={[0, 6, 6, 0]} maxBarSize={24}>
                    {chartData.map((entry) => {
                      let fill = '#64748B';
                      if (entry.isLowest) fill = '#16A34A';
                      else if (entry.isSelected) fill = '#2563EB';
                      else if (entry.isHighest) fill = '#D97706';
                      return <Cell key={entry.code} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-[#64748B]">
              {loading ? 'Running CatBoost carrier predictions...' : 'No carrier chart data available.'}
            </div>
          )}
        </div>

        {/* Comparison Table */}
        <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-2.5 px-3 font-semibold">Rank</th>
                <th className="py-2.5 px-3 font-semibold">Airline</th>
                <th className="py-2.5 px-3 font-semibold text-right">CatBoost Predicted Fare</th>
                <th className="py-2.5 px-3 font-semibold text-right">Diff vs. Selected</th>
                <th className="py-2.5 px-3 font-semibold text-right">% Diff</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
              {rows.map((row) => {
                const rowHighlight = row.isLowest
                  ? 'bg-[#F0FDF4]/60'
                  : row.isSelectedAirline
                  ? 'bg-[#EFF6FF]/60'
                  : '';

                return (
                  <tr key={row.airlineCode} className={`${rowHighlight} hover:bg-[#F8FAFC]`}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#172033] tabular-nums">
                      {row.rank ? `#${row.rank}` : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#172033]">{row.airlineLabel}</span>
                        {row.isSelectedAirline && (
                          <span className="text-[11px] font-medium text-[#2563EB]">
                            · Selected
                          </span>
                        )}
                        {row.isLowest && (
                          <span className="text-[11px] font-semibold text-[#16A34A] inline-flex items-center gap-0.5">
                            · <TrendingDown className="w-3 h-3" aria-hidden="true" /> Lowest
                          </span>
                        )}
                        {row.isHighest && (
                          <span className="text-[11px] font-medium text-[#D97706] inline-flex items-center gap-0.5">
                            · <TrendingUp className="w-3 h-3" aria-hidden="true" /> Highest
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#172033] tabular-nums">
                      {row.status === 'completed'
                        ? formatINRCurrency(row.predictedFare)
                        : row.status === 'loading'
                        ? 'Predicting...'
                        : 'Unavailable'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                        row.differenceFromSelected === null
                          ? 'text-[#64748B]'
                          : row.differenceFromSelected < -0.01
                          ? 'text-[#16A34A]'
                          : row.differenceFromSelected > 0.01
                          ? 'text-[#DC2626]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {row.status === 'completed'
                        ? row.isSelectedAirline
                          ? 'Baseline'
                          : formatSignedINRDelta(row.differenceFromSelected)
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
                        ? row.isSelectedAirline
                          ? '0.0%'
                          : formatSignedPctDelta(row.percentageDifference)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Predicted
                        </span>
                      )}
                      {row.status === 'loading' && (
                        <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                          <Clock className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          Evaluating
                        </span>
                      )}
                      {row.status === 'unavailable' && (
                        <span
                          className="inline-flex items-center gap-1 text-[#DC2626] font-medium"
                          title={row.error || 'Prediction failed'}
                        >
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {row.isSelectedAirline ? (
                        <span className="text-[11px] text-[#64748B]">Current</span>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={ArrowUpRight}
                          onClick={() => onSelectAirlineInForm?.(row.airlineCode)}
                        >
                          Use Carrier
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
