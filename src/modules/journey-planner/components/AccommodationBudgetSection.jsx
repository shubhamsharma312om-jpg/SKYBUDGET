/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BedDouble } from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';
import { ACCOMMODATION_CATEGORIES } from '../data/cityCostAssumptions';

export default function AccommodationBudgetSection({
  budgetBreakdown,
  onChangeCategory,
}) {
  if (!budgetBreakdown) return null;

  const {
    accommodationCategory,
    totalNights,
    totals,
  } = budgetBreakdown;

  return (
    <section
      aria-label="Accommodation Budget Estimator"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
            <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
            Accommodation
          </span>
          <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
            Stay Preference ({totalNights} Night{totalNights === 1 ? '' : 's'})
          </h3>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Estimated Accommodation
          </p>
          <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
            {formatINR(totals.accommodationEstimate)}
          </p>
        </div>
      </div>

      <div className="p-5 grid grid-cols-3 gap-2.5">
        {ACCOMMODATION_CATEGORIES.map((cat) => {
          const active = cat.id === accommodationCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChangeCategory(cat.id)}
              aria-pressed={active}
              className={`rounded-xl border px-3 py-3 text-center transition-all cursor-pointer ${
                active
                  ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#BFDBFE]'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
              }`}
            >
              <p className="text-xs sm:text-sm font-extrabold text-[#142B4A]">{cat.label}</p>
              <p className="text-[10px] font-semibold text-[#64748B] mt-0.5">
                {cat.shortTag || cat.subtitle || (active ? 'Selected' : 'Select')}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
