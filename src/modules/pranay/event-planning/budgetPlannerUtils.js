/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { roundINR } from './fareSummaryUtils';
import { formatINRPrecise } from './predictionContext';

export const BUDGET_ALLOCATION_CATEGORIES = [
  {
    key: 'airfare',
    label: 'Airfare Allocation',
    description: 'Planned airfare allocation (defaults to Step 3 Final Estimated Airfare).',
  },
  {
    key: 'accommodation',
    label: 'Accommodation Allocation',
    description: 'Hotels, guest houses, and lodging for the event duration.',
  },
  {
    key: 'food',
    label: 'Food & Dining Allocation',
    description: 'Meals, catering, and daily per-diem allowances.',
  },
  {
    key: 'local_transport',
    label: 'Local Transportation Allocation',
    description: 'Airport transfers, cabs, rail, and local transit.',
  },
  {
    key: 'visa_documentation',
    label: 'Visa & Documentation Allocation',
    description: 'Permits, registration fees, and travel documentation.',
  },
  {
    key: 'travel_insurance',
    label: 'Travel Insurance Allocation',
    description: 'Trip protection and medical coverage.',
  },
  {
    key: 'other_expenses',
    label: 'Other Planned Expenses Allocation',
    description: 'Miscellaneous event or contingency allowances.',
  },
];

export function createEmptyCategoryAllocations() {
  return {
    airfare: '',
    accommodation: '',
    food: '',
    local_transport: '',
    visa_documentation: '',
    travel_insurance: '',
    other_expenses: '',
  };
}

/**
 * Validates a single non-negative INR budget field input.
 */
export function validateNonNegativeINRField(rawVal, fieldLabel = 'Amount') {
  const trimmed = String(rawVal ?? '').trim();
  if (trimmed === '') {
    return {
      isEmpty: true,
      isValid: true,
      numericValue: 0,
      error: '',
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: 0,
      error: `${fieldLabel} must be a valid numeric INR amount.`,
    };
  }

  if (parsed < 0) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: 0,
      error: `${fieldLabel} cannot be negative.`,
    };
  }

  if (parsed > 999999999.99) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: 0,
      error: `${fieldLabel} cannot exceed ₹99,99,99,999.99.`,
    };
  }

  return {
    isEmpty: false,
    isValid: true,
    numericValue: roundINR(parsed),
    error: '',
  };
}

/**
 * Pure calculation and alert evaluation engine for Phase 19 Step 4 — Budget Overview.
 * Strictly evaluates planning categories without creating actual expenses or persistent notifications.
 */
