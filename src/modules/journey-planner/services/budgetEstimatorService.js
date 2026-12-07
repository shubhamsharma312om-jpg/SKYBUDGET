/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BASELINE_MEALS_PER_DAY,
  DEFAULT_OCCUPANCY_PER_ROOM,
  getCityAccommodationEstimateSpec,
  getCityFoodEstimateSpec,
} from '../data/cityCostAssumptions';
import { diffCalendarDays } from './journeyValidation';

export const DEFAULT_CONTINGENCY_PCT = 10;

export function sanitizePositiveInt(rawVal, fallback, min = 1, max = 60) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return fallback;
  const num = Number(rawVal);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function parseStrictNonNegativeNumber(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    return { valid: true, isEmpty: true, value: null };
  }
  const num = Number(rawVal);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, isEmpty: false, value: 0 };
  }
  return { valid: true, isEmpty: false, value: Math.round(num) };
}

export function calculateRecommendedRooms(travellers, occupancyPerRoom = DEFAULT_OCCUPANCY_PER_ROOM) {
  const safePax = sanitizePositiveInt(travellers, 1, 1, 50);
  const safeOcc = sanitizePositiveInt(occupancyPerRoom, DEFAULT_OCCUPANCY_PER_ROOM, 1, 6);
  return Math.ceil(safePax / safeOcc);
}

/**
 * Derives overnight stay count strictly from journey calendar dates.
 * - Never counts flight transit or zero-day connections as overnight stays.
 * - Origin city defaults to 0 nights unless pre-departure dates span >= 1 night.
 * - Returns status 'DATES_INSUFFICIENT' when dates cannot determine stay duration reliably.
 */
export function deriveCityStayNights({
  cityWindow,
  isLastStop = false,
  includeReturn = false,
  finalCityStayEndDate = null,
}) {
  if (!cityWindow) {
    return {
      derivedNights: null,
      status: 'DATES_INSUFFICIENT',
      basisLabel: 'Missing city schedule — enter nights manually',
    };
  }

  const isOrigin = cityWindow.sequenceIndex === 0;
  if (isOrigin && cityWindow.availableHours <= 0 && !cityWindow.arrivalDate) {
    return {
      derivedNights: 0,
      status: 'ORIGIN_DEPARTURE_ONLY',
      basisLabel: 'Origin airport departure (0 hotel nights)',
    };
  }

  if (isLastStop && !includeReturn && !finalCityStayEndDate) {
    return {
      derivedNights: null,
      status: 'DATES_INSUFFICIENT',
      basisLabel: 'Final one-way checkout date missing — enter nights manually',
    };
  }

  const { arrivalDate, departureDate } = cityWindow;
  if (!arrivalDate || !departureDate) {
    return {
      derivedNights: null,
      status: 'DATES_INSUFFICIENT',
      basisLabel: 'Arrival/departure dates incomplete — enter nights manually',
    };
  }

  const deltaDays = diffCalendarDays(arrivalDate, departureDate);
  if (deltaDays === null || deltaDays < 0) {
    return {
      derivedNights: null,
      status: 'DATES_INSUFFICIENT',
      basisLabel: 'Dates out of chronological order — enter nights or fix dates',
    };
  }

  if (deltaDays === 0) {
    return {
      derivedNights: 0,
      status: isOrigin ? 'ORIGIN_SAME_DAY' : 'SAME_DAY_VISIT',
      basisLabel: isOrigin
        ? 'Same-day departure from origin (0 nights)'
        : 'Same-day transit / sightseeing visit (0 hotel nights)',
    };
  }

  return {
    derivedNights: deltaDays,
    status: 'COMPUTED_FROM_DATES',
    basisLabel: `${deltaDays} overnight stay${deltaDays > 1 ? 's' : ''} (${arrivalDate} → ${departureDate})`,
  };
}

/**
 * Derives food days strictly from nights and active local sightseeing hours.
 */
