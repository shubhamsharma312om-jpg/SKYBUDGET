/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  Users,
  Wallet,
  Receipt,
  BarChart3,
  Plane,
  CheckCircle2,
  MinusCircle,
} from 'lucide-react';
import { REPORT_CATEGORIES } from '../reportUtils';

const CATEGORY_ICONS = {
  executive: LayoutDashboard,
  events: Calendar,
  passengers: Users,
  budgets: Wallet,
  expenses: Receipt,
  financial: BarChart3,
  predictions: Plane,
};

export default function ReportCategoryGrid({
  selectedCategoryId,
  onSelectCategory,
  availability = {},
}) {
  return (
    <section aria-label="Report categories" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-[#172033]">Report Categories</h2>
        <p className="text-xs text-[#64748B]">
          Select a category to configure, preview, and export live reports
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {REPORT_CATEGORIES.map((category) => {
          const IconComp = CATEGORY_ICONS[category.id] || LayoutDashboard;
          const isSelected = selectedCategoryId === category.id;
          const status = availability[category.id] || { available: false, label: 'No records' };

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.id)}
              aria-pressed={isSelected}
              className={`text-left rounded-xl border p-4 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8] hover:bg-[#F6F8FC]/60'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'bg-[#F6F8FC] text-[#142B4A] border border-[#E2E8F0]'
                    }`}
                  >
                    <IconComp className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                      status.available ? 'text-[#16A34A]' : 'text-[#64748B]'
                    }`}
                  >
                    {status.available ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <MinusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {status.available ? 'Available' : 'Empty'}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#172033] leading-snug">
                    {category.label}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed line-clamp-2">
                    {category.description}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0]/80 text-xs text-[#64748B] tabular-nums">
                {status.label}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
