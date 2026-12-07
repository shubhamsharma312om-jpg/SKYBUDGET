/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  Info,
  RotateCcw,
  Utensils,
} from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';
import {
  BASELINE_MEALS_PER_DAY,
  FOOD_CATEGORIES,
  MEALS_PER_DAY_OPTIONS,
} from '../data/cityCostAssumptions';

export default function FoodBudgetSection({
  budgetBreakdown,
  onChangeFoodCategory,
  onChangeMealsPerDay,
  onUpdateCityOverride,
  onResetCityField,
}) {
  if (!budgetBreakdown) return null;

  const {
    travellers,
    foodCategory,
    mealsPerDay,
    totalFoodDays,
    cityBudgets,
    totals,
  } = budgetBreakdown;

  return (
    <section
      aria-label="Food Budget Estimator"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDFA] border border-[#99F6E4] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
              <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
              Food &amp; Dining Budget Estimator
            </span>
            <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
              Indicative Meal Planning Assumptions (No Live Restaurant Bookings)
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            Per-Traveller Meals &amp; Daily Dining Estimate
          </h3>
          <p className="text-xs text-[#64748B]">
            Formula: Food Cost = Estimated Cost Per Person Per Day &times; {travellers} Traveller{travellers > 1 ? 's' : ''} &times; Food Days.
          </p>
        </div>

        <div className="rounded-xl bg-[#FFFFFF] border border-[#99F6E4] px-4 py-2 text-right shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Estimated Food Total ({totalFoodDays} Food Day{totalFoodDays === 1 ? '' : 's'})
          </p>
          <p className="text-lg font-extrabold text-[#0F766E] tabular-nums">
            {formatINR(totals.foodEstimate)}
          </p>
        </div>
      </div>

      {/* Category Switcher + Meals Per Day Selector */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {FOOD_CATEGORIES.map((cat) => {
            const active = cat.id === foodCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onChangeFoodCategory(cat.id)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[#0F766E] bg-[#F0FDFA] ring-2 ring-[#99F6E4]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#142B4A] flex items-center gap-1.5">
                    <Utensils
                      className="w-4 h-4"
                      style={{ color: cat.badgeColor }}
                      aria-hidden="true"
                    />
                    {cat.label} Dining
                  </span>
                  {active && (
                    <span className="rounded-full bg-[#0F766E] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                      Selected
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#115E59] mt-1">{cat.subtitle}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{cat.description}</p>
              </button>
            );
          })}
        </div>

        {/* Meals Per Day Disclosure Bar */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#475569]">
            <Info className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#142B4A]">
                Meals Per Day: {mealsPerDay} Meal{mealsPerDay > 1 ? 's' : ''}/Day &middot; Travellers: {travellers}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Default city daily rates assume {BASELINE_MEALS_PER_DAY} meals/day and scale proportionally ({mealsPerDay}/{BASELINE_MEALS_PER_DAY}). Manual per-city daily rates override automatic meal scaling cleanly.
              </p>
            </div>
          </div>

          <label className="shrink-0 flex items-center gap-2 text-xs font-bold text-[#142B4A]">
            <span>Meals / Day:</span>
            <select
              value={mealsPerDay}
              onChange={(e) => onChangeMealsPerDay(Number(e.target.value))}
              aria-label="Meals per day"
              className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A]"
            >
              {MEALS_PER_DAY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* City-Wise Food Cards */}
      <div className="p-5">
        {cityBudgets.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Add cities to your journey sequence to calculate food budget estimates.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cityBudgets.map((cb) => {
              const fd = cb.food;
              return (
                <div
                  key={cb.stopId}
                  className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                        Stop #{cb.sequenceIndex} · {fd.category} dining
                      </span>
                      <h4 className="text-sm font-extrabold text-[#142B4A]">
                        {cb.cityName} ({cb.cityCode})
                      </h4>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        City Food Estimate
                      </p>
                      <p className="text-base font-extrabold text-[#0F766E] tabular-nums">
                        {formatINR(fd.subtotal)}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#475569]">{fd.foodDaysBasisLabel}</p>

                  {/* Editable Food Days + Rate Per Person Per Day */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`food-days-${cb.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          Food Days
                        </label>
                        {fd.hasManualFoodDays && (
                          <button
                            type="button"
                            onClick={() => onResetCityField(cb.stopId, 'foodDays')}
                            className="text-[10px] font-bold text-[#0F766E] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Auto
                          </button>
                        )}
                      </div>
                      <input
                        id={`food-days-${cb.stopId}`}
                        type="number"
                        min="0"
                        max="60"
                        step="1"
                        placeholder="0"
                        value={fd.foodDays === null ? '' : fd.foodDays}
                        onChange={(e) =>
                          onUpdateCityOverride(cb.stopId, 'foodDays', e.target.value)
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`food-rate-${cb.stopId}`}
                          className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                        >
                          ₹ / Person / Day
                        </label>
                        {fd.hasManualRate && (
                          <button
                            type="button"
                            onClick={() =>
                              onResetCityField(cb.stopId, 'foodRatePerPerson')
                            }
                            className="text-[10px] font-bold text-[#0F766E] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            Default
                          </button>
                        )}
                      </div>
                      <input
                        id={`food-rate-${cb.stopId}`}
                        type="number"
                        min="0"
                        step="50"
                        value={fd.ratePerPersonPerDay}
                        onChange={(e) =>
                          onUpdateCityOverride(
                            cb.stopId,
                            'foodRatePerPerson',
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Calculation Formula + Range */}
                  <div className="pt-2 border-t border-[#E2E8F0] space-y-0.5 text-[11px]">
                    <p className="font-semibold text-[#142B4A] tabular-nums">
                      {fd.formulaExplanation} = {formatINR(fd.subtotal)}
                    </p>
                    <p className="text-[#64748B]">
                      Planning range ({fd.mealsPerDay} meal{fd.mealsPerDay > 1 ? 's' : ''}/day):{' '}
                      {formatINR(fd.rangeMin)}–{formatINR(fd.rangeMax)}/person/day
                    </p>
                  </div>

                  {fd.warnings?.map((w) => (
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