export function deriveCityFoodDays({ cityWindow, effectiveNights }) {
  if (!cityWindow) {
    return {
      derivedFoodDays: 0,
      basisLabel: 'No active city schedule',
    };
  }

  const isOrigin = cityWindow.sequenceIndex === 0;
  if (isOrigin && cityWindow.availableHours <= 0 && (effectiveNights === null || effectiveNights === 0)) {
    return {
      derivedFoodDays: 0,
      basisLabel: 'Origin departure only (0 food days)',
    };
  }

  if (effectiveNights === null) {
    if (cityWindow.availableHours >= 2) {
      return {
        derivedFoodDays: 1,
        basisLabel: 'Tentative 1 day for active sightseeing (verify stay duration)',
      };
    }
    return {
      derivedFoodDays: null,
      basisLabel: 'Enter food days manually or complete journey dates',
    };
  }

  if (effectiveNights === 0) {
    if (cityWindow.availableHours >= 2) {
      return {
        derivedFoodDays: 1,
        basisLabel: `Same-day visit (~${cityWindow.availableHours}h sightseeing → 1 food day)`,
      };
    }
    return {
      derivedFoodDays: 0,
      basisLabel: 'Brief airport layover (<2h → 0 city food days)',
    };
  }

  return {
    derivedFoodDays: effectiveNights,
    basisLabel: `Matched to ${effectiveNights} stay day${effectiveNights > 1 ? 's' : ''}`,
  };
}

export function createDefaultHospitalityBudgetState() {
  return {
    accommodationCategory: 'standard', // 'budget' | 'standard' | 'premium'
    occupancyPerRoom: DEFAULT_OCCUPANCY_PER_ROOM,
    foodCategory: 'standard', // 'budget' | 'standard' | 'premium'
    mealsPerDay: BASELINE_MEALS_PER_DAY,
    // Per stopId overrides: { nights, rooms, roomRate, foodDays, foodRatePerPerson }
    cityOverrides: {},
  };
}

/**
 * Computes complete sanitized city-by-city & overall multi-city budget estimates.
 * Guarantees no NaN, Infinity, or negative numbers in any field.
 */
/**
 * Calculates Emergency Contingency strictly over available (non-null) trip costs.
 */
export function computeContingencyAllowance({
  applicableExpensesBase,
  contingencyPct = DEFAULT_CONTINGENCY_PCT,
}) {
  const isUnset =
    contingencyPct === '' || contingencyPct === null || contingencyPct === undefined;
  const parsedPct = parseStrictNonNegativeNumber(
    isUnset ? DEFAULT_CONTINGENCY_PCT : contingencyPct
  );

  let warning = '';
  let effectivePct = DEFAULT_CONTINGENCY_PCT;
  if (!parsedPct.valid) {
    warning = 'Invalid or negative contingency percentage; safely clamped to 0%.';
    effectivePct = 0;
  } else {
    const rawNum = Number(isUnset ? DEFAULT_CONTINGENCY_PCT : contingencyPct);
    effectivePct = Number.isFinite(rawNum)
      ? Math.min(50, Math.max(0, Math.round(rawNum * 10) / 10))
      : DEFAULT_CONTINGENCY_PCT;
  }

  const safeBase = Number.isFinite(applicableExpensesBase)
    ? Math.max(0, applicableExpensesBase)
    : 0;
  const amount =
    safeBase > 0 && effectivePct > 0
      ? Math.round((safeBase * effectivePct) / 100)
      : 0;

  return {
    pct: effectivePct,
    applicableExpensesBase: safeBase,
    amount,
    warning,
    formulaLabel: `${effectivePct}% of ₹${safeBase.toLocaleString('en-IN')} available trip estimates`,
  };
}

