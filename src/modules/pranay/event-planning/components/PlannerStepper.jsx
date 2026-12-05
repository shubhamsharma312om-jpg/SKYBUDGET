/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { PLANNER_STEPS } from '../predictionContext';

export default function PlannerStepper({
  activeStepId,
  onSelectStep,
  stepOneReady = false,
}) {
  return (
    <nav
      aria-label="Event Planner workflow steps"
      className="bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] p-4"
    >
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {PLANNER_STEPS.map((step) => {
          const isCurrent = step.id === activeStepId;
          const isAvailable = step.phaseReady;
          const isCompleted = step.id === 1 && stepOneReady && activeStepId !== 1;

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`w-full h-full text-left rounded-lg border px-3.5 py-2.5 transition-colors cursor-pointer flex items-start gap-2.5 ${
                  isCurrent
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#142B4A]'
                    : isAvailable
                    ? 'border-[#E2E8F0] bg-[#FFFFFF] text-[#172033] hover:bg-[#F6F8FC]'
                    : 'border-[#E2E8F0] bg-[#F6F8FC]/60 text-[#64748B] hover:border-[#CBD5E1] hover:bg-[#F6F8FC]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                    isCurrent
                      ? 'bg-[#2563EB] text-[#FFFFFF]'
                      : isCompleted
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : isAvailable
                      ? 'bg-[#142B4A] text-[#FFFFFF]'
                      : 'bg-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    step.id
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Step {step.id}
                    </span>
                    {!isAvailable && (
                      <Lock className="w-3 h-3 text-[#94A3B8] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p
                    className={`text-xs font-semibold truncate mt-0.5 ${
                      isCurrent ? 'text-[#142B4A]' : isAvailable ? 'text-[#172033]' : 'text-[#64748B]'
                    }`}
                  >
                    {step.shortTitle}
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {isAvailable ? 'Active in Phase 16' : 'Next phase'}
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
