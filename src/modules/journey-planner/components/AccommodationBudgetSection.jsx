/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  BedDouble,
  Building2,
  Info,
  RotateCcw,
  Users,
} from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';
import { ACCOMMODATION_CATEGORIES } from '../data/cityCostAssumptions';

export default function AccommodationBudgetSection({
  budgetBreakdown,
  onChangeCategory,
  onChangeOccupancy,
  onUpdateCityOverride,
  onResetCityField,
}) {
  if (!budgetBreakdown) return null;

  const {
    travellers,
    occupancyPerRoom,
    recommendedRooms,
    accommodationCategory,
    totalNights,
    citiesNeedingNightsInputCount,
    cityBudgets,
    totals,
  } = budgetBreakdown;

  return (
    <section
      aria-label="Accommodation Budget Estimator"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
              <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
              Accommodation Budget Estimator
            </span>
            <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
              Indicative Planning Estimates Only (Not Live Hotel Bookings)
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            City-by-City Stay, Room Count &amp; Lodging Budget
          </h3>
          <p className="text-xs text-[#64748B]">
            Overnight stays are derived automatically from consecutive city dates. Zero-night visits and transits default cleanly to ₹0 lodging.
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#BFDBFE] px-4 py-2 text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Estimated Accommodation Total ({totalNights} Night{totalNights === 1 ? '' : 's'})
          </p>
          <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
            {formatINR(totals.accommodationEstimate)}
          </p>
        </div>
      </div>

      {/* Category Switcher + Occupancy Configuration */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {ACCOMMODATION_CATEGORIES.map((cat) => {
            const active = cat.id === accommodationCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeCategory(cat.id)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#BFDBFE]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#142B4A] flex items-center gap-1.5">
                    <Building2
                      className="w-4 h-4"
                      style={{ color: cat.badgeColor }}
                      aria-hidden="true"
                    />
                    {cat.label}
                  </span>
                  {active && (
                    <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                      Selected
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#1E3A8A] mt-1">{cat.subtitle}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{cat.description}</p>
              </button>
            );
          })}
        </div>

        {/* Occupancy Assumption Bar */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#475569]">
            <Users className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#142B4A]">
                Room Occupancy Assumption: {occupancyPerRoom} Guest{occupancyPerRoom > 1 ? 's' : ''} / Room &rarr;{' '}
                <span className="text-[#2563EB]">
                  {recommendedRooms} Recommended Room{recommendedRooms > 1 ? 's' : ''} for {travellers} Traveller{travellers > 1 ? 's' : ''}
                </span>
              </p>
              <p className="text-[11px] text-[#64748B]">
                Hotel room policies (maximum guests, children &amp; extra beds) differ by property. Adjust occupancy or override rooms per city below.
              </p>
            </div>
          </div>

          <label className="shrink-0 flex items-center gap-2 text-xs font-bold text-[#142B4A]">
            <span>Max Occupancy / Room:</span>
            <select
              value={occupancyPerRoom}
              onChange={(e) => onChangeOccupancy(Number(e.target.value))}
              aria-label="Maximum occupancy per room"
              className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A]"
            >
              {[1, 2, 3, 4].map((occ) => (
                <option key={occ} value={occ}>
                  {occ} {occ === 1 ? 'Guest' : 'Guests'} / Room
                </option>
              ))}
            </select>
          </label>
        </div>

        {citiesNeedingNightsInputCount > 0 && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {citiesNeedingNightsInputCount} city stop(s) do not have complete arrival/departure dates to calculate overnight stays automatically. Enter the number of nights manually on those city cards or update dates in Step 1.
            </span>
          </div>
        )}
      </div>

      {/* City-Wise Accommodation Cards */}
      <div className="p-5">
        {cityBudgets.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Add cities to your journey sequence to calculate accommodation estimates.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cityBudgets.map((cb) => {
              const acc = cb.accommodation;
              return (
                <div
                  key={cb.stopId}
                  className={`rounded-xl border p-4 space-y-3 ${
                    acc.needsManualNights
                      ? 'border-[#FDE68A] bg-[#FFFBEB]/50'
                      : acc.calcNights === 0
                        ? 'border-[#E2E8F0] bg-[#F8FAFC]'
                        : 'border-[#CBD5E1] bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        Stop #{cb.sequenceIndex} · {acc.category} tier
                      </span>
                      <h4 className="text-sm font-extrabold text-[#142B4A]">
                        {cb.cityName} ({cb.cityCode})
                      </h4>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        City Lodging Estimate
                      </p>
                      <p className="text-base font-extrabold text-[#142B4A] tabular-nums">
                        {formatINR(acc.subtotal)}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#475569] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                    <span>{acc.nightsBasisLabel}</span>
                  </p>

                  {/* Editable Inputs Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`acc-nights-${cb.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          Nights
                        </label>
                        {acc.hasManualNights && (
                          <button
                            type="button"
                            onClick={() => onResetCityField(cb.stopId, 'nights')}
                            title="Reset to date-derived nights"
                            className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Auto
                          </button>
                        )}
                      </div>
                      <input
                        id={`acc-nights-${cb.stopId}`}
                        type="number"
                        min="0"
                        max="60"
                        step="1"
                        placeholder={acc.needsManualNights ? 'Enter' : '0'}
                        value={acc.nights === null ? '' : acc.nights}
                        onChange={(e) =>
                          onUpdateCityOverride(cb.stopId, 'nights', e.target.value)
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`acc-rooms-${cb.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          Rooms
                        </label>
                        {acc.hasManualRooms && (
                          <button
                            type="button"
                            onClick={() => onResetCityField(cb.stopId, 'rooms')}
                            title="Reset to occupancy-recommended rooms"
                            className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Auto
                          </button>
                        )}
                      </div>
                      <input
                        id={`acc-rooms-${cb.stopId}`}
                        type="number"
                        min="0"
                        max="20"
                        step="1"
                        value={acc.rooms}
                        onChange={(e) =>
                          onUpdateCityOverride(cb.stopId, 'rooms', e.target.value)
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`acc-rate-${cb.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          ₹ / Room / Night
                        </label>
                        {acc.hasManualRate && (
                          <button
                            type="button"
                            onClick={() => onResetCityField(cb.stopId, 'roomRate')}
                            title="Reset to city default rate"
                            className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Default
                          </button>
                        )}
                      </div>
                      <input
                        id={`acc-rate-${cb.stopId}`}
                        type="number"
                        min="0"
                        step="100"
                        value={acc.ratePerRoomPerNight}
                        onChange={(e) =>
                          onUpdateCityOverride(cb.stopId, 'roomRate', e.target.value)
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Range Disclosure + Formula Caption */}
                  <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span>
                      Planning range: {formatINR(acc.rangeMin)}–{formatINR(acc.rangeMax)}/night
                    </span>
                    <span className="font-semibold text-[#142B4A] tabular-nums">
                      {acc.calcNights}n &times; {acc.rooms}r &times; {formatINR(acc.ratePerRoomPerNight)}
                    </span>
                  </div>

                  {acc.warnings?.map((w) => (
                    <p
                      key={w}
                      className="text-[11px] font-semibold text-[#BE123C] flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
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
