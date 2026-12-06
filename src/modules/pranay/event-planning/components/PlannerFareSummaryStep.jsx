/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  RotateCcw,
  Tag,
  TrendingDown,
  User,
  Users,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
} from '../../../../design-system';
import { formatINRPrecise } from '../predictionContext';
import {
  DISCOUNT_SCOPE_OPTIONS,
  DISCOUNT_TYPE_OPTIONS,
} from '../fareSummaryUtils';

export default function PlannerFareSummaryStep({
  fareIntelligence,
  manualFareInput,
  onChangeManualFareInput,
  useManualFareOverride,
  onToggleManualFareOverride,
  discountType,
  onChangeDiscountType,
  discountScope,
  onChangeDiscountScope,
  discountValueInput,
  onChangeDiscountValueInput,
  discountLabelInput,
  onChangeDiscountLabelInput,
  additionalChargesInput = '',
  onChangeAdditionalChargesInput,
  additionalChargesLabelInput = '',
  onChangeAdditionalChargesLabelInput,
  onResetDiscount,
  onBackToStep2,
  onInspectNextStep,
  submittingEvent = false,
}) {
  const {
    passengerCount,
    hasCatBoostPrediction,
    originalCatBoostFare,
    usingManualFare,
    hasValidBaseFare,
    activeFarePerPassenger,
    estimatedTotalGroupFare,
    manualFareValidation,
    discountConfiguration,
    hasActiveDiscount,
    appliedDiscountTotal,
    effectiveDiscountPercentage,
    additionalChargesAmount = 0,
    additionalChargesValidation = { isValid: true, error: '' },
    finalEstimatedTotal,
  } = fareIntelligence;

  return (
    <div className="space-y-6">
      <Card
        title="Fare Summary"
        subtitle="Review fare per passenger, apply discounts or optional trip charges, and verify the estimated total"
        action={
          <Badge variant={hasValidBaseFare ? 'info' : 'neutral'} size="sm">
            {passengerCount} {passengerCount === 1 ? 'Passenger' : 'Passengers'}
          </Badge>
        }
      >
        <div className="space-y-6">
          {/* Core 5 Financial Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Predicted Fare / Pax
                </span>
                <User className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              </div>
              <p className="text-lg font-bold text-[#172033] tabular-nums">
                {hasValidBaseFare ? formatINRPrecise(activeFarePerPassenger) : 'Not set'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Passenger Count
                </span>
                <Users className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              </div>
              <p className="text-lg font-bold text-[#172033] tabular-nums">
                {passengerCount} {passengerCount === 1 ? 'Ticket' : 'Tickets'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Estimated Group Fare
              </span>
              <p className="text-lg font-bold text-[#172033] tabular-nums">
                {hasValidBaseFare ? formatINRPrecise(estimatedTotalGroupFare) : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Applicable Discount
                </span>
                <TrendingDown className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
              </div>
              <p
                className={`text-lg font-bold tabular-nums ${
                  hasActiveDiscount ? 'text-[#16A34A]' : 'text-[#64748B]'
                }`}
              >
                {hasActiveDiscount
                  ? `- ${formatINRPrecise(appliedDiscountTotal)}`
                  : formatINRPrecise(0)}
              </p>
              {hasActiveDiscount && (
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {effectiveDiscountPercentage}% off
                </span>
              )}
            </div>

            <div className="rounded-xl border-2 border-[#2563EB] bg-[#EFF6FF]/60 p-4 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#142B4A]">
                  Final Estimated Fare
                </span>
                <Calculator className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              </div>
              <p className="text-lg font-extrabold text-[#142B4A] tabular-nums">
                {hasValidBaseFare ? formatINRPrecise(finalEstimatedTotal) : '—'}
              </p>
            </div>
          </div>

          {/* Base Fare Entry (if no predicted fare or manual adjustment requested) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                  Airfare Rate Configuration
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {hasCatBoostPrediction
                    ? `Preserved predicted fare is ${formatINRPrecise(
                        originalCatBoostFare
                      )} per passenger. Optionally switch to a custom per-passenger rate.`
                    : 'Enter a base airfare per passenger in INR.'}
                </p>
              </div>

              {hasCatBoostPrediction && (
                <div className="flex items-center gap-1.5 bg-[#FFFFFF] p-1 rounded-lg border border-[#E2E8F0] shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleManualFareOverride(false)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      !useManualFareOverride
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'text-[#64748B] hover:text-[#172033]'
                    }`}
                  >
                    Predicted ({formatINRPrecise(originalCatBoostFare)})
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleManualFareOverride(true)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      useManualFareOverride
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'text-[#64748B] hover:text-[#172033]'
                    }`}
                  >
                    Manual Fare
                  </button>
                </div>
              )}
            </div>

            {(!hasCatBoostPrediction || useManualFareOverride) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <Input
                  label="Base Fare Per Passenger (₹ INR)"
                  type="number"
                  min="1"
                  step="0.01"
                  value={manualFareInput}
                  error={manualFareValidation.error}
                  onChange={(e) => onChangeManualFareInput(e.target.value)}
                  placeholder="e.g. 5500"
                />
                <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-3 text-xs text-[#475569]">
                  {usingManualFare
                    ? `Using custom fare of ${formatINRPrecise(activeFarePerPassenger)} × ${passengerCount} passenger(s).`
                    : 'Enter a valid INR rate to compute estimated totals.'}
                </div>
              </div>
            )}
          </div>

          {/* Discount Configuration */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#172033]">Discount Configuration</h3>
              </div>
              {hasActiveDiscount && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={RotateCcw}
                  onClick={onResetDiscount}
                >
                  Clear Discount
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 items-start">
              <Select
                label="Discount Type"
                value={discountType}
                onChange={(e) => onChangeDiscountType(e.target.value)}
                options={DISCOUNT_TYPE_OPTIONS}
              />
              <Select
                label="Discount Scope"
                value={discountScope}
                disabled={discountType === 'NONE'}
                onChange={(e) => onChangeDiscountScope(e.target.value)}
                options={DISCOUNT_SCOPE_OPTIONS}
              />
              <Input
                label={
                  discountType === 'PERCENTAGE'
                    ? 'Discount Percentage (%)'
                    : 'Discount Amount (₹ INR)'
                }
                type="number"
                min="0"
                max={discountType === 'PERCENTAGE' ? '100' : undefined}
                step="0.01"
                disabled={discountType === 'NONE'}
                value={discountType === 'NONE' ? '0' : discountValueInput}
                error={!discountConfiguration.isValid ? discountConfiguration.error : ''}
                onChange={(e) => onChangeDiscountValueInput(e.target.value)}
              />
              <Input
                label="Discount Note (Optional)"
                disabled={discountType === 'NONE'}
                value={discountType === 'NONE' ? '' : discountLabelInput}
                onChange={(e) => onChangeDiscountLabelInput(e.target.value)}
                placeholder="e.g. Corporate rate"
              />
            </div>
          </div>

          {/* Optional Additional Charges (Default ₹0) */}
          {typeof onChangeAdditionalChargesInput === 'function' && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                  Additional Charges (Optional · Default ₹0.00)
                </h3>
                <Badge variant={additionalChargesAmount > 0 ? 'info' : 'neutral'} size="sm">
                  + {formatINRPrecise(additionalChargesAmount)}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Additional Charges (₹ INR)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={additionalChargesInput}
                  error={!additionalChargesValidation.isValid ? additionalChargesValidation.error : ''}
                  onChange={(e) => onChangeAdditionalChargesInput(e.target.value)}
                  placeholder="0.00"
                />
                <Input
                  label="Charges Note (Optional)"
                  value={additionalChargesLabelInput}
                  onChange={(e) =>
                    onChangeAdditionalChargesLabelInput &&
                    onChangeAdditionalChargesLabelInput(e.target.value)
                  }
                  placeholder="e.g. Excess baggage or coordination fee"
                />
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              icon={ArrowLeft}
              onClick={onBackToStep2}
              disabled={submittingEvent}
            >
              Back to Passengers
            </Button>

            {onInspectNextStep && (
              <Button
                type="button"
                variant="primary"
                iconRight={ArrowRight}
                onClick={onInspectNextStep}
                disabled={submittingEvent}
              >
                Next: Budget Overview
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
