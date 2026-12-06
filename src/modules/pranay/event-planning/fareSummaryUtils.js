/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const DISCOUNT_TYPE_OPTIONS = [
  { value: 'NONE', label: 'No Discount Applied' },
  { value: 'PERCENTAGE', label: 'Percentage Discount (%)' },
  { value: 'FIXED_INR', label: 'Fixed Amount Discount (₹ INR)' },
];

export const DISCOUNT_SCOPE_OPTIONS = [
  { value: 'PER_PASSENGER', label: 'Per Passenger' },
  { value: 'ENTIRE_GROUP', label: 'Entire Group / Event Total' },
];

export function roundINR(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Validates optional user-entered manual airfare per passenger.
 */
export function validateManualFareInput(rawInput) {
  const trimmed = String(rawInput ?? '').trim();
  if (trimmed === '') {
    return {
      isEmpty: true,
      isValid: true,
      numericValue: null,
      error: '',
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: null,
      error: 'Enter a valid numeric airfare amount in INR (₹).',
    };
  }

  if (parsed <= 0) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: null,
      error: 'Manual airfare per passenger must be greater than ₹0.00.',
    };
  }

  if (parsed > 2500000) {
    return {
      isEmpty: false,
      isValid: false,
      numericValue: null,
      error: 'Manual airfare per passenger cannot exceed ₹25,00,000.00.',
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
 * Validates user-provided discount configuration against eligible base fare and group total.
 * Strictly prevents negative discounts, discounts > 100%, and discounts exceeding eligible fare.
 */
export function validateDiscountInput({
  discountType = 'NONE',
  discountScope = 'PER_PASSENGER',
  rawDiscountValue = '',
  baseFarePerPassenger = null,
  estimatedTotalGroupFare = null,
}) {
  if (discountType === 'NONE') {
    return {
      isValid: true,
      numericValue: 0,
      error: '',
    };
  }

  const trimmed = String(rawDiscountValue ?? '').trim();
  if (trimmed === '') {
    return {
      isValid: true,
      numericValue: 0,
      error: '',
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return {
      isValid: false,
      numericValue: 0,
      error: 'Enter a valid numeric discount value.',
    };
  }

  if (parsed < 0) {
    return {
      isValid: false,
      numericValue: 0,
      error: 'Discount cannot be negative.',
    };
  }

  if (
    baseFarePerPassenger === null ||
    estimatedTotalGroupFare === null ||
    baseFarePerPassenger <= 0
  ) {
    if (parsed > 0) {
      return {
        isValid: false,
        numericValue: 0,
        error: 'A valid base airfare is required before applying a discount.',
      };
    }
    return {
      isValid: true,
      numericValue: 0,
      error: '',
    };
  }

  if (discountType === 'PERCENTAGE') {
    if (parsed > 100) {
      return {
        isValid: false,
        numericValue: 0,
        error: 'Percentage discount cannot exceed 100% of the eligible fare.',
      };
    }
    return {
      isValid: true,
      numericValue: roundINR(parsed),
      error: '',
    };
  }

  if (discountType === 'FIXED_INR') {
    if (discountScope === 'PER_PASSENGER' && parsed > baseFarePerPassenger) {
      return {
        isValid: false,
        numericValue: 0,
        error: `Per-passenger discount (₹${parsed.toFixed(2)}) cannot exceed the fare per passenger (₹${baseFarePerPassenger.toFixed(2)}).`,
      };
    }
    if (discountScope === 'ENTIRE_GROUP' && parsed > estimatedTotalGroupFare) {
      return {
        isValid: false,
        numericValue: 0,
        error: `Group discount (₹${parsed.toFixed(2)}) cannot exceed the estimated total group fare (₹${estimatedTotalGroupFare.toFixed(2)}).`,
      };
    }
    return {
      isValid: true,
      numericValue: roundINR(parsed),
      error: '',
    };
  }

  return {
    isValid: true,
    numericValue: 0,
    error: '',
  };
}

/**
 * Validates optional user-entered additional trip charges (default ₹0.00).
 */
export function validateAdditionalChargesInput(rawInput) {
  const trimmed = String(rawInput ?? '').trim();
  if (trimmed === '') {
    return { isValid: true, numericValue: 0, error: '' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
    return {
      isValid: false,
      numericValue: 0,
      error: 'Additional expenses must be a valid numeric INR amount.',
    };
  }
  if (parsed < 0) {
    return {
      isValid: false,
      numericValue: 0,
      error: 'Additional expenses cannot be negative.',
    };
  }
  if (parsed > 99999999) {
    return {
      isValid: false,
      numericValue: 0,
      error: 'Additional expenses cannot exceed ₹9,99,99,999.00.',
    };
  }
  return { isValid: true, numericValue: roundINR(parsed), error: '' };
}

/**
 * Pure calculation engine for Phase 18 Step 3 — Fare Summary & Group Fare Intelligence.
 * Never mutates the original CatBoost prediction context.
 */
export function computeFareSummaryIntelligence({
  travelType = 'INDIVIDUAL',
  selectedPassengers = [],
  ticketCount = 1,
  predictionContext = null,
  manualFareInput = '',
  useManualFareOverride = false,
  discountType = 'NONE',
  discountScope = 'PER_PASSENGER',
  discountValueInput = '',
  discountLabelInput = '',
  additionalChargesInput = '',
  additionalChargesLabelInput = '',
}) {
  const isGroup = travelType === 'GROUP';
  const selectedCount = Array.isArray(selectedPassengers) ? selectedPassengers.length : 0;
  const parsedTicketCount = Math.max(1, Math.min(200, Math.floor(Number(ticketCount) || 1)));

  // Individual events always calculate for 1 passenger; Group events use max(ticketCount, selectedCount, 1)
  const passengerCount = isGroup ? Math.max(parsedTicketCount, selectedCount, 1) : 1;

  const hasCatBoostPrediction =
    Boolean(predictionContext) &&
    typeof predictionContext.predicted_price === 'number' &&
    Number.isFinite(predictionContext.predicted_price) &&
    predictionContext.predicted_price > 0;

  const originalCatBoostFare = hasCatBoostPrediction
    ? roundINR(predictionContext.predicted_price)
    : null;

  const manualFareValidation = validateManualFareInput(manualFareInput);

  // Determine active fare source: CatBoost prediction vs User-Entered manual airfare
  const usingManualFare =
    (!hasCatBoostPrediction || useManualFareOverride) &&
    !manualFareValidation.isEmpty &&
    manualFareValidation.isValid &&
    manualFareValidation.numericValue !== null;

  const usingCatBoostFare = hasCatBoostPrediction && !useManualFareOverride;

  const activeFarePerPassenger = usingCatBoostFare
    ? originalCatBoostFare
    : usingManualFare
    ? manualFareValidation.numericValue
    : null;

  const fareSourceType = usingCatBoostFare
    ? 'CATBOOST_PREDICTED'
    : usingManualFare
    ? 'USER_ENTERED'
    : 'NONE';

  const hasValidBaseFare = activeFarePerPassenger !== null && activeFarePerPassenger > 0;

  // Group fare calculation: Estimated group fare = Fare per passenger × Number of passengers
  const estimatedTotalGroupFare = hasValidBaseFare
    ? roundINR(activeFarePerPassenger * passengerCount)
    : null;

  // Original CatBoost unadjusted group total (always preserved for side-by-side comparison when prediction exists)
  const originalCatBoostGroupTotal =
    originalCatBoostFare !== null ? roundINR(originalCatBoostFare * passengerCount) : null;

  // Validate user-provided discount
  const discountValidation = validateDiscountInput({
    discountType,
    discountScope,
    rawDiscountValue: discountValueInput,
    baseFarePerPassenger: activeFarePerPassenger,
    estimatedTotalGroupFare,
  });

  let appliedDiscountTotal = 0;
  let appliedDiscountPerPassenger = 0;

  if (
    hasValidBaseFare &&
    discountValidation.isValid &&
    discountType !== 'NONE' &&
    discountValidation.numericValue > 0
  ) {
    if (discountType === 'PERCENTAGE') {
      const pct = discountValidation.numericValue / 100;
      if (discountScope === 'PER_PASSENGER') {
        appliedDiscountPerPassenger = roundINR(activeFarePerPassenger * pct);
        appliedDiscountTotal = roundINR(appliedDiscountPerPassenger * passengerCount);
      } else {
        appliedDiscountTotal = roundINR(estimatedTotalGroupFare * pct);
        appliedDiscountPerPassenger = roundINR(appliedDiscountTotal / passengerCount);
      }
    } else if (discountType === 'FIXED_INR') {
      if (discountScope === 'PER_PASSENGER') {
        appliedDiscountPerPassenger = roundINR(discountValidation.numericValue);
        appliedDiscountTotal = roundINR(appliedDiscountPerPassenger * passengerCount);
      } else {
        appliedDiscountTotal = roundINR(discountValidation.numericValue);
        appliedDiscountPerPassenger = roundINR(appliedDiscountTotal / passengerCount);
      }
    }

    // Clamp to guarantee final fare is never negative and discount never exceeds eligible total
    if (appliedDiscountTotal > estimatedTotalGroupFare) {
      appliedDiscountTotal = estimatedTotalGroupFare;
      appliedDiscountPerPassenger = roundINR(appliedDiscountTotal / passengerCount);
    }
  }

  const additionalChargesValidation = validateAdditionalChargesInput(additionalChargesInput);
  const additionalChargesAmount = additionalChargesValidation.isValid
    ? additionalChargesValidation.numericValue
    : 0;

  const netAirfareAfterDiscount = hasValidBaseFare
    ? Math.max(0, roundINR(estimatedTotalGroupFare - appliedDiscountTotal))
    : null;

  const finalEstimatedTotal = hasValidBaseFare
    ? Math.max(0, roundINR(netAirfareAfterDiscount + additionalChargesAmount))
    : null;

  const averageFarePerPassenger =
    finalEstimatedTotal !== null ? roundINR(finalEstimatedTotal / passengerCount) : null;

  const effectiveDiscountPercentage =
    hasValidBaseFare && estimatedTotalGroupFare > 0 && appliedDiscountTotal > 0
      ? roundINR((appliedDiscountTotal / estimatedTotalGroupFare) * 100)
      : 0;

  const hasActiveDiscount =
    hasValidBaseFare &&
    discountValidation.isValid &&
    discountType !== 'NONE' &&
    appliedDiscountTotal > 0;

  // Build per-passenger breakdown rows
  const passengerRows =
    selectedCount > 0
      ? selectedPassengers.map((p, idx) => ({
          key: `pax-${p.id || idx}`,
          index: idx + 1,
          passengerId: p.id,
          passengerCode: p.passenger_code || `#${p.id}`,
          fullName: p.full_name,
          preferredAirline: p.preferred_airline || '',
          preferredClass: p.preferred_class || '',
          isPlaceholder: false,
          baseFare: activeFarePerPassenger,
          discountShare: hasValidBaseFare ? appliedDiscountPerPassenger : null,
          finalNetFare: averageFarePerPassenger,
        }))
      : [
          {
            key: 'pax-unassigned-1',
            index: 1,
            passengerId: null,
            passengerCode: isGroup ? 'UNASSIGNED' : 'TRAVELLER 1',
            fullName: isGroup
              ? 'Baseline 1-Passenger Projection (Assign passengers in Step 2)'
              : 'Individual Traveller (Assign in Step 2 or leave default)',
            preferredAirline: '',
            preferredClass: '',
            isPlaceholder: true,
            baseFare: activeFarePerPassenger,
            discountShare: hasValidBaseFare ? appliedDiscountPerPassenger : null,
            finalNetFare: averageFarePerPassenger,
          },
        ];

  return {
    travelType,
    isGroup,
    selectedPassengerCount: selectedCount,
    passengerCount,
    hasCatBoostPrediction,
    originalCatBoostFare,
    originalCatBoostGroupTotal,
    fareSourceType,
    usingCatBoostFare,
    usingManualFare,
    hasValidBaseFare,
    activeFarePerPassenger,
    estimatedTotalGroupFare,
    manualFareValidation,
    discountConfiguration: {
      discountType,
      discountScope,
      rawValue: discountValueInput,
      numericValue: discountValidation.numericValue,
      isValid: discountValidation.isValid,
      error: discountValidation.error,
      userLabel: String(discountLabelInput || '').trim(),
      isUserProvided: discountType !== 'NONE' && discountValidation.numericValue > 0,
    },
    hasActiveDiscount,
    appliedDiscountPerPassenger,
    appliedDiscountTotal,
    effectiveDiscountPercentage,
    netAirfareAfterDiscount,
    additionalChargesAmount,
    additionalChargesLabel: String(additionalChargesLabelInput || '').trim(),
    additionalChargesValidation,
    finalEstimatedTotal,
    averageFarePerPassenger,
    passengerRows,
  };
}
