/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  PieChart,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Notification,
} from '../../../../design-system';
import { formatINRPrecise } from '../predictionContext';
import { roundINR } from '../fareSummaryUtils';

export default function PlannerBudgetOverviewStep({
  eventDetails,
  budgetIntelligence,
  totalEventBudgetInput,
  onChangeTotalEventBudgetInput,
  budgetNameInput,
  onChangeBudgetNameInput,
  onChangeCategoryAllocation,
  onSyncAirfareFromStep3,
  onAlignTotalBudgetToPlanned,
  onAlignTotalBudgetWithBuffer,
  onResetBudgetAllocations,
  confirmOverAllocation,
  onToggleConfirmOverAllocation,
  onBackToStep3,
  onProceedToStep5,
}) {
  const {
    isGroup,
    passengerCount,
    totalEstimatedAirfareBeforeDiscount,
    totalApplicableDiscounts,
    finalEstimatedAirfare,
    airfareAllocation,
    additionalPlannedExpenses,
    totalAllocatedEventBudget,
    totalPlannedExpenditure,
    remainingBudget,
    budgetUtilizationPct,
    hasConfiguredBudget,
    budgetMissingOrZero,
    isOverAllocated,
    overAllocationBlocked,
    isBudgetStepValid,
    fieldErrors,
    statusLabel,
    statusVariant,
    alerts,
    categoryBreakdownRows,
  } = budgetIntelligence;

  const progressWidthPct = hasConfiguredBudget
    ? Math.min(100, Math.max(0, budgetUtilizationPct))
    : 0;

  return (
    <div className="space-y-6">
      <Card
        title="Budget Overview"
        subtitle="Manage event budget cap, category allocations, and estimated balance"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isGroup ? 'info' : 'navy'} size="sm">
              {passengerCount} {passengerCount === 1 ? 'Passenger' : 'Passengers'}
            </Badge>
            <Badge variant={statusVariant} size="sm" dot={hasConfiguredBudget}>
              {statusLabel}
            </Badge>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Compact Core Financial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                Total Estimated Airfare
              </span>
              <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                {formatINRPrecise(totalEstimatedAirfareBeforeDiscount)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                Discounts
              </span>
              <p
                className={`text-lg font-bold mt-1 tabular-nums ${
                  totalApplicableDiscounts > 0 ? 'text-[#16A34A]' : 'text-[#64748B]'
                }`}
              >
                {totalApplicableDiscounts > 0
                  ? `- ${formatINRPrecise(totalApplicableDiscounts)}`
                  : formatINRPrecise(0)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                Additional Budget Allocations
              </span>
              <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                {formatINRPrecise(additionalPlannedExpenses)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                Other Expenses (Category Sum)
              </span>
              <p className="text-lg font-bold text-[#142B4A] mt-1 tabular-nums">
                {formatINRPrecise(totalPlannedExpenditure)}
              </p>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                Airfare ({formatINRPrecise(airfareAllocation)}) + Other (
                {formatINRPrecise(additionalPlannedExpenses)})
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] block">
                Total Estimated Event Budget
              </span>
              <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                {formatINRPrecise(totalAllocatedEventBudget)}
              </p>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                isOverAllocated
                  ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF]/60'
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#142B4A] block">
                Remaining Budget
              </span>
              <p
                className={`text-lg font-extrabold mt-1 tabular-nums ${
                  remainingBudget < 0
                    ? 'text-[#DC2626]'
                    : remainingBudget > 0
                    ? 'text-[#16A34A]'
                    : 'text-[#172033]'
                }`}
              >
                {formatINRPrecise(remainingBudget)}
              </p>
            </div>
          </div>

          {/* Concise Utilization Progress */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#172033] inline-flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Budget Utilization
              </span>
              <span className="font-semibold text-[#142B4A] tabular-nums">
                {formatINRPrecise(totalPlannedExpenditure)} of{' '}
                {formatINRPrecise(totalAllocatedEventBudget)} (
                {hasConfiguredBudget ? `${budgetUtilizationPct.toFixed(1)}%` : '0.0%'})
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  budgetUtilizationPct > 100
                    ? 'bg-[#DC2626]'
                    : budgetUtilizationPct >= 75
                    ? 'bg-[#D97706]'
                    : 'bg-[#16A34A]'
                }`}
                style={{ width: `${progressWidthPct}%` }}
              />
            </div>
          </div>

          {/* Budget Cap & Category Allocations */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#172033]">
                  Event Budget &amp; Category Allocations
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={onSyncAirfareFromStep3}
                >
                  Sync Airfare ({formatINRPrecise(finalEstimatedAirfare)})
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onAlignTotalBudgetToPlanned(totalPlannedExpenditure)}
                  disabled={totalPlannedExpenditure <= 0}
                >
                  Match Planned ({formatINRPrecise(totalPlannedExpenditure)})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onAlignTotalBudgetWithBuffer(roundINR(totalPlannedExpenditure * 1.15))
                  }
                  disabled={totalPlannedExpenditure <= 0}
                >
                  +15% Buffer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={RotateCcw}
                  onClick={onResetBudgetAllocations}
                >
                  Reset
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF7EF] p-4 rounded-xl border border-[#DFD8CA]">
              <Input
                label="Overall Event Budget (₹ INR)"
                required
                type="number"
                min="1"
                step="0.01"
                value={totalEventBudgetInput}
                error={fieldErrors.totalEventBudget || ''}
                helperText="Required (> ₹0.00). Accounts for predicted airfare plus accommodation, meals, transfers, and other event expenses."
                onChange={(e) => onChangeTotalEventBudgetInput(e.target.value)}
                placeholder="e.g. 25000"
              />

              <Input
                label="Budget Name (Optional)"
                value={budgetNameInput}
                onChange={(e) => onChangeBudgetNameInput(e.target.value)}
                placeholder={`${eventDetails.resolvedEventName || 'Event'} — Budget`}
              />
            </div>

            {budgetMissingOrZero && (
              <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  A valid positive <strong>Overall Event Budget</strong> (&gt; ₹0.00) is required to finalize this event plan. Note that predicted airfare ({formatINRPrecise(finalEstimatedAirfare)}) is included as a component of overall event expenses, alongside lodging, food, and local transfers.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {categoryBreakdownRows.map((cat) => (
                <div
                  key={cat.key}
                  className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1.5"
                >
                  <Input
                    label={`${cat.label} (₹)`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={cat.rawInput}
                    error={cat.error}
                    onChange={(e) => onChangeCategoryAllocation(cat.key, e.target.value)}
                    placeholder="0.00"
                  />
                  <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                    <span>{formatINRPrecise(cat.perPassengerAmount)} / pax</span>
                    <span>{cat.pctOfPlanned.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>

            {alerts.length > 0 && (
              <div className="space-y-2">
                {alerts.slice(0, 2).map((alert) => (
                  <Notification
                    key={alert.id}
                    variant={alert.severity}
                    title={alert.title}
                    message={alert.message}
                  />
                ))}
              </div>
            )}

            {isOverAllocated && (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 space-y-2.5 text-xs text-[#7F1D1D]">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-semibold">
                    Category allocations ({formatINRPrecise(totalPlannedExpenditure)}) exceed your
                    Event Budget ({formatINRPrecise(totalAllocatedEventBudget)}). Adjust amounts or
                    confirm below to proceed.
                  </p>
                </div>

                <label className="flex items-center gap-2 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={confirmOverAllocation}
                    onChange={(e) => onToggleConfirmOverAllocation(e.target.checked)}
                    className="w-4 h-4 rounded border-[#DC2626] text-[#DC2626]"
                  />
                  <span>Confirm proceeding with over-allocated budget plan</span>
                </label>
              </div>
            )}
          </div>

          {/* Concise Category Summary Table */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
              <PieChart className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              Category Allocation Summary
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#142B4A] font-semibold text-[11px]">
                    <th className="py-2 px-2.5">Category</th>
                    <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                    <th className="py-2 px-2.5 text-right">Per Pax</th>
                    <th className="py-2 px-2.5 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {categoryBreakdownRows.map((row) => (
                    <tr key={row.key}>
                      <td className="py-1.5 px-2.5 font-medium text-[#172033]">{row.label}</td>
                      <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                        {formatINRPrecise(row.amount)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right text-[#64748B] tabular-nums">
                        {formatINRPrecise(row.perPassengerAmount)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right text-[#2563EB] font-semibold tabular-nums">
                        {row.pctOfPlanned.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              icon={ArrowLeft}
              onClick={onBackToStep3}
            >
              Back to Fare Summary
            </Button>

            <Button
              type="button"
              variant="primary"
              iconRight={ArrowRight}
              onClick={onProceedToStep5}
              disabled={!isBudgetStepValid}
            >
              Next: Payment &amp; Receipt
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
