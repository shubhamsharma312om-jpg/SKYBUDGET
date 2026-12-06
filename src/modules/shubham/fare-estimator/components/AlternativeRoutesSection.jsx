/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Route,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingDown,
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
import { formatCatBoostLabel } from '../fareEstimatorDefaults';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import {
  formatINRCurrency,
  formatSignedINRDelta,
  formatSignedPctDelta,
} from '../fareIntelligenceEngine';

export default function AlternativeRoutesSection({
  isOpen,
  onToggle,
  routeSummary,
  loading,
  onRetryFailed,
  onSelectAlternativeRoute,
  activeFormSourceCity,
  activeFormDestinationCity,
  submittedSnapshot,
}) {
  const {
    rows = [],
    lowestRouteRow,
    lowerRouteRows = [],
    successfulCount = 0,
    totalCount = 0,
  } = routeSummary || {};

  const failedCount = rows.filter((r) => r.status === 'unavailable').length;

  const chartData = rows
    .filter((r) => r.status === 'completed' && typeof r.predictedFare === 'number')
    .map((r) => ({
      routeLabel: r.routeLabel,
      routeKey: r.routeKey,
      predictedFare: r.predictedFare,
      isOriginal: r.isOriginalRoute,
      isLowest: r.isLowest,
    }));

  const statusText = loading
    ? `Evaluating domestic routes (${successfulCount}/${totalCount})...`
    : successfulCount > 0
    ? `${successfulCount}/${totalCount} Supported Routes Predicted · ${
        lowerRouteRows.length > 0
          ? `${lowerRouteRows.length} lower-fare route alternative${
              lowerRouteRows.length === 1 ? '' : 's'
            }`
          : 'Original route is lowest'
      }`
    : 'Unavailable';

  const statusTone = loading
    ? 'info'
    : failedCount > 0 && successfulCount === 0
    ? 'error'
    : 'success';

  const airlineLabel = submittedSnapshot
    ? formatCatBoostLabel(submittedSnapshot.airline)
    : 'Selected Airline';

  return (
    <CollapsibleIntelligenceSection
      id="section-ai-route-alternatives"
      sectionNumber="05"
      title="AI Route Alternatives"
      subtitle={`Model-evaluated domestic city combinations sharing Origin (${
        submittedSnapshot?.source_city || ''
      }) or Destination (${
        submittedSnapshot?.destination_city || ''
      }) with ${airlineLabel} (${submittedSnapshot?.class || 'Economy'})`}
      icon={Route}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText={statusText}
      statusTone={statusTone}
      loading={loading}
      onRetry={failedCount > 0 ? onRetryFailed : null}
    >
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
        <span>
          Evaluates supported domestic CatBoost city combinations ({submittedSnapshot?.days_left}d ahead ·{' '}
          {airlineLabel} · {submittedSnapshot?.class}). Alternative routes represent direct model evaluations of supported city pairs and do not imply connecting flight schedules.
        </span>
        {lowestRouteRow && (
          <span className="font-semibold text-[#172033]">
            Lowest Route: {lowestRouteRow.routeLabel} (
            {formatINRCurrency(lowestRouteRow.predictedFare)})
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Route Chart */}
        <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-[#172033]">
              Route Predicted Fare Comparison (INR)
            </h3>
            <span className="text-[11px] text-[#64748B]">Green: Lowest · Blue: Original</span>
          </div>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="routeLabel"
                    width={118}
                    tick={{ fontSize: 10, fill: '#172033', fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatINRCurrency(Number(value)),
                      'CatBoost Predicted Fare',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="predictedFare" radius={[0, 6, 6, 0]} maxBarSize={20}>
                    {chartData.map((entry) => {
                      let fill = '#64748B';
                      if (entry.isLowest) fill = '#16A34A';
                      else if (entry.isOriginal) fill = '#2563EB';
                      return <Cell key={entry.routeKey} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-xs text-[#64748B]">
              {loading ? 'Evaluating alternative routes...' : 'No route chart data available.'}
            </div>
          )}
        </div>

        {/* Route Comparison Table */}
        <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-2.5 px-3 font-semibold">Route</th>
                <th className="py-2.5 px-3 font-semibold">Carrier &amp; Class</th>
                <th className="py-2.5 px-3 font-semibold text-right">Predicted Fare</th>
                <th className="py-2.5 px-3 font-semibold text-right">Diff vs. Original</th>
                <th className="py-2.5 px-3 font-semibold text-right">% Diff</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
              {rows.map((row) => {
                const isStagedInForm =
                  activeFormSourceCity === row.sourceCity &&
                  activeFormDestinationCity === row.destinationCity;

                const highlight = row.isLowest
                  ? 'bg-[#F0FDF4]/60'
                  : row.isOriginalRoute
                  ? 'bg-[#EFF6FF]/60'
                  : '';

                return (
                  <tr key={row.routeKey} className={`${highlight} hover:bg-[#F8FAFC]`}>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#172033]">{row.routeLabel}</span>
                        {row.isOriginalRoute && (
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
                      <span className="text-[11px] text-[#64748B] block">
                        {row.relationshipLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#64748B]">
                      {airlineLabel} · {submittedSnapshot?.class || 'Economy'}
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
                        ? row.isOriginalRoute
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
                        ? row.isOriginalRoute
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
                        <span className="inline-flex items-center gap-1 text-[#DC2626] font-medium">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Unavailable
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isStagedInForm ? (
                        <span className="text-[11px] font-semibold text-[#2563EB]">
                          In Form
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={ArrowUpRight}
                          onClick={() =>
                            onSelectAlternativeRoute?.({
                              sourceCity: row.sourceCity,
                              destinationCity: row.destinationCity,
                            })
                          }
                        >
                          Use Route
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