export function computeEventBudgetIntelligence({
  travelType = 'INDIVIDUAL',
  selectedPassengers = [],
  fareIntelligence = null,
  totalEventBudgetInput = '',
  categoryInputs = {},
  airfareManuallyEdited = false,
  confirmOverAllocation = false,
  budgetNameInput = '',
}) {
  const isGroup = travelType === 'GROUP';
  const passengerCount =
    fareIntelligence?.passengerCount ||
    (isGroup ? Math.max(selectedPassengers.length, 1) : 1);

  const totalEstimatedAirfareBeforeDiscount =
    fareIntelligence?.hasValidBaseFare && fareIntelligence.estimatedTotalGroupFare !== null
      ? roundINR(fareIntelligence.estimatedTotalGroupFare)
      : 0;

  const totalApplicableDiscounts =
    fareIntelligence?.hasValidBaseFare && fareIntelligence.appliedDiscountTotal !== null
      ? roundINR(fareIntelligence.appliedDiscountTotal)
      : 0;

  const finalEstimatedAirfare =
    fareIntelligence?.hasValidBaseFare && fareIntelligence.finalEstimatedTotal !== null
      ? roundINR(fareIntelligence.finalEstimatedTotal)
      : 0;

  // Validate total event budget input
  const totalBudgetValidation = validateNonNegativeINRField(
    totalEventBudgetInput,
    'Total Event Budget'
  );

  // Resolve and validate all 7 planning categories
  const effectiveAirfareInput =
    !airfareManuallyEdited && String(categoryInputs?.airfare ?? '').trim() === ''
      ? finalEstimatedAirfare > 0
        ? String(finalEstimatedAirfare)
        : ''
      : String(categoryInputs?.airfare ?? '');

  const rawMap = {
    airfare: effectiveAirfareInput,
    accommodation: String(categoryInputs?.accommodation ?? ''),
    food: String(categoryInputs?.food ?? ''),
    local_transport: String(categoryInputs?.local_transport ?? ''),
    visa_documentation: String(categoryInputs?.visa_documentation ?? ''),
    travel_insurance: String(categoryInputs?.travel_insurance ?? ''),
    other_expenses: String(categoryInputs?.other_expenses ?? ''),
  };

  const categoryValidations = {};
  const numericAllocations = {};
  const fieldErrors = {};

  if (!totalBudgetValidation.isValid) {
    fieldErrors.totalEventBudget = totalBudgetValidation.error;
  }

  BUDGET_ALLOCATION_CATEGORIES.forEach((cat) => {
    const res = validateNonNegativeINRField(rawMap[cat.key], cat.label);
    categoryValidations[cat.key] = res;
    numericAllocations[cat.key] = res.isValid ? res.numericValue : 0;
    if (!res.isValid) {
      fieldErrors[cat.key] = res.error;
    }
  });

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const airfareAllocation = numericAllocations.airfare;
  const additionalPlannedExpenses = roundINR(
    numericAllocations.accommodation +
      numericAllocations.food +
      numericAllocations.local_transport +
      numericAllocations.visa_documentation +
      numericAllocations.travel_insurance +
      numericAllocations.other_expenses
  );

  const totalPlannedExpenditure = roundINR(airfareAllocation + additionalPlannedExpenses);

  // If the user has not explicitly entered a totalEventBudgetInput, default totalEventBudget to what they typed (0 if empty)
  const totalAllocatedEventBudget = totalBudgetValidation.isValid
    ? totalBudgetValidation.numericValue
    : 0;

  const hasConfiguredBudget = totalAllocatedEventBudget > 0;

  // Core Phase 19 Budget Intelligence Formulas:
  // Remaining Budget = Total Budget - Planned Expenditure
  const remainingBudget = roundINR(totalAllocatedEventBudget - totalPlannedExpenditure);

  // Budget Utilization = (Planned Expenditure / Total Budget) * 100
  const budgetUtilizationPct =
    totalAllocatedEventBudget > 0
      ? roundINR((totalPlannedExpenditure / totalAllocatedEventBudget) * 100)
      : totalPlannedExpenditure > 0
      ? 100
      : 0;

  // Per Passenger Budget = Total Budget / Passenger Count
  const perPassengerAllocatedBudget =
    passengerCount > 0 ? roundINR(totalAllocatedEventBudget / passengerCount) : 0;

  // Planned Cost Per Passenger = Total Planned Expenditure / Passenger Count
  const plannedCostPerPassenger =
    passengerCount > 0 ? roundINR(totalPlannedExpenditure / passengerCount) : 0;

  const remainingBudgetPerPassenger =
    passengerCount > 0 ? roundINR(remainingBudget / passengerCount) : 0;

  const isOverAllocated =
    hasConfiguredBudget && totalPlannedExpenditure > totalAllocatedEventBudget;

  const unallocatedBalance = hasConfiguredBudget
    ? roundINR(totalAllocatedEventBudget - totalPlannedExpenditure)
    : 0;

  // Determine Budget Status Classification with transparent thresholds:
  // - Within Budget: Utilization < 75%
  // - Budget Near Limit: 75% <= Utilization <= 100% (75% warning threshold, 90% critical threshold)
  // - Budget Exceeded: Utilization > 100% (Planned Expenditure > Total Budget)
  let statusKey = 'UNCONFIGURED';
  let statusLabel = 'No Total Budget Configured';
  let statusVariant = 'neutral';
  let thresholdExplanation =
    'Enter a Total Event Budget above (or click "Match Planned Expenditure") to evaluate budget utilization.';

  if (hasConfiguredBudget) {
    if (totalPlannedExpenditure > totalAllocatedEventBudget) {
      statusKey = 'BUDGET_EXCEEDED';
      statusLabel = 'Budget Exceeded';
      statusVariant = 'error';
      thresholdExplanation = `Threshold (> 100%): Total planned expenditure (${formatINRPrecise(
        totalPlannedExpenditure
      )}) exceeds the allocated event budget (${formatINRPrecise(
        totalAllocatedEventBudget
      )}) by ${formatINRPrecise(Math.abs(remainingBudget))}.`;
    } else if (budgetUtilizationPct >= 90) {
      statusKey = 'BUDGET_NEAR_LIMIT';
      statusLabel = 'Budget Near Limit (≥ 90% Critical)';
      statusVariant = 'warning';
      thresholdExplanation = `Threshold (90%–100%): Planned expenditure uses ${budgetUtilizationPct.toFixed(
        1
      )}% of the total event budget, leaving ${formatINRPrecise(remainingBudget)} (${(
        100 - budgetUtilizationPct
      ).toFixed(1)}% buffer).`;
    } else if (budgetUtilizationPct >= 75) {
      statusKey = 'BUDGET_NEAR_LIMIT';
      statusLabel = 'Budget Near Limit (≥ 75% Watch)';
      statusVariant = 'warning';
      thresholdExplanation = `Threshold (75%–89.9%): Planned expenditure has reached ${budgetUtilizationPct.toFixed(
        1
      )}% of the allocated budget, with ${formatINRPrecise(remainingBudget)} remaining.`;
    } else {
      statusKey = 'WITHIN_BUDGET';
      statusLabel = 'Within Budget';
      statusVariant = 'success';
      thresholdExplanation = `Threshold (< 75%): Planned expenditure uses ${budgetUtilizationPct.toFixed(
        1
      )}% of the allocated event budget, maintaining a comfortable ${formatINRPrecise(
        remainingBudget
      )} reserve.`;
    }
  } else if (totalPlannedExpenditure > 0) {
    statusKey = 'PLANNED_WITHOUT_CAP';
    statusLabel = 'Category Allocations Entered (Set Total Budget Cap)';
    statusVariant = 'warning';
    thresholdExplanation = `You have ${formatINRPrecise(
      totalPlannedExpenditure
    )} in planned category allocations but Total Event Budget is ₹0.00. Set a Total Event Budget to track utilization.`;
  }

  // Real-Time Budget Planning Alerts (Section 4)
  const alerts = [];

  if (hasConfiguredBudget && airfareAllocation > totalAllocatedEventBudget) {
    alerts.push({
      id: 'airfare-exceeds-total-budget',
      severity: 'error',
      title: 'Airfare Allocation Exceeds Total Event Budget',
      message: `Planned airfare allocation (${formatINRPrecise(
        airfareAllocation
      )}) alone exceeds the entire event budget (${formatINRPrecise(
        totalAllocatedEventBudget
      )}) by ${formatINRPrecise(airfareAllocation - totalAllocatedEventBudget)}.`,
    });
  }

  if (finalEstimatedAirfare > 0 && airfareAllocation < finalEstimatedAirfare) {
    alerts.push({
      id: 'airfare-underfunded-vs-step3',
      severity: 'warning',
      title: 'Airfare Allocation Lower Than Step 3 Final Estimated Airfare',
      message: `Your Airfare Allocation (${formatINRPrecise(
        airfareAllocation
      )}) is ${formatINRPrecise(
        finalEstimatedAirfare - airfareAllocation
      )} below the Step 3 Final Estimated Airfare (${formatINRPrecise(finalEstimatedAirfare)}).`,
    });
  }

  if (isOverAllocated) {
    alerts.push({
      id: 'planned-exceeds-event-budget',
      severity: 'error',
      title: 'Total Planned Expenditure Exceeds Event Budget',
      message: `Combined category allocations (${formatINRPrecise(
        totalPlannedExpenditure
      )}) exceed the Total Event Budget (${formatINRPrecise(
        totalAllocatedEventBudget
      )}) by ${formatINRPrecise(
        totalPlannedExpenditure - totalAllocatedEventBudget
      )}. Reduce category allocations, raise the Total Event Budget, or explicitly confirm over-allocation below.`,
    });
  } else if (hasConfiguredBudget && budgetUtilizationPct >= 75 && budgetUtilizationPct <= 100) {
    alerts.push({
      id: 'remaining-budget-low',
      severity: 'warning',
      title:
        budgetUtilizationPct >= 90
          ? 'Remaining Budget Is Critically Low (≥ 90% Utilized)'
          : 'Remaining Budget Is Approaching Limit (≥ 75% Utilized)',
      message: `Only ${formatINRPrecise(remainingBudget)} (${(
        100 - budgetUtilizationPct
      ).toFixed(1)}%) of the ${formatINRPrecise(
        totalAllocatedEventBudget
      )} event budget remains unallocated.`,
    });
  }

  if (
    hasConfiguredBudget &&
    totalPlannedExpenditure > 0 &&
    totalPlannedExpenditure < totalAllocatedEventBudget
  ) {
    alerts.push({
      id: 'allocations-differ-from-total',
      severity: 'info',
      title: 'Unallocated Reserve Remaining in Total Budget',
      message: `Sum of category allocations (${formatINRPrecise(
        totalPlannedExpenditure
      )}) leaves an unallocated reserve of ${formatINRPrecise(
        unallocatedBalance
      )} out of the ${formatINRPrecise(totalAllocatedEventBudget)} Total Event Budget.`,
    });
  }

  if (!hasConfiguredBudget && totalPlannedExpenditure > 0) {
    alerts.push({
      id: 'missing-total-budget-cap',
      severity: 'warning',
      title: 'Total Event Budget Cap Not Defined',
      message: `Category allocations total ${formatINRPrecise(
        totalPlannedExpenditure
      )}, but Total Event Budget has not been entered yet. Click "Set Total Budget = Planned Expenditure" to align them automatically.`,
    });
  }

  // Prevent accidental over-allocation unless the user explicitly confirms it
  const overAllocationBlocked = isOverAllocated && !confirmOverAllocation;
  const budgetMissingOrZero = !hasConfiguredBudget || totalAllocatedEventBudget <= 0;

  if (totalBudgetValidation.isValid && budgetMissingOrZero && String(totalEventBudgetInput ?? '').trim() !== '') {
    fieldErrors.totalEventBudget = 'Overall Event Budget must be greater than ₹0.00.';
  }

  const isBudgetStepValid = !hasFieldErrors && !budgetMissingOrZero && !overAllocationBlocked;

  // Build category breakdown rows with percentage of planned expenditure & percentage of total budget
  const categoryBreakdownRows = BUDGET_ALLOCATION_CATEGORIES.map((cat) => {
    const amount = numericAllocations[cat.key] || 0;
    const pctOfPlanned =
      totalPlannedExpenditure > 0 ? roundINR((amount / totalPlannedExpenditure) * 100) : 0;
    const pctOfBudget =
      totalAllocatedEventBudget > 0 ? roundINR((amount / totalAllocatedEventBudget) * 100) : 0;
    const perPassengerAmount = passengerCount > 0 ? roundINR(amount / passengerCount) : 0;

    return {
      ...cat,
      rawInput: rawMap[cat.key],
      amount,
      perPassengerAmount,
      pctOfPlanned,
      pctOfBudget,
      error: fieldErrors[cat.key] || '',
    };
  });

  // Build per-passenger budget allocation rows for Group or Individual display
  const passengerBudgetRows =
    selectedPassengers.length > 0
      ? selectedPassengers.map((p, idx) => ({
          key: `bdg-pax-${p.id || idx}`,
          index: idx + 1,
          passengerCode: p.passenger_code || `#${p.id}`,
          fullName: p.full_name,
          airfareShare: passengerCount > 0 ? roundINR(airfareAllocation / passengerCount) : 0,
          otherPlannedShare:
            passengerCount > 0 ? roundINR(additionalPlannedExpenses / passengerCount) : 0,
          totalPlannedShare: plannedCostPerPassenger,
          allocatedBudgetShare: perPassengerAllocatedBudget,
          remainingShare: remainingBudgetPerPassenger,
        }))
      : [
          {
            key: 'bdg-pax-default-1',
            index: 1,
            passengerCode: isGroup ? 'GROUP-1' : 'TRAVELLER-1',
            fullName: isGroup
              ? 'Baseline 1-Passenger Share (Assign passengers in Step 2)'
              : 'Individual Traveller Budget Share',
            airfareShare: airfareAllocation,
            otherPlannedShare: additionalPlannedExpenses,
            totalPlannedShare: plannedCostPerPassenger,
            allocatedBudgetShare: perPassengerAllocatedBudget,
            remainingShare: remainingBudgetPerPassenger,
          },
        ];

  return {
    isGroup,
    passengerCount,
    budgetName: String(budgetNameInput || '').trim(),
    totalEstimatedAirfareBeforeDiscount,
    totalApplicableDiscounts,
    finalEstimatedAirfare,
    airfareAllocation,
    additionalPlannedExpenses,
    totalAllocatedEventBudget,
    totalPlannedExpenditure,
    remainingBudget,
    budgetUtilizationPct,
    perPassengerAllocatedBudget,
    plannedCostPerPassenger,
    remainingBudgetPerPassenger,
    hasConfiguredBudget,
    budgetMissingOrZero,
    isOverAllocated,
    confirmOverAllocation,
    overAllocationBlocked,
    hasFieldErrors,
    fieldErrors,
    isBudgetStepValid,
    statusKey,
    statusLabel,
    statusVariant,
    thresholdExplanation,
    alerts,
    allocations: numericAllocations,
    categoryBreakdownRows,
    passengerBudgetRows,
  };
}
