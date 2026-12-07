/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Utensils } from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';
import { FOOD_CATEGORIES } from '../data/cityCostAssumptions';

export default function FoodBudgetSection({
  budgetBreakdown,
  onChangeFoodCategory,
}) {
  if (!budgetBreakdown) return null;

  const {
    foodCategory,
    totalFoodDays,
    totals,
  } = budgetBreakdown;

  return (
    <section
      aria-label="Food Budget Estimator"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDFA] border border-[#99F6E4] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
            <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
            Food &amp; Dining
          </span>
          <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
            Dining Preference ({totalFoodDays} Day{totalFoodDays === 1 ? '' : 's'})
          </h3>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Estimated Food &amp; Dining
          </p>
          <p className="text-lg font-extrabold text-[#0F766E] tabular-nums">
            {formatINR(totals.foodEstimate)}
          </p>
        </div>
      </div>

      <div className="p-5 grid grid-cols-3 gap-2.5">
        {FOOD_CATEGORIES.map((cat) => {
          const active = cat.id === foodCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChangeFoodCategory(cat.id)}
              aria-pressed={active}
              className={`rounded-xl border px-3 py-3 text-center transition-all cursor-pointer ${
                active
                  ? 'border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#99F6E4]'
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
