/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  Bus,
  Car,
  CarFront,
  CheckCircle2,
  Info,
  Navigation,
  PlaneLanding,
  RotateCcw,
  Route,
} from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';
import { TRANSPORT_MODES } from '../data/cityTransportAssumptions';

function getModeIcon(modeId) {
  if (modeId === 'budget') return Bus;
  if (modeId === 'premium') return CarFront;
  return Car;
}

export default function TransportBudgetSection({
  transportBreakdown,
  onChangeDefaultMode,
  onUpdateCityTransportSetting,
  onResetCityTransportField,
  onFocusCitySightseeing,
}) {
  if (!transportBreakdown) return null;

  const { defaultMode, travellers, cityTransports, totals } = transportBreakdown;

  return (
    <section
      aria-label="Local Ground Transportation Cost Estimator"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
              <Car className="w-3.5 h-3.5" aria-hidden="true" />
              Local Ground Transportation Estimator
            </span>
            <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
              Indicative Planning Estimates Only (Not Live Cab Quotes)
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            City Transfers &amp; Sightseeing Transport Budget
          </h3>
          <p className="text-xs text-[#64748B]">
            Calculated directly from Phase 4 actual road leg distances (Airport Pickup + Sightseeing Stops + Return to Airport). Flight air routes and unrouted cities are never billed as road charges.
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#BFDBFE] px-4 py-2 text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Local Transport Total ({totals.totalLiveRoadKm.toFixed(1)} km road)
          </p>
          <p className="text-lg font-extrabold text-[#2563EB] tabular-nums">
            {totals.totalLocalTransportEstimate !== null
              ? formatINR(totals.totalLocalTransportEstimate)
              : 'Unavailable / Pending'}
          </p>
        </div>
      </div>

      {/* Global Mode Default Selector */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#142B4A]">
            Default Transport Mode Across Cities ({travellers} Traveller{travellers > 1 ? 's' : ''} — Customize Per City Below):
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {TRANSPORT_MODES.map((mode) => {
            const active = mode.id === defaultMode;
            const Icon = getModeIcon(mode.id);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangeDefaultMode(mode.id)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#BFDBFE]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#142B4A] flex items-center gap-1.5">
                    <Icon
                      className="w-4 h-4"
                      style={{ color: mode.accentHex }}
                      aria-hidden="true"
                    />
                    {mode.label}
                  </span>
                  {active && (
                    <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#1E3A8A] mt-1">{mode.title}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{mode.description}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[11px] text-[#475569] flex items-start gap-2">
          <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Formula: <strong>Estimated Trip Cost = Max(Min Fare, Base Fare + Road Distance &times; Rate/km) + Airport Pickup Fee</strong> (scaled by passenger tickets in Public Transit or required sedans/SUVs for Cabs). Route legs are deduplicated so return trips are never counted twice.
          </span>
        </div>
      </div>

      {/* City-Wise Transport Cards */}
      <div className="p-5 space-y-4">
        {cityTransports.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Add cities to your journey sequence to plan local ground transportation.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {cityTransports.map((ct) => {
              const Icon = getModeIcon(ct.mode);
              return (
                <div
                  key={ct.stopId}
                  className={`rounded-xl border p-4 space-y-3 ${
                    ct.status === 'DISTANCE_UNAVAILABLE'
                      ? 'border-[#FDE68A] bg-[#FFFBEB]/50'
                      : ct.hasEstimatedCost
                        ? 'border-[#CBD5E1] bg-[#FFFFFF]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  {/* City Card Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                          Stop #{ct.sequenceIndex}
                        </span>
                        {ct.hasEstimatedCost ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Live Road Estimated
                          </span>
                        ) : ct.hasApproximateOnly ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            Approx. Distance · Cost Unavailable
                          </span>
                        ) : ct.status === 'TRANSFERS_DISABLED' ? (
                          <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
                            Transfers Disabled
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                            Route Not Calculated
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-extrabold text-[#142B4A] mt-0.5">
                        {ct.cityName} ({ct.cityCode})
                      </h4>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        City Transport Total
                      </p>
                      <p className="text-base font-extrabold text-[#142B4A] tabular-nums">
                        {ct.totalCityTransportCost !== null
                          ? formatINR(ct.totalCityTransportCost)
                          : ct.status === 'TRANSFERS_DISABLED'
                            ? '₹0 (Disabled)'
                            : 'Unavailable'}
                      </p>
                    </div>
                  </div>

                  {/* Per-City Mode Selector Pills + Airport Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 gap-0.5">
                      {TRANSPORT_MODES.map((m) => {
                        const selected = ct.mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              onUpdateCityTransportSetting(ct.stopId, 'mode', m.id)
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#142B4A] text-[#FFFFFF]'
                                : 'text-[#64748B] hover:text-[#142B4A]'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#142B4A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ct.includeAirportTransfers}
                        onChange={(e) =>
                          onUpdateCityTransportSetting(
                            ct.stopId,
                            'includeAirportTransfers',
                            e.target.checked
                          )
                        }
                        className="rounded border-[#CBD5E1] text-[#2563EB]"
                      />
                      <PlaneLanding className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      <span>Airport Transfers</span>
                    </label>
                  </div>

                  {/* Editable Base Fare + Per-km Rate */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`tr-base-${ct.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          Base Fare (₹)
                        </label>
                        {ct.hasManualBaseFare && (
                          <button
                            type="button"
                            onClick={() =>
                              onResetCityTransportField(ct.stopId, 'baseFare')
                            }
                            className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Default
                          </button>
                        )}
                      </div>
                      <input
                        id={`tr-base-${ct.stopId}`}
                        type="number"
                        min="0"
                        step="10"
                        value={ct.baseFare}
                        onChange={(e) =>
                          onUpdateCityTransportSetting(
                            ct.stopId,
                            'baseFare',
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`tr-rate-${ct.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          Rate / km (₹)
                        </label>
                        {ct.hasManualPerKmRate && (
                          <button
                            type="button"
                            onClick={() =>
                              onResetCityTransportField(ct.stopId, 'perKmRate')
                            }
                            className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Default
                          </button>
                        )}
                      </div>
                      <input
                        id={`tr-rate-${ct.stopId}`}
                        type="number"
                        min="0"
                        step="1"
                        value={ct.perKmRate}
                        onChange={(e) =>
                          onUpdateCityTransportSetting(
                            ct.stopId,
                            'perKmRate',
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Route & Cost Breakdown */}
                  {ct.totalLegsCount > 0 ? (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#475569]">
                        <span className="inline-flex items-center gap-1">
                          <Icon className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          {ct.modeMeta.label} · {ct.unitLabel}
                        </span>
                        <span className="tabular-nums font-bold text-[#142B4A]">
                          {ct.totalRoadDistanceKm.toFixed(1)} km road · {ct.activeLegsCount}/{ct.totalLegsCount} active legs
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E2E8F0] text-[11px]">
                        <div>
                          <span className="text-[#64748B]">Airport Transfers:</span>
                          <p className="font-extrabold text-[#0F766E] tabular-nums">
                            {ct.airportTransferCost !== null
                              ? formatINR(ct.airportTransferCost)
                              : 'Unavailable'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-[#64748B]">Sightseeing Legs:</span>
                          <p className="font-extrabold text-[#2563EB] tabular-nums">
                            {ct.sightseeingTransportCost !== null
                              ? formatINR(ct.sightseeingTransportCost)
                              : ct.sightseeingDistanceKm === 0 && ct.activeLegsCount > 0
                                ? '₹0 (1-stop direct loop)'
                                : 'Unavailable'}
                          </p>
                        </div>
                      </div>

                      {/* Leg-by-leg list */}
                      <div className="pt-1.5 border-t border-[#E2E8F0] space-y-1 max-h-[140px] overflow-y-auto">
                        {ct.legBreakdowns.map((lg) => (
                          <div
                            key={`${lg.segmentIndex}-${lg.fromName}-${lg.toName}`}
                            className="flex items-center justify-between gap-2 text-[10px]"
                          >
                            <span className="text-[#475569] truncate">
                              Leg {lg.segmentIndex}: {lg.fromName} &rarr; {lg.toName}
                            </span>
                            <span className="shrink-0 font-bold tabular-nums text-[#142B4A]">
                              {lg.status === 'DISABLED_BY_USER'
                                ? 'Excluded'
                                : lg.legCost === null
                                  ? `${lg.distanceKm !== null ? `${lg.distanceKm.toFixed(1)} km approx · ` : ''}Unavail.`
                                  : `${lg.distanceKm.toFixed(1)} km · ${formatINR(lg.legCost)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
                      <span>
                        {ct.availableHours <= 0
                          ? 'No local sightseeing itinerary scheduled for this airport hub (₹0 ground charge).'
                          : `Optimize ${ct.cityName}'s sightseeing road route in Step 4 to calculate actual leg-by-leg transport costs.`}
                      </span>
                      {ct.availableHours > 0 && onFocusCitySightseeing && (
                        <button
                          type="button"
                          onClick={() => onFocusCitySightseeing(ct.stopId)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] cursor-pointer"
                        >
                          <Navigation className="w-3 h-3" aria-hidden="true" />
                          Optimize Route
                        </button>
                      )}
                    </div>
                  )}

                  <p className="text-[10px] text-[#64748B] flex items-center gap-1">
                    <Route className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{ct.assumptionNote} (Min leg fare: {formatINR(ct.minFare)})</span>
                  </p>

                  {ct.warnings?.map((w) => (
                    <p
                      key={w}
                      className="text-[11px] font-semibold text-[#B45309] flex items-start gap-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