export function computeFullJourneyBudget({
  journey,
  validationResult,
  budgetState,
  flightPredictionState = null,
  cityRoutesByStopId = {},
  transportBreakdown = null,
  ticketBreakdown = null,
  miscBreakdown = null,
  contingencyPct = DEFAULT_CONTINGENCY_PCT,
}) {
  const safeBudget = budgetState || createDefaultHospitalityBudgetState();
  const accommodationCategory = safeBudget.accommodationCategory || 'standard';
  const foodCategory = safeBudget.foodCategory || 'standard';
  const occupancyPerRoom = sanitizePositiveInt(
    safeBudget.occupancyPerRoom,
    DEFAULT_OCCUPANCY_PER_ROOM,
    1,
    6
  );
  const mealsPerDay = sanitizePositiveInt(
    safeBudget.mealsPerDay,
    BASELINE_MEALS_PER_DAY,
    1,
    4
  );
  const travellers = sanitizePositiveInt(validationResult?.travellers ?? journey?.travellers, 1, 1, 12);
  const recommendedRooms = calculateRecommendedRooms(travellers, occupancyPerRoom);
  const cityWindows = validationResult?.cityWindows || [];
  const overridesMap = safeBudget.cityOverrides || {};

  let totalAccommodationEstimate = 0;
  let totalFoodEstimate = 0;
  let totalNights = 0;
  let totalFoodDays = 0;
  let citiesNeedingNightsInputCount = 0;

  const cityBudgets = cityWindows.map((cw, idx) => {
    const cityOverride = overridesMap[cw.stopId] || {};
    const isLastStop = idx === cityWindows.length - 1;

    // 1. Nights resolution (Derived vs Manual Override)
    const nightInfo = deriveCityStayNights({
      cityWindow: cw,
      isLastStop,
      includeReturn: Boolean(journey?.includeReturn),
      finalCityStayEndDate: journey?.finalCityStayEndDate,
    });

    const parsedOverrideNights = parseStrictNonNegativeNumber(cityOverride.nights);
    const hasManualNights = parsedOverrideNights.valid && !parsedOverrideNights.isEmpty;
    const effectiveNights = hasManualNights
      ? Math.min(60, parsedOverrideNights.value)
      : nightInfo.derivedNights;

    const needsManualNights = effectiveNights === null;
    if (needsManualNights) {
      citiesNeedingNightsInputCount += 1;
    }
    const calcNights = effectiveNights === null ? 0 : Math.max(0, effectiveNights);

    // 2. Rooms resolution (Recommended vs Manual Override)
    const parsedOverrideRooms = parseStrictNonNegativeNumber(cityOverride.rooms);
    const hasManualRooms = parsedOverrideRooms.valid && !parsedOverrideRooms.isEmpty;
    const effectiveRooms = hasManualRooms
      ? Math.min(20, parsedOverrideRooms.value)
      : recommendedRooms;

    // 3. Room rate per night resolution (City+Category Default vs Manual Override)
    const accSpec = getCityAccommodationEstimateSpec(cw.cityCode, accommodationCategory);
    const parsedRoomRate = parseStrictNonNegativeNumber(cityOverride.roomRate);
    const hasManualRoomRate = !parsedRoomRate.isEmpty;
    const effectiveRoomRate = hasManualRoomRate
      ? parsedRoomRate.valid
        ? parsedRoomRate.value
        : 0
      : accSpec.defaultRate;

    const accommodationWarnings = [];
    if (!parsedOverrideNights.valid) {
      accommodationWarnings.push('Nights cannot be negative or invalid; defaulted to 0.');
    }
    if (!parsedOverrideRooms.valid) {
      accommodationWarnings.push('Room count cannot be negative or invalid.');
    }
    if (!parsedRoomRate.valid) {
      accommodationWarnings.push('Invalid or negative room rate entered; clamped safely to ₹0.');
    } else if (hasManualRoomRate && effectiveRoomRate === 0 && calcNights > 0 && effectiveRooms > 0) {
      accommodationWarnings.push('Manual room rate is ₹0/night for an overnight stay.');
    }

    const accommodationSubtotal = Math.max(
      0,
      Math.round(calcNights * effectiveRooms * effectiveRoomRate)
    );

    // 4. Food Days & Daily Rate resolution (Scaled transparently by mealsPerDay unless manually overridden)
    const foodDaysInfo = deriveCityFoodDays({
      cityWindow: cw,
      effectiveNights,
    });
    const parsedOverrideFoodDays = parseStrictNonNegativeNumber(cityOverride.foodDays);
    const hasManualFoodDays = parsedOverrideFoodDays.valid && !parsedOverrideFoodDays.isEmpty;
    const effectiveFoodDays = hasManualFoodDays
      ? Math.min(60, parsedOverrideFoodDays.value)
      : foodDaysInfo.derivedFoodDays;
    const calcFoodDays = effectiveFoodDays === null ? 0 : Math.max(0, effectiveFoodDays);

    const foodSpec = getCityFoodEstimateSpec(cw.cityCode, foodCategory);
    const mealFactor = mealsPerDay / BASELINE_MEALS_PER_DAY;
    const scaledDefaultFoodRate = Math.round(foodSpec.defaultRate * mealFactor);
    const scaledMinFoodRate = Math.round(foodSpec.minRate * mealFactor);
    const scaledMaxFoodRate = Math.round(foodSpec.maxRate * mealFactor);

    const parsedFoodRate = parseStrictNonNegativeNumber(cityOverride.foodRatePerPerson);
    const hasManualFoodRate = !parsedFoodRate.isEmpty;
    const effectiveFoodRate = hasManualFoodRate
      ? parsedFoodRate.valid
        ? parsedFoodRate.value
        : 0
      : scaledDefaultFoodRate;

    const foodWarnings = [];
    if (!parsedOverrideFoodDays.valid) {
      foodWarnings.push('Food days cannot be negative or invalid.');
    }
    if (!parsedFoodRate.valid) {
      foodWarnings.push('Invalid or negative daily food rate entered; clamped safely to ₹0.');
    } else if (hasManualFoodRate && effectiveFoodRate === 0 && calcFoodDays > 0) {
      foodWarnings.push('Manual food rate is ₹0/person/day.');
    }

    const foodSubtotal = Math.max(
      0,
      Math.round(effectiveFoodRate * travellers * calcFoodDays)
    );

    const foodFormulaExplanation = hasManualFoodRate
      ? `Manual ₹${effectiveFoodRate.toLocaleString('en-IN')}/person/day × ${travellers} pax × ${calcFoodDays} day(s)`
      : `₹${foodSpec.defaultRate.toLocaleString('en-IN')} × (${mealsPerDay}/${BASELINE_MEALS_PER_DAY} meals) = ₹${effectiveFoodRate.toLocaleString('en-IN')}/person/day × ${travellers} pax × ${calcFoodDays} day(s)`;

    const cityCombinedSubtotal = accommodationSubtotal + foodSubtotal;
    totalAccommodationEstimate += accommodationSubtotal;
    totalFoodEstimate += foodSubtotal;
    totalNights += calcNights;
    totalFoodDays += calcFoodDays;

    const cityRoute = cityRoutesByStopId[cw.stopId] || null;

    return {
      stopId: cw.stopId,
      sequenceIndex: cw.sequenceIndex + 1,
      cityCode: cw.cityCode,
      cityName: cw.cityName,
      arrivalDate: cw.arrivalDate,
      departureDate: cw.departureDate,
      availableHours: cw.availableHours,
      accommodation: {
        category: accommodationCategory,
        nights: effectiveNights,
        calcNights,
        needsManualNights,
        hasManualNights,
        nightsBasisLabel: hasManualNights ? 'Manual override' : nightInfo.basisLabel,
        rooms: effectiveRooms,
        recommendedRooms,
        hasManualRooms,
        occupancyPerRoom,
        ratePerRoomPerNight: effectiveRoomRate,
        defaultRatePerRoomPerNight: accSpec.defaultRate,
        rangeMin: accSpec.minRate,
        rangeMax: accSpec.maxRate,
        hasManualRate: hasManualRoomRate,
        subtotal: accommodationSubtotal,
        warnings: accommodationWarnings,
      },
      food: {
        category: foodCategory,
        travellers,
        mealsPerDay,
        foodDays: effectiveFoodDays,
        calcFoodDays,
        hasManualFoodDays,
        foodDaysBasisLabel: hasManualFoodDays ? 'Manual override' : foodDaysInfo.basisLabel,
        ratePerPersonPerDay: effectiveFoodRate,
        scaledDefaultRate: scaledDefaultFoodRate,
        baselineThreeMealRate: foodSpec.defaultRate,
        rangeMin: scaledMinFoodRate,
        rangeMax: scaledMaxFoodRate,
        hasManualRate: hasManualFoodRate,
        subtotal: foodSubtotal,
        formulaExplanation: foodFormulaExplanation,
        warnings: foodWarnings,
      },
      combinedSubtotal: cityCombinedSubtotal,
      sightseeing: {
        optimized: Boolean(cityRoute),
        stopsCount: cityRoute?.summary?.selectedAttractionsCount || 0,
        roadDistanceKm: cityRoute?.summary?.totalRoadDistanceKm || 0,
        drivingMinutes: cityRoute?.summary?.totalDrivingMinutes || 0,
        visitMinutes: cityRoute?.summary?.totalVisitMinutes || 0,
        exceedsBudget: Boolean(cityRoute?.summary?.exceedsTimeBudget),
      },
    };
  });

  // Airfare total from CatBoost predictions (strictly null if unavailable/not estimated)
  const legs = validationResult?.legs || [];
  const legEstimatesById = flightPredictionState?.estimatesByLegId || {};
  let estimatedAirfareTotal = 0;
  let estimatedFlightsCount = 0;
  legs.forEach((leg) => {
    const est = legEstimatesById[leg.legId];
    if (est?.status === 'ESTIMATED' && typeof est.totalFare === 'number' && Number.isFinite(est.totalFare)) {
      estimatedAirfareTotal += est.totalFare;
      estimatedFlightsCount += 1;
    }
  });
  const hasAnyAirfare = estimatedFlightsCount > 0;
  const airfareAmount = hasAnyAirfare ? Math.round(estimatedAirfareTotal) : null;

  // Use Phase 7 live-road local transport calculation when available (strictly null if unrouted/unavailable)
  const rawLocalTransport = transportBreakdown?.totals?.totalLocalTransportEstimate;
  const localTransportAmount =
    typeof rawLocalTransport === 'number' &&
    Number.isFinite(rawLocalTransport) &&
    rawLocalTransport >= 0
      ? Math.round(rawLocalTransport)
      : null;

  // Phase 9 Attraction Tickets & Activities (null when unselected or all fees unavailable)
  const rawTickets = ticketBreakdown?.totalAttractionTicketsEstimate;
  const attractionTicketsAmount =
    typeof rawTickets === 'number' &&
    Number.isFinite(rawTickets) &&
    rawTickets >= 0
      ? Math.round(rawTickets)
      : null;

  // Phase 9 Miscellaneous Expenses (sanitized >= 0)
  const rawMisc = miscBreakdown?.totalMiscEstimate;
  const miscAmount =
    typeof rawMisc === 'number' && Number.isFinite(rawMisc) && rawMisc >= 0
      ? Math.round(rawMisc)
      : 0;

  const hospitalityTotal = totalAccommodationEstimate + totalFoodEstimate;

  // Apply contingency strictly over non-null available expenses (no double-counting)
  const applicableExpensesBase =
    (airfareAmount ?? 0) +
    totalAccommodationEstimate +
    totalFoodEstimate +
    (localTransportAmount ?? 0) +
    (attractionTicketsAmount ?? 0) +
    miscAmount;

  const contingencyInfo = computeContingencyAllowance({
    applicableExpensesBase,
    contingencyPct,
  });

  const grandTotalEstimate = applicableExpensesBase + contingencyInfo.amount;

  const estimatedCostPerTraveller =
    travellers > 0 ? Math.round(grandTotalEstimate / travellers) : grandTotalEstimate;

  return {
    travellers,
    occupancyPerRoom,
    recommendedRooms,
    accommodationCategory,
    foodCategory,
    mealsPerDay,
    totalNights,
    totalFoodDays,
    citiesNeedingNightsInputCount,
    cityBudgets,
    contingency: contingencyInfo,
    totals: {
      airfareEstimate: airfareAmount,
      airfareEstimatedLegsCount: estimatedFlightsCount,
      airfareTotalLegsCount: legs.length,
      airfareAllEstimated: legs.length > 0 && estimatedFlightsCount === legs.length,
      accommodationEstimate: totalAccommodationEstimate,
      foodEstimate: totalFoodEstimate,
      hospitalityEstimate: hospitalityTotal,
      localTransportEstimate: localTransportAmount,
      localTransportEstimatedCitiesCount:
        transportBreakdown?.totals?.estimatedCitiesCount ?? 0,
      localTransportUnavailableCount:
        transportBreakdown?.totals?.unavailableOrPendingCitiesCount ?? 0,
      attractionTicketsEstimate: attractionTicketsAmount,
      attractionTicketsStatus: ticketBreakdown?.status || 'NO_ATTRACTIONS_SELECTED',
      miscEstimate: miscAmount,
      applicableExpensesBase,
      contingencyPct: contingencyInfo.pct,
      contingencyEstimate: contingencyInfo.amount,
      grandTotalEstimate,
      estimatedCostPerTraveller,
    },
  };
}
