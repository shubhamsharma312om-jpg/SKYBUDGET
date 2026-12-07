/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  BedDouble,
  Calculator,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Info,
  Plane,
  Route,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { formatDate, formatINR } from '../../../shared/utilities/formatters';
import { formatMinutesText } from '../../india-explorer/services/routingService';

export default function JourneySummarySection({
  summary,
  budgetBreakdown = null,
  transportBreakdown = null,
}) {
  if (!summary) return null;

  const totals = budgetBreakdown?.totals || {
    airfareEstimate: summary.totalEstimatedAirfare,
    airfareEstimatedLegsCount: summary.estimatedFlightsCount,
    airfareTotalLegsCount: summary.flightLegsCount,
    airfareAllEstimated: summary.allFlightsEstimated,
    accommodationEstimate: 0,
    foodEstimate: 0,
    hospitalityEstimate: 0,
    localTransportEstimate: null,
    grandTotalEstimate: summary.totalEstimatedAirfare ?? 0,
    estimatedCostPerTraveller:
      summary.totalEstimatedAirfare !== null && summary.travellers > 0
        ? Math.round(summary.totalEstimatedAirfare / summary.travellers)
        : 0,
  };

  const cityBudgets = budgetBreakdown?.cityBudgets || [];
  const cityTransports = transportBreakdown?.cityTransports || [];

  const categoryRows = [
    {
      label: 'Flight Connections (CatBoost AI)',
      icon: Plane,
      color: '#2563EB',
      amount: totals.airfareEstimate,
      available: totals.airfareEstimate !== null,
      kindBadge: 'ML Estimate',
      note:
        totals.airfareEstimate !== null
          ? totals.airfareAllEstimated
            ? `Estimated across all ${totals.airfareTotalLegsCount} leg(s) · Not a live airline quotation`
            : `Partial: ${totals.airfareEstimatedLegsCount}/${totals.airfareTotalLegsCount} legs estimated`
          : 'Unavailable / not yet estimated in Step 3 (excluded from sum)',
    },
    {
      label: 'Accommodation Budget',
      icon: BedDouble,
      color: '#1D4ED8',
      amount: totals.accommodationEstimate,
      available: true,
      kindBadge: 'Planning Assumption',
      note: `${budgetBreakdown?.totalNights ?? 0} total overnight stay(s) · ${budgetBreakdown?.accommodationCategory || 'standard'} category planning estimate`,
    },
    {
      label: 'Food & Dining Budget',
      icon: Utensils,
      color: '#0F766E',
      amount: totals.foodEstimate,
      available: true,
      kindBadge: 'Planning Assumption',
      note: `${budgetBreakdown?.totalFoodDays ?? 0} food day(s) × ${summary.travellers} pax · ${budgetBreakdown?.foodCategory || 'standard'} dining (${budgetBreakdown?.mealsPerDay ?? 3} meals/day)`,
    },
    {
      label: 'Local Sightseeing & Airport Transport',
      icon: Car,
      color: '#0284C7',
      amount: totals.localTransportEstimate,
      available: totals.localTransportEstimate !== null,
      kindBadge:
        totals.localTransportEstimate !== null ? 'Route-Derived Estimate' : 'Unavailable / Excluded',
      note:
        totals.localTransportEstimate !== null
          ? `${transportBreakdown?.totals?.estimatedCitiesCount || 0} city route(s) · ${transportBreakdown?.totals?.totalLiveRoadKm?.toFixed(1) || 0} km live road${transportBreakdown?.totals?.unavailableOrPendingCitiesCount ? ` (${transportBreakdown.totals.unavailableOrPendingCitiesCount} city/cities pending/approx.)` : ''}`
          : 'Optimize local sightseeing road route(s) above to include ground transport costs',
    },
  ];

  return (
    <section
      aria-label="Complete Multi-City Journey Summary"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-gradient-to-r from-[#142B4A] via-[#1B3A63] to-[#0F4C5C] text-[#FFFFFF] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E0F2FE]">
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              Overall Multi-City Journey Budget Summary
            </span>
            <span className="rounded-full bg-[#F59E0B]/20 border border-[#FBBF24]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#FEF3C7]">
              Planning Estimate Only · Not a Confirmed Quotation
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
            Combined Airfare, Lodging, Food &amp; Sightseeing Overview
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-xl bg-[#FFFFFF]/12 border border-[#FFFFFF]/20 px-4 py-2 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
              Est. Cost / Traveller
            </p>
            <p className="text-lg font-extrabold text-[#FFFFFF] tabular-nums">
              {formatINR(totals.estimatedCostPerTraveller)}
            </p>
          </div>
          <div className="rounded-xl bg-[#2563EB] border border-[#60A5FA] px-4 py-2 text-right shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#DBEAFE]">
              Overall Estimated Journey Cost
            </p>
            <p className="text-xl font-extrabold text-[#FFFFFF] tabular-nums">
              {formatINR(totals.grandTotalEstimate)}
            </p>
          </div>
        </div>
      </div>

      {/* Top Structural Metrics */}
      <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Compass className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
            Cities &amp; Flights
          </p>
          <p className="text-lg font-extrabold text-[#142B4A] mt-1 tabular-nums">
            {summary.uniqueCitiesCount} Cities · {summary.flightLegsCount} Flights
          </p>
          <p className="text-[11px] text-[#64748B] flex items-center gap-1">
            <Users className="w-3 h-3" aria-hidden="true" />
            {summary.travellers} {summary.travellers === 1 ? 'Traveller' : 'Travellers'}
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Calendar className="w-3 h-3 text-[#0F766E]" aria-hidden="true" />
            Journey Span &amp; Stays
          </p>
          <p className="text-lg font-extrabold text-[#142B4A] mt-1 tabular-nums">
            {summary.journeyDurationDays} Days · {budgetBreakdown?.totalNights ?? 0} Nights
          </p>
          <p className="text-[11px] text-[#64748B] truncate">
            {summary.startDate && summary.endDate
              ? `${formatDate(summary.startDate)} – ${formatDate(summary.endDate)}`
              : 'Dates pending'}
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] flex items-center gap-1">
            <Route className="w-3 h-3" aria-hidden="true" />
            Sightseeing Road Route
          </p>
          <p className="text-lg font-extrabold text-[#0F766E] mt-1 tabular-nums">
            {summary.totalRoadDistanceKm.toFixed(1)} km · {formatMinutesText(summary.totalDrivingMinutes)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Across {summary.optimizedCitiesCount} routed cit{summary.optimizedCitiesCount === 1 ? 'y' : 'ies'}
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
            Planned Attractions
          </p>
          <p className="text-lg font-extrabold text-[#142B4A] mt-1 tabular-nums">
            {summary.totalSelectedAttractions} Stops · {formatMinutesText(summary.totalSightseeingMinutes)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Local road sightseeing duration
          </p>
        </div>
      </div>

      {/* Category-Wise Expenditure Breakdown */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            Category-Wise Expenditure Estimate
          </h4>
          <span className="text-[11px] text-[#64748B] flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            Grand Total sums available estimates without double counting.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {categoryRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="w-8 h-8 rounded-lg text-[#FFFFFF] inline-flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: row.color }}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-extrabold text-[#142B4A]">{row.label}</p>
                      {row.kindBadge && (
                        <span className="rounded-full bg-[#FFFFFF] border border-[#CBD5E1] px-1.5 py-0.5 text-[9px] font-bold text-[#475569]">
                          {row.kindBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#64748B] leading-snug">{row.note}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-extrabold tabular-nums ${
                      row.available ? 'text-[#142B4A]' : 'text-[#64748B]'
                    }`}
                  >
                    {row.available ? formatINR(row.amount) : 'Excluded'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* City-by-City Expenditure + Sightseeing Summary */}
      <div className="p-5 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
          City-Wise Expenditure &amp; Itinerary Summaries
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {summary.citySummaries.map((cs) => {
            const cb = cityBudgets.find((item) => item.stopId === cs.stopId);
            const ct = cityTransports.find((item) => item.stopId === cs.stopId);
            const cityGrandTotal =
              (cb?.combinedSubtotal || 0) + (ct?.totalCityTransportCost || 0);
            return (
              <div
                key={cs.stopId}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#142B4A]">
                    #{cs.sequenceIndex} · {cs.cityName} ({cs.cityCode})
                  </span>
                  {cs.optimized ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Routed
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                      No Road Route
                    </span>
                  )}
                </div>

                {cb && (
                  <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-[11px] space-y-1">
                    <div className="flex justify-between font-semibold text-[#475569]">
                      <span>Lodging ({cb.accommodation.calcNights}n, {cb.accommodation.rooms}r):</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {formatINR(cb.accommodation.subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#475569]">
                      <span>Food ({cb.food.calcFoodDays}d, {cb.food.mealsPerDay} meals/d):</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {formatINR(cb.food.subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#475569]">
                      <span>
                        Local Transport ({ct?.modeMeta?.label || 'Standard'}):
                      </span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {ct?.totalCityTransportCost !== null &&
                        ct?.totalCityTransportCost !== undefined
                          ? formatINR(ct.totalCityTransportCost)
                          : ct?.status === 'TRANSFERS_DISABLED'
                            ? '₹0'
                            : 'Excluded'}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#E2E8F0] font-extrabold text-[#2563EB]">
                      <span>City Total (Stay + Food + Transport):</span>
                      <span className="tabular-nums">{formatINR(cityGrandTotal)}</span>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#64748B]">
                  Window: {cs.arrivalDate ? formatDate(cs.arrivalDate) : 'TBD'} ·{' '}
                  <strong>{cs.availableHours}h</strong> sightseeing budget
                </p>

                {cs.optimized ? (
                  <p className="text-[11px] font-bold text-[#0F766E] tabular-nums">
                    {cs.stopsCount} stops · {cs.roadDistanceKm.toFixed(1)} km ·{' '}
                    {formatMinutesText(cs.drivingMinutes)} drive ·{' '}
                    {formatMinutesText(cs.visitMinutes)} visit
                  </p>
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    Sightseeing attractions optional in Step 4.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
