/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { resolveVerifiedAttractionFee } from '../data/attractionTicketFees';
import {
  DEFAULT_CONTINGENCY_PCT,
  computeContingencyAllowance,
  parseStrictNonNegativeNumber,
  sanitizePositiveInt,
} from './budgetEstimatorService';

export { DEFAULT_CONTINGENCY_PCT, computeContingencyAllowance };

export const DEFAULT_MISC_CATEGORIES = [
  {
    id: 'shopping',
    label: 'Shopping Allowance',
    description: 'Souvenirs, handicrafts & family purchases',
    defaultBillingType: 'FIXED_GROUP',
  },
  {
    id: 'snacks',
    label: 'Snacks & Refreshments',
    description: 'Bottled water, tea/coffee & en-route snacks',
    defaultBillingType: 'PER_PERSON',
  },
  {
    id: 'parking',
    label: 'Parking & Toll Fees',
    description: 'Attraction parking lots & incidental highway tolls',
    defaultBillingType: 'FIXED_GROUP',
  },
  {
    id: 'incidentals',
    label: 'Local Incidental Expenses',
    description: 'Shoe-keeping, tips, porter & emergency small cash',
    defaultBillingType: 'PER_PERSON',
  },
];

export function createDefaultExtrasBudgetState() {
  const miscCategories = {};
  DEFAULT_MISC_CATEGORIES.forEach((cat) => {
    miscCategories[cat.id] = {
      billingType: cat.defaultBillingType,
      amount: '',
    };
  });

  return {
    // Keyed by placeId -> string/number feePerPerson
    attractionFeeOverrides: {},
    miscCategories,
    // Array of { id, label, billingType: 'PER_PERSON' | 'FIXED_GROUP', amount }
    customMiscItems: [],
    contingencyPct: DEFAULT_CONTINGENCY_PCT,
  };
}

/**
 * Calculates Attraction Entry Tickets & Activities across ONLY selected attractions,
 * deduplicating strictly so repeated attractions are never double-counted.
 */
export function computeAttractionTicketsBudget({
  validationResult,
  selectedAttractionsByStopId = {},
  travellers = 2,
  attractionFeeOverrides = {},
}) {
  const safePax = sanitizePositiveInt(travellers, 1, 1, 12);
  const cityWindows = validationResult?.cityWindows || [];
  const seenPlaceKeys = new Set();

  let totalEstimatedTickets = 0;
  let totalSelectedUnique = 0;
  let verifiedPricedCount = 0;
  let verifiedFreeCount = 0;
  let manualOverrideCount = 0;
  let unavailableCount = 0;
  let duplicateSkippedCount = 0;

  const cityTicketBreakdowns = cityWindows.map((cw) => {
    const rawSelected = Array.isArray(selectedAttractionsByStopId[cw.stopId])
      ? selectedAttractionsByStopId[cw.stopId]
      : [];

    let citySubtotal = 0;
    let cityPricedOrFreeCount = 0;
    let cityUnavailableCount = 0;
    const warnings = [];
    const items = [];

    rawSelected.forEach((place) => {
      if (!place || !place.id) return;
      const dedupeKey = `${cw.cityCode}|${String(place.id).trim()}`;
      if (seenPlaceKeys.has(dedupeKey)) {
        duplicateSkippedCount += 1;
        return;
      }
      seenPlaceKeys.add(dedupeKey);
      totalSelectedUnique += 1;

      const verified = resolveVerifiedAttractionFee(place, cw.cityCode);
      const rawOverride = attractionFeeOverrides[place.id];
      const parsedOverride = parseStrictNonNegativeNumber(rawOverride);
      const hasManualOverride = !parsedOverride.isEmpty;

      let status = verified.status;
      let feePerPerson = verified.feePerPerson;
      let sourceLabel = verified.sourceLabel;

      if (hasManualOverride) {
        if (!parsedOverride.valid) {
          warnings.push(
            `Invalid or negative ticket fee entered for ${place.name}; clamped safely to ₹0.`
          );
          feePerPerson = 0;
        } else {
          feePerPerson = parsedOverride.value;
        }
        status = 'USER_OVERRIDE';
        sourceLabel = 'User-entered manual estimate';
        manualOverrideCount += 1;
      } else if (verified.status === 'VERIFIED_FREE') {
        verifiedFreeCount += 1;
      } else if (verified.status === 'VERIFIED_TARIFF') {
        verifiedPricedCount += 1;
      } else {
        unavailableCount += 1;
      }

      const isAvailable =
        feePerPerson !== null &&
        feePerPerson !== undefined &&
        Number.isFinite(feePerPerson);
      const groupTotal = isAvailable ? feePerPerson * safePax : null;

      if (isAvailable) {
        citySubtotal += groupTotal;
        cityPricedOrFreeCount += 1;
      } else {
        cityUnavailableCount += 1;
      }

      items.push({
        placeId: place.id,
        name: place.name,
        categoryLabel: place.categoryLabel || 'Attraction',
        status, // 'VERIFIED_FREE' | 'VERIFIED_TARIFF' | 'USER_OVERRIDE' | 'NOT_AVAILABLE'
        isManualOverride: hasManualOverride,
        isAvailable,
        feePerPerson,
        groupTotal,
        travellers: safePax,
        sourceLabel,
      });
    });

    const cityHasEstimated = cityPricedOrFreeCount > 0;
    if (cityHasEstimated) {
      totalEstimatedTickets += citySubtotal;
    }

    return {
      stopId: cw.stopId,
      sequenceIndex: cw.sequenceIndex + 1,
      cityCode: cw.cityCode,
      cityName: cw.cityName,
      items,
      selectedCount: items.length,
      pricedOrFreeCount: cityPricedOrFreeCount,
      unavailableCount: cityUnavailableCount,
      hasEstimatedCost: cityHasEstimated,
      citySubtotal: cityHasEstimated ? citySubtotal : null,
      warnings,
    };
  });

  const hasAnyEstimatedOrFree =
    verifiedPricedCount + verifiedFreeCount + manualOverrideCount > 0;

  let status = 'NO_ATTRACTIONS_SELECTED';
  if (totalSelectedUnique > 0) {
    if (!hasAnyEstimatedOrFree) {
      status = 'FEES_UNAVAILABLE';
    } else if (unavailableCount > 0) {
      status = 'PARTIAL_ESTIMATE';
    } else if (
      verifiedPricedCount === 0 &&
      manualOverrideCount === 0 &&
      verifiedFreeCount > 0
    ) {
      status = 'VERIFIED_FREE_ONLY';
    } else {
      status = 'ESTIMATED';
    }
  }

  return {
    travellers: safePax,
    status,
    cityTicketBreakdowns,
    totalAttractionTicketsEstimate: hasAnyEstimatedOrFree
      ? totalEstimatedTickets
      : null,
    totalSelectedUnique,
    verifiedPricedCount,
    verifiedFreeCount,
    manualOverrideCount,
    unavailableCount,
    duplicateSkippedCount,
  };
}

