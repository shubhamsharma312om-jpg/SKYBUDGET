/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Calendar,
  Users,
  Calculator,
  Wallet,
  FileCheck2,
  CheckCircle2,
} from 'lucide-react';
import { PLANNER_STEPS } from '../predictionContext';

const STEP_ICONS = {
  1: Calendar,
  2: Users,
  3: Calculator,
  4: Wallet,
  5: FileCheck2,
};

export default function PlannerStepper({
  activeStepId,
  onSelectStep,
  stepOneReady = false,
  stepTwoReady = false,
  stepThreeReady = false,
  stepFourReady = false,
  stepFiveCompleted = false,
  selectedPassengerCount = 0,
  formattedFinalFare = '',
  formattedTotalBudget = '',
}) {
  return (
    <nav
      aria-label="Event Planner sections"
      className="bg-gradient-to-b from-[#FFFFFF] to-[#FCFBF8] rounded-2xl border border-[#DFD8CA] p-3.5 shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)]"
    >
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {PLANNER_STEPS.map((step) => {
          const isCurrent = step.id === activeStepId;
          const isCompleted =
            (step.id === 1 && stepOneReady && activeStepId !== 1) ||
            (step.id === 2 && stepTwoReady && activeStepId !== 2) ||
            (step.id === 3 && stepThreeReady && activeStepId !== 3) ||
            (step.id === 4 && stepFourReady && activeStepId !== 4) ||
            (step.id === 5 && stepFiveCompleted);
          const SectionIcon = STEP_ICONS[step.id] || Calendar;

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`w-full h-full text-left rounded-xl border px-3.5 py-2.5 transition-all cursor-pointer flex items-start gap-2.5 ${
                  isCurrent
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#142B4A] shadow-xs'
                    : 'border-[#DFD8CA] bg-[#FFFFFF] text-[#142B4A] hover:bg-[#FAF7EF] hover:border-[#C9C0AE]'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5 ${
                    isCurrent
                      ? 'bg-[#2563EB] text-[#FFFFFF]'
                      : isCompleted
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : 'bg-[#F1F5F9] text-[#142B4A]'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <SectionIcon className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <span
                    className={`text-xs font-bold tracking-tight leading-tight block ${
                      isCurrent ? 'text-[#142B4A]' : 'text-[#172033]'
                    }`}
                  >
                    {step.label}
                  </span>
                  <p className="text-[11px] text-[#64748B] truncate mt-0.5 tabular-nums">
                    {step.id === 1
                      ? stepOneReady
                        ? 'Itinerary ready'
                        : 'Configure details'
                      : step.id === 2
                      ? selectedPassengerCount > 0
                        ? `${selectedPassengerCount} assigned`
                        : 'Manage roster & seats'
                      : step.id === 3
                      ? formattedFinalFare
                        ? `Est: ${formattedFinalFare}`
                        : 'Airfare & discounts'
                      : step.id === 4
                      ? formattedTotalBudget
                        ? `Budget: ${formattedTotalBudget}`
                        : 'Budget allocations'
                      : stepFiveCompleted
                      ? 'Saved & Receipt Ready'
                      : 'Status & Receipt'}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
