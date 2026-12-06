/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { History, BookmarkPlus, BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Button, EmptyState } from '../../../../design-system';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import {
  formatINRCurrency,
  formatSignedINRDelta,
  formatSignedPctDelta,
} from '../fareIntelligenceEngine';

export default function HistoricalFareIntelligenceSection({
  isOpen,
  onToggle,
  historicalData,
  loading,
  onRefreshHistory,
  onSaveCurrentPredictionToLocal,
  onSaveEvaluatedCarriersToHistory,
  submittedSnapshot,
  savingToHistory = false,
}) {
  const {
    routeObservations = [],
    priorObservations = [],
    airlineHistoricalSummary = [],
    movementSummary = null,
  } = historicalData || {};

  const routeLabel = submittedSnapshot
    ? `${submittedSnapshot.source_city} → ${submittedSnapshot.destination_city}`
    : 'Selected Route';

  const statusText = loading
    ? 'Loading saved prediction records...'
    : routeObservations.length > 0
    ? `${routeObservations.length} Genuine Observation${
        routeObservations.length === 1 ? '' : 's'
      } (${priorObservations.length} prior to current run)`
    : 'No Saved Route Observations Yet';

  const statusTone =
    routeObservations.length >= 2
      ? 'success'
      : routeObservations.length === 1
      ? 'info'
      : 'neutral';

  const chartData = routeObservations.map((obs) => ({
    label: `#${obs.sequenceNumber} (${obs.predictionDate})`,
    predictedFare: obs.predictedFare,
    airlineLabel: obs.airlineLabel,
    daysLeft: obs.daysLeft,
  }));

  return (
    <CollapsibleIntelligenceSection
      id="section-historical-fare-intelligence"
      sectionNumber="02"
      title="Historical Fare Intelligence"
      subtitle={`Genuine saved CatBoost prediction records for ${routeLabel} from TiDB history and saved estimates`}
      icon={History}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText={statusText}
      statusTone={statusTone}
      loading={loading}
      onRetry={onRefreshHistory}
      headerExtra={
        typeof onSaveCurrentPredictionToLocal === 'function' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={BookmarkPlus}
            onClick={(e) => {
              e.stopPropagation();
              onSaveCurrentPredictionToLocal();
            }}
          >
            Save Estimate
          </Button>
        ) : null
      }
    >
      {routeObservations.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={`No saved CatBoost predictions found for ${routeLabel}`}
          description="Historical analysis uses only genuine saved CatBoost prediction records and never fabricates historical observations. Run predictions or click below to record evaluated carrier predictions for this route."
          action={
            typeof onSaveEvaluatedCarriersToHistory === 'function' ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={BookmarkPlus}
                loading={savingToHistory}
                onClick={onSaveEvaluatedCarriersToHistory}
              >
                Save Evaluated Carrier Predictions to Route History
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Summary KPI Strip */}
          {movementSummary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-xs text-[#64748B] block">Available Observations</span>
                <span className="text-base font-bold text-[#172033] mt-1 block tabular-nums">
                  {movementSummary.observationCount} Record
                  {movementSummary.observationCount === 1 ? '' : 's'}
                </span>
                <span className="text-xs text-[#64748B] mt-0.5 block">
                  {movementSummary.priorObservationCount} prior + current run
                </span>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-xs text-[#64748B] block">Historical Minimum</span>
                <span className="text-base font-bold text-[#16A34A] mt-1 block tabular-nums">
                  {formatINRCurrency(movementSummary.minFare)}
                </span>
                <span className="text-xs text-[#64748B] mt-0.5 block">
                  Lowest saved prediction
                </span>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-xs text-[#64748B] block">Historical Mean</span>
                <span className="text-base font-bold text-[#172033] mt-1 block tabular-nums">
                  {formatINRCurrency(movementSummary.meanFare)}
                </span>
                <span className="text-xs text-[#64748B] mt-0.5 block">
                  Route prediction average
                </span>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-xs text-[#64748B] block">Historical Maximum</span>
                <span className="text-base font-bold text-[#D97706] mt-1 block tabular-nums">
                  {formatINRCurrency(movementSummary.maxFare)}
                </span>
                <span className="text-xs text-[#64748B] mt-0.5 block">
                  Highest saved prediction
                </span>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="text-xs text-[#64748B] block">Net Historical Movement</span>
                <span
                  className={`text-base font-bold mt-1 block tabular-nums ${
                    movementSummary.netHistoricalChange < -0.01
                      ? 'text-[#16A34A]'
                      : movementSummary.netHistoricalChange > 0.01
                      ? 'text-[#DC2626]'
                      : 'text-[#172033]'
                  }`}
                >
                  {movementSummary.observationCount >= 2
                    ? formatSignedINRDelta(movementSummary.netHistoricalChange)
                    : 'Single Observation'}
                </span>
                <span className="text-xs text-[#64748B] mt-0.5 block tabular-nums">
                  {movementSummary.observationCount >= 2
                    ? `${formatSignedPctDelta(movementSummary.netHistoricalChangePct)} first to latest`
                    : 'Run or save more predictions to compare movement'}
                </span>
              </div>
            </div>
          )}

          {priorObservations.length === 0 && typeof onSaveEvaluatedCarriersToHistory === 'function' && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#172033]">
              <span>
                Only the current primary prediction is recorded for <strong>{routeLabel}</strong> so far. You can persist the genuine CatBoost airline comparison predictions from Section 01 into route history to inspect multi-carrier historical trends.
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={BookmarkPlus}
                loading={savingToHistory}
                onClick={onSaveEvaluatedCarriersToHistory}
              >
                Save Carrier Comparisons to Route History
              </Button>
            </div>
          )}

          {/* Interactive Historical Trend Chart + Airline-wise Historical Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-[#172033]">
                  Chronological Predicted Fare Trend ({routeLabel})
                </h3>
                <span className="text-[11px] text-[#64748B]">
                  {chartData.length} genuine CatBoost observation{chartData.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatINRCurrency(Number(value)),
                        'Saved CatBoost Prediction',
                      ]}
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="predictedFare"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#2563EB' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Airline-wise Historical Predictions */}
            <div className="lg:col-span-5 overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172033]">
                  Airline-wise Historical Predictions
                </span>
                <span className="text-[11px] text-[#64748B]">
                  {airlineHistoricalSummary.length} carrier
                  {airlineHistoricalSummary.length === 1 ? '' : 's'}
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2 px-3 font-semibold">Airline</th>
                    <th className="py-2 px-3 font-semibold text-right">Obs</th>
                    <th className="py-2 px-3 font-semibold text-right">Avg Fare</th>
                    <th className="py-2 px-3 font-semibold text-right">Latest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                  {airlineHistoricalSummary.map((row) => (
                    <tr key={row.airlineCode} className="hover:bg-[#F8FAFC]">
                      <td className="py-2 px-3 font-semibold text-[#172033]">
                        {row.airlineLabel}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[#64748B] tabular-nums">
                        {row.count}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-[#172033] tabular-nums">
                        {formatINRCurrency(row.averageFare)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-[#2563EB] tabular-nums">
                        {formatINRCurrency(row.latestFare)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Saved Observations Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Prediction Date</th>
                  <th className="py-2.5 px-3 font-semibold">Airline &amp; Class</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Lead Window</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Historical Predicted Fare</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Step Movement</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Diff vs. Current</th>
                  <th className="py-2.5 px-3 font-semibold">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                {routeObservations
                  .slice()
                  .reverse()
                  .slice(0, 12)
                  .map((obs) => (
                    <tr key={obs.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#64748B] tabular-nums">
                        #{obs.sequenceNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#172033] tabular-nums">
                        {obs.predictionDate}
                      </td>
                      <td className="py-2.5 px-3 text-[#172033]">
                        <span className="font-semibold">{obs.airlineLabel}</span> ·{' '}
                        <span className="text-[#64748B]">{obs.travelClass}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#172033] tabular-nums">
                        {obs.daysLeft}d ahead
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#172033] tabular-nums">
                        {formatINRCurrency(obs.predictedFare)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-medium tabular-nums ${
                          obs.stepMovement < -0.01
                            ? 'text-[#16A34A]'
                            : obs.stepMovement > 0.01
                            ? 'text-[#DC2626]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {obs.sequenceNumber === 1
                          ? 'Initial'
                          : formatSignedINRDelta(obs.stepMovement)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                          obs.deltaVsCurrent === null
                            ? 'text-[#64748B]'
                            : obs.deltaVsCurrent < -0.01
                            ? 'text-[#16A34A]'
                            : obs.deltaVsCurrent > 0.01
                            ? 'text-[#DC2626]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {obs.deltaVsCurrent !== null
                          ? formatSignedINRDelta(obs.deltaVsCurrent)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[#64748B]">{obs.sourceLabel}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </CollapsibleIntelligenceSection>
  );
}
