/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BedDouble, Layers, Utensils } from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';

export default function CityBudgetBreakdownSection({ budgetBreakdown }) {
  if (!budgetBreakdown || !budgetBreakdown.cityBudgets?.length) {
    return null;
  }

  const { cityBudgets, totals } = budgetBreakdown;
  const maxCitySpend = Math.max(
    1,
    ...cityBudgets.map((cb) => cb.combinedSubtotal || 0)
  );

  return (
    <section
      aria-label="City-Wise Accommodation and Food Breakdown"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D28D9]">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            City-Wise Hospitality Comparison
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A] mt-1">
            City-by-City Lodging + Dining Budget Breakdown
          </h3>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Combined Stay &amp; Food Estimate
          </p>
          <p className="text-base font-extrabold text-[#142B4A] tabular-nums">
            {formatINR(totals.hospitalityEstimate)}
          </p>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cityBudgets.map((cb) => {
          const sharePct =
            cb.combinedSubtotal > 0
              ? Math.max(6, Math.round((cb.combinedSubtotal / maxCitySpend) * 100))
              : 0;
          const accShare =
            cb.combinedSubtotal > 0
              ? Math.round((cb.accommodation.subtotal / cb.combinedSubtotal) * 100)
              : 0;

          return (
            <div
              key={cb.stopId}
              className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Stop #{cb.sequenceIndex}
                    </span>
                    <h4 className="text-sm font-extrabold text-[#142B4A]">
                      {cb.cityName} ({cb.cityCode})
                    </h4>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      City Subtotal
                    </p>
                    <p className="text-base font-extrabold text-[#142B4A] tabular-nums">
                      {formatINR(cb.combinedSubtotal)}
                    </p>
                  </div>
                </div>

                {/* Accommodation Details */}
                <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-[#142B4A]">
                    <span className="inline-flex items-center gap-1.5 text-[#2563EB]">
                      <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
                      Accommodation
                    </span>
                    <span className="tabular-nums">{formatINR(cb.accommodation.subtotal)}</span>
                  </div>
                  <p className="text-[11px] text-[#64748B] tabular-nums">
                    {cb.accommodation.calcNights} night(s) &middot; {cb.accommodation.rooms} room(s) &middot;{' '}
                    {formatINR(cb.accommodation.ratePerRoomPerNight)}/night
                  </p>
                </div>

                {/* Food Details */}
                <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-[#142B4A]">
                    <span className="inline-flex items-center gap-1.5 text-[#0F766E]">
                      <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                      Food &amp; Dining
                    </span>
                    <span className="tabular-nums">{formatINR(cb.food.subtotal)}</span>
                  </div>
                  <p className="text-[11px] text-[#64748B] tabular-nums">
                    {cb.food.travellers} pax &middot; {cb.food.calcFoodDays} day(s) &middot;{' '}
                    {cb.food.mealsPerDay} meals/day &middot; {formatINR(cb.food.ratePerPersonPerDay)}/day
                  </p>
                </div>
              </div>

              {/* Relative Comparison Bar */}
              <div className="space-y-1">
                <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden flex">
                  {sharePct > 0 && (
                    <>
                      <div
                        className="h-full bg-[#2563EB]"
                        style={{ width: `${Math.round((sharePct * accShare) / 100)}%` }}
                        title="Accommodation share"
                      />
                      <div
                        className="h-full bg-[#0F766E]"
                        style={{
                          width: `${Math.max(0, sharePct - Math.round((sharePct * accShare) / 100))}%`,
                        }}
                        title="Food share"
                      />
                    </>
                  )}
                </div>
                <p className="text-[10px] text-[#64748B] flex justify-between">
                  <span>Stay vs Dining Split</span>
                  <span>
                    {accShare}% Lodging · {cb.combinedSubtotal > 0 ? 100 - accShare : 0}% Food
                  </span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