/**
 * Calculates built-in and custom miscellaneous travel expenses.
 */
export function computeMiscellaneousBudget({
  travellers = 2,
  extrasState,
}) {
  const safePax = sanitizePositiveInt(travellers, 1, 1, 12);
  const safeState = extrasState || createDefaultExtrasBudgetState();
  const catState = safeState.miscCategories || {};
  const customList = Array.isArray(safeState.customMiscItems)
    ? safeState.customMiscItems
    : [];

  let totalMiscEstimate = 0;
  const warnings = [];

  const categoryRows = DEFAULT_MISC_CATEGORIES.map((def) => {
    const cur = catState[def.id] || {};
    const billingType =
      cur.billingType === 'PER_PERSON' || cur.billingType === 'FIXED_GROUP'
        ? cur.billingType
        : def.defaultBillingType;
    const parsed = parseStrictNonNegativeNumber(cur.amount);
    if (!parsed.valid) {
      warnings.push(`Invalid or negative amount for ${def.label}; clamped safely to ₹0.`);
    }
    const unitAmount = parsed.isEmpty || !parsed.valid ? 0 : parsed.value;
    const total = billingType === 'PER_PERSON' ? unitAmount * safePax : unitAmount;
    totalMiscEstimate += total;

    return {
      id: def.id,
      label: def.label,
      description: def.description,
      isCustom: false,
      billingType,
      rawAmount: cur.amount ?? '',
      unitAmount,
      multiplier: billingType === 'PER_PERSON' ? safePax : 1,
      total,
    };
  });

  const customRows = customList.map((item, idx) => {
    const billingType =
      item.billingType === 'PER_PERSON' ? 'PER_PERSON' : 'FIXED_GROUP';
    const parsed = parseStrictNonNegativeNumber(item.amount);
    if (!parsed.valid) {
      warnings.push(
        `Invalid or negative amount for custom expense "${item.label || `#${idx + 1}`}"; clamped safely to ₹0.`
      );
    }
    const unitAmount = parsed.isEmpty || !parsed.valid ? 0 : parsed.value;
    const total = billingType === 'PER_PERSON' ? unitAmount * safePax : unitAmount;
    totalMiscEstimate += total;

    return {
      id: item.id || `custom-${idx + 1}`,
      label: item.label || `Custom Expense #${idx + 1}`,
      description: 'User-added custom expense item',
      isCustom: true,
      billingType,
      rawAmount: item.amount ?? '',
      unitAmount,
      multiplier: billingType === 'PER_PERSON' ? safePax : 1,
      total,
    };
  });

  return {
    travellers: safePax,
    categoryRows,
    customRows,
    allRows: [...categoryRows, ...customRows],
    totalMiscEstimate,
    warnings,
  };
}
