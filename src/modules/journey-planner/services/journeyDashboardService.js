/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { computeFullJourneyBudget } from './budgetEstimatorService';
import { computeMultiCityTransportBudget } from './transportEstimatorService';

export const BUDGET_STATUS_THRESHOLDS = {
  COMFORTABLE_MAX_PCT: 70,
  WITHIN_BUDGET_MAX_PCT: 90,
  NEAR_LIMIT_MAX_PCT: 100,
};

export const ALERT_SHARE_THRESHOLDS = {
  DOMINANT_CATEGORY_MIN_PCT: 40,
  HIGH_TRANSPORT_MIN_PCT: 15,
};

export const CATEGORY_COLORS = {
  airfare: '#2563EB',
  accommodation: '#1D4ED8',
  food: '#0F766E',
  transport: '#0284C7',
};

/**
 * Evaluates user-defined maximum available journey budget against computed grand total.
 * Never mutates travel preferences or invents budget targets.
 */
export function evaluateUserBudgetStatus({
  grandTotalEstimate,
  maxAvailableBudget,
}) {
  const numericBudget =
    maxAvailableBudget === '' ||
    maxAvailableBudget === null ||
    maxAvailableBudget === undefined
      ? null
      : Number(maxAvailableBudget);

  if (
    numericBudget === null ||
    !Number.isFinite(numericBudget) ||
    numericBudget <= 0
  ) {
    return {
      isConfigured: false,
      isInvalid:
        maxAvailableBudget !== '' &&
        maxAvailableBudget !== null &&
        maxAvailableBudget !== undefined &&
        (!Number.isFinite(Number(maxAvailableBudget)) || Number(maxAvailableBudget) < 0),
      maxBudget: null,
      estimatedTotal: Number.isFinite(grandTotalEstimate) ? grandTotalEstimate : 0,
      remainingBudget: null,
      utilizationPct: null,
      tier: 'NOT_SET',
      label: 'No Budget Target Set',
      description: 'Enter your maximum family budget above to monitor utilization.',
    };
  }

  const safeEst = Number.isFinite(grandTotalEstimate) ? Math.max(0, grandTotalEstimate) : 0;
  const utilizationPct = Math.round((safeEst / numericBudget) * 1000) / 10;
  const remainingBudget = Math.round(numericBudget - safeEst);

  let tier = 'COMFORTABLE';
  let label = 'Comfortable Budget';
  let description = `Below ${BUDGET_STATUS_THRESHOLDS.COMFORTABLE_MAX_PCT}% utilization — comfortable margin remaining.`;

  if (utilizationPct > BUDGET_STATUS_THRESHOLDS.NEAR_LIMIT_MAX_PCT) {
    tier = 'OVER_BUDGET';
    label = 'Over Budget';
    description = `Exceeds your available budget by ₹${Math.abs(remainingBudget).toLocaleString('en-IN')}.`;
  } else if (utilizationPct >= BUDGET_STATUS_THRESHOLDS.WITHIN_BUDGET_MAX_PCT) {
    tier = 'NEAR_LIMIT';
    label = 'Budget Almost Exhausted';
    description = `Between ${BUDGET_STATUS_THRESHOLDS.WITHIN_BUDGET_MAX_PCT}% and ${BUDGET_STATUS_THRESHOLDS.NEAR_LIMIT_MAX_PCT}% utilization — minimal buffer left.`;
  } else if (utilizationPct >= BUDGET_STATUS_THRESHOLDS.COMFORTABLE_MAX_PCT) {
    tier = 'WITHIN_BUDGET';
    label = 'Within Budget';
    description = `Between ${BUDGET_STATUS_THRESHOLDS.COMFORTABLE_MAX_PCT}% and ${BUDGET_STATUS_THRESHOLDS.WITHIN_BUDGET_MAX_PCT}% utilization — tracking well against limit.`;
  }

  return {
    isConfigured: true,
    isInvalid: false,
    maxBudget: Math.round(numericBudget),
    estimatedTotal: safeEst,
    remainingBudget,
    utilizationPct,
    tier,
    label,
    description,
  };
}

/**
 * Hamilton (Largest-Remainder) percentage apportionment to 1 decimal place.
 * Ensures non-zero values ALWAYS sum strictly to 100.0% without distorting INR amounts.
 */
export function allocateExactPercentages(values) {
  const safeVals = (values || []).map((v) =>
    Number.isFinite(v) && v > 0 ? v : 0
  );
  const sum = safeVals.reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    return safeVals.map(() => 0);
  }

  const exactTenths = safeVals.map((v) => (v / sum) * 1000);
  const floored = exactTenths.map((x) => Math.floor(x));
  const rem = 1000 - floored.reduce((a, b) => a + b, 0);

  const rankedIndices = exactTenths
    .map((x, idx) => ({
      idx,
      frac: x - floored[idx],
      val: safeVals[idx],
    }))
    .filter((entry) => entry.val > 0)
    .sort((a, b) => {
      if (Math.abs(b.frac - a.frac) > 1e-12) return b.frac - a.frac;
      return b.val - a.val;
    });

  for (let i = 0; i < rem && rankedIndices.length > 0; i++) {
    const targetIdx = rankedIndices[i % rankedIndices.length].idx;
    floored[targetIdx] += 1;
  }

  return floored.map((tenths) => tenths / 10);
}

/**
 * Builds chart-ready category expense distribution strictly from Phase 5–9 totals,
 * with percentages summing cleanly to 100.0% whenever total > 0.
 */
export function buildCategoryDistributionData({
  budgetBreakdown,
  transportBreakdown,
  ticketBreakdown = null,
  miscBreakdown = null,
}) {
  const totals = budgetBreakdown?.totals || {};

  const hasTickets =
    totals.attractionTicketsEstimate !== null &&
    totals.attractionTicketsEstimate !== undefined;
  const ticketsValue = hasTickets
    ? Math.max(0, totals.attractionTicketsEstimate)
    : 0;
  let ticketsNote = 'No attractions selected';
  if (ticketBreakdown) {
    if (ticketBreakdown.status === 'VERIFIED_FREE_ONLY') {
      ticketsNote = `${ticketBreakdown.verifiedFreeCount} verified free entry stop(s)`;
    } else if (ticketBreakdown.status === 'FEES_UNAVAILABLE') {
      ticketsNote = `${ticketBreakdown.unavailableCount} stop(s) fee Not Available`;
    } else if (ticketBreakdown.status === 'PARTIAL_ESTIMATE') {
      ticketsNote = `${ticketBreakdown.verifiedPricedCount + ticketBreakdown.manualOverrideCount + ticketBreakdown.verifiedFreeCount} priced/free (${ticketBreakdown.unavailableCount} fee unavail.)`;
    } else if (ticketBreakdown.status === 'ESTIMATED') {
      ticketsNote = `${ticketBreakdown.totalSelectedUnique} selected stop(s)`;
    }
  }

  const miscValue = Math.max(0, totals.miscEstimate ?? miscBreakdown?.totalMiscEstimate ?? 0);
  const contValue = Math.max(0, totals.contingencyEstimate ?? 0);
  const contPct = totals.contingencyPct ?? budgetBreakdown?.contingency?.pct ?? 10;

  const items = [
    {
      key: 'airfare',
      name: 'CatBoost Airfare',
      shortName: 'Airfare',
      rawAmount: totals.airfareEstimate,
      value:
        totals.airfareEstimate !== null && totals.airfareEstimate !== undefined
          ? Math.max(0, totals.airfareEstimate)
          : 0,
      available:
        totals.airfareEstimate !== null && totals.airfareEstimate !== undefined,
      color: '#2563EB',
      statusNote:
        totals.airfareEstimate !== null && totals.airfareEstimate !== undefined
          ? totals.airfareAllEstimated
            ? `Estimated across ${totals.airfareTotalLegsCount} leg(s)`
            : `Partial: ${totals.airfareEstimatedLegsCount}/${totals.airfareTotalLegsCount} legs`
          : 'Unavailable / Pending',
    },
    {
      key: 'accommodation',
      name: 'Accommodation',
      shortName: 'Lodging',
      rawAmount: totals.accommodationEstimate ?? 0,
      value: Math.max(0, totals.accommodationEstimate ?? 0),
      available: true,
      color: '#7C3AED',
      statusNote: `${budgetBreakdown?.totalNights ?? 0} night(s) · ${budgetBreakdown?.accommodationCategory || 'standard'}`,
    },
    {
      key: 'food',
      name: 'Food & Dining',
      shortName: 'Food',
      rawAmount: totals.foodEstimate ?? 0,
      value: Math.max(0, totals.foodEstimate ?? 0),
      available: true,
      color: '#0F766E',
      statusNote: `${budgetBreakdown?.totalFoodDays ?? 0} day(s) · ${budgetBreakdown?.foodCategory || 'standard'}`,
    },
    {
      key: 'transport',
      name: 'Local Transport',
      shortName: 'Transport',
      rawAmount: totals.localTransportEstimate,
      value:
        totals.localTransportEstimate !== null &&
        totals.localTransportEstimate !== undefined
          ? Math.max(0, totals.localTransportEstimate)
          : 0,
      available:
        totals.localTransportEstimate !== null &&
        totals.localTransportEstimate !== undefined,
      color: '#D97706',
      statusNote:
        totals.localTransportEstimate !== null &&
        totals.localTransportEstimate !== undefined
          ? `${transportBreakdown?.totals?.estimatedCitiesCount || 0} routed city/cities (${transportBreakdown?.totals?.totalLiveRoadKm?.toFixed(1) || 0} km)`
          : 'Unavailable / Route not calculated',
    },
    {
      key: 'tickets',
      name: 'Attraction Tickets',
      shortName: 'Tickets',
      rawAmount: totals.attractionTicketsEstimate,
      value: ticketsValue,
      available: hasTickets,
      color: '#0284C7',
      statusNote: ticketsNote,
    },
    {
      key: 'misc',
      name: 'Miscellaneous',
      shortName: 'Misc',
      rawAmount: miscValue,
      value: miscValue,
      available: true,
      color: '#64748B',
      statusNote: 'Shopping, snacks, parking & custom items',
    },
    {
      key: 'contingency',
      name: `Contingency (${contPct}%)`,
      shortName: 'Buffer',
      rawAmount: contValue,
      value: contValue,
      available: true,
      color: '#DC2626',
      statusNote: `${contPct}% reserve over available trip costs`,
    },
  ];

  const exactPcts = allocateExactPercentages(items.map((i) => i.value));
  return items.map((item, idx) => ({
    ...item,
    pct: exactPcts[idx],
  }));
}

/**
 * Builds city-by-city non-airfare expense comparison across ONLY selected journey stops.
 */
export function buildCityComparisonData({
  budgetBreakdown,
  transportBreakdown,
  ticketBreakdown = null,
}) {
  const cityBudgets = budgetBreakdown?.cityBudgets || [];
  const cityTransports = transportBreakdown?.cityTransports || [];
  const cityTickets = ticketBreakdown?.cityTicketBreakdowns || [];
  const transportMap = new Map(cityTransports.map((ct) => [ct.stopId, ct]));
  const ticketsMap = new Map(cityTickets.map((tc) => [tc.stopId, tc]));

  const rows = cityBudgets.map((cb) => {
    const ct = transportMap.get(cb.stopId) || null;
    const tc = ticketsMap.get(cb.stopId) || null;
    const accCost = cb.accommodation?.subtotal || 0;
    const foodCost = cb.food?.subtotal || 0;
    const transportCost =
      ct?.totalCityTransportCost !== null && ct?.totalCityTransportCost !== undefined
        ? ct.totalCityTransportCost
        : 0;
    const ticketsCost =
      tc?.citySubtotal !== null && tc?.citySubtotal !== undefined
        ? tc.citySubtotal
        : 0;
    const totalExpense = accCost + foodCost + transportCost + ticketsCost;

    return {
      stopId: cb.stopId,
      sequenceIndex: cb.sequenceIndex,
      cityCode: cb.cityCode,
      cityName: cb.cityName,
      nights: cb.accommodation?.calcNights || 0,
      rooms: cb.accommodation?.rooms || 0,
      roomRate: cb.accommodation?.ratePerRoomPerNight || 0,
      foodDays: cb.food?.calcFoodDays || 0,
      foodRate: cb.food?.ratePerPersonPerDay || 0,
      roadKm: ct?.totalRoadDistanceKm || 0,
      transportMode: ct?.modeMeta?.label || 'Standard',
      transportAvailable: Boolean(ct?.hasEstimatedCost),
      transportStatus: ct?.status || 'UNAVAILABLE',
      ticketsAvailable: Boolean(tc?.hasEstimatedCost),
      ticketsUnavailableCount: tc?.unavailableCount || 0,
      ticketItems: tc?.items || [],
      accommodationCost: accCost,
      foodCost,
      transportCost,
      ticketsCost,
      cityTotalExpense: totalExpense,
      accommodationDetails: cb.accommodation,
      foodDetails: cb.food,
      transportDetails: ct,
      ticketDetails: tc,
    };
  });

  const nonAirfareGrandTotal = rows.reduce((sum, r) => sum + r.cityTotalExpense, 0);
  const cityPcts = allocateExactPercentages(rows.map((r) => r.cityTotalExpense));
  const enriched = rows.map((r, idx) => ({
    ...r,
    pctOfNonAirfare: cityPcts[idx],
  }));

  const activeCities = enriched.filter((r) => r.cityTotalExpense > 0);
  const pool = activeCities.length > 0 ? activeCities : enriched;

  let highestCostCity = null;
  let lowestCostCity = null;
  if (pool.length > 0) {
    highestCostCity = [...pool].sort((a, b) => b.cityTotalExpense - a.cityTotalExpense)[0];
    lowestCostCity = [...pool].sort((a, b) => a.cityTotalExpense - b.cityTotalExpense)[0];
  }

  return {
    cities: enriched,
    nonAirfareGrandTotal,
    highestCostCity,
    lowestCostCity,
  };
}

/**
 * Computes Budget / Standard / Premium comparison scenarios WITHOUT triggering CatBoost calls
 * and WITHOUT modifying current user state. Reuses existing flight estimates & Phase 4 routes.
 */
export function computeBudgetScenarios({
  journey,
  validationResult,
  budgetState,
  transportState,
  flightPredictionState,
  cityRoutesByStopId,
  ticketBreakdown = null,
  miscBreakdown = null,
  contingencyPct = 10,
  currentBudgetBreakdown,
}) {
  if (!validationResult || !currentBudgetBreakdown) {
    return [];
  }

  const currentGrandTotal = currentBudgetBreakdown.totals.grandTotalEstimate;
  const currentPerTraveller = currentBudgetBreakdown.totals.estimatedCostPerTraveller;

  // Strip rate overrides so each scenario showcases clean city defaults for Budget/Standard/Premium,
  // while preserving user-specified nights/rooms/foodDays/airportTransfer toggles cleanly!
  const scenarioCityBudgetOverrides = {};
  Object.entries(budgetState?.cityOverrides || {}).forEach(([stopId, ov]) => {
    const kept = {};
    if (ov.nights !== undefined) kept.nights = ov.nights;
    if (ov.rooms !== undefined) kept.rooms = ov.rooms;
    if (ov.foodDays !== undefined) kept.foodDays = ov.foodDays;
    if (Object.keys(kept).length > 0) scenarioCityBudgetOverrides[stopId] = kept;
  });

  const scenarioCityTransportSettings = {};
  Object.entries(transportState?.citySettings || {}).forEach(([stopId, cfg]) => {
    if (typeof cfg.includeAirportTransfers === 'boolean') {
      scenarioCityTransportSettings[stopId] = {
        includeAirportTransfers: cfg.includeAirportTransfers,
      };
    }
  });

  const defs = [
    {
      id: 'budget',
      label: 'Budget Travel',
      tagline: 'Economical hotels, casual dining & metro/bus transit',
      accentHex: '#0F766E',
    },
    {
      id: 'standard',
      label: 'Standard Travel',
      tagline: 'Comfortable 3-star stays, family restaurants & app cabs',
      accentHex: '#2563EB',
    },
    {
      id: 'premium',
      label: 'Premium Travel',
      tagline: '4–5 star stays, premium dining & private SUV transfers',
      accentHex: '#7C3AED',
    },
  ];

  return defs.map((tierDef) => {
    const scenTransport = computeMultiCityTransportBudget({
      validationResult,
      cityRoutesByStopId,
      transportState: {
        defaultMode: tierDef.id,
        citySettings: scenarioCityTransportSettings,
      },
    });

    const scenFull = computeFullJourneyBudget({
      journey,
      validationResult,
      budgetState: {
        ...budgetState,
        accommodationCategory: tierDef.id,
        foodCategory: tierDef.id,
        cityOverrides: scenarioCityBudgetOverrides,
      },
      flightPredictionState,
      cityRoutesByStopId,
      transportBreakdown: scenTransport,
      ticketBreakdown,
      miscBreakdown,
      contingencyPct,
    });

    const grandTotal = scenFull.totals.grandTotalEstimate;
    const perTraveller = scenFull.totals.estimatedCostPerTraveller;

    return {
      ...tierDef,
      airfareEstimate: scenFull.totals.airfareEstimate,
      accommodationEstimate: scenFull.totals.accommodationEstimate,
      foodEstimate: scenFull.totals.foodEstimate,
      localTransportEstimate: scenFull.totals.localTransportEstimate,
      attractionTicketsEstimate: scenFull.totals.attractionTicketsEstimate,
      miscEstimate: scenFull.totals.miscEstimate,
      contingencyEstimate: scenFull.totals.contingencyEstimate,
      grandTotalEstimate: grandTotal,
      costPerTraveller: perTraveller,
      differenceFromCurrent: Math.round(grandTotal - currentGrandTotal),
      differencePerTraveller: Math.round(perTraveller - currentPerTraveller),
      isCurrentTierMatch:
        budgetState?.accommodationCategory === tierDef.id &&
        budgetState?.foodCategory === tierDef.id &&
        transportState?.defaultMode === tierDef.id,
    };
  });
}

/**
 * Generates transparent factual budget alerts derived solely from computed journey data.
 */
export function generateSmartBudgetAlerts({
  categoryData,
  cityComparison,
  userBudgetEval,
  budgetBreakdown,
  transportBreakdown,
  ticketBreakdown = null,
}) {
  const alerts = [];

  if (userBudgetEval?.isConfigured) {
    if (userBudgetEval.tier === 'OVER_BUDGET') {
      alerts.push({
        id: 'over-budget',
        severity: 'error',
        title: 'Estimated Cost Exceeds Available Budget',
        message: `Your estimated journey total (₹${userBudgetEval.estimatedTotal.toLocaleString('en-IN')}) exceeds your ₹${userBudgetEval.maxBudget.toLocaleString('en-IN')} budget by ₹${Math.abs(userBudgetEval.remainingBudget).toLocaleString('en-IN')} (${userBudgetEval.utilizationPct}% utilized).`,
      });
    } else if (userBudgetEval.tier === 'NEAR_LIMIT') {
      alerts.push({
        id: 'near-budget',
        severity: 'warning',
        title: 'Budget Nearly Exhausted',
        message: `Estimated spending reaches ${userBudgetEval.utilizationPct}% of your ₹${userBudgetEval.maxBudget.toLocaleString('en-IN')} target, leaving ₹${userBudgetEval.remainingBudget.toLocaleString('en-IN')} buffer.`,
      });
    }
  }

  // Dominant expense category alert
  const activeCats = (categoryData || []).filter((c) => c.value > 0);
  if (activeCats.length > 0) {
    const topCat = [...activeCats].sort((a, b) => b.value - a.value)[0];
    if (topCat.pct >= ALERT_SHARE_THRESHOLDS.DOMINANT_CATEGORY_MIN_PCT) {
      alerts.push({
        id: `dominant-${topCat.key}`,
        severity: 'info',
        title: `${topCat.name} Drives ${topCat.pct}% of Total Cost`,
        message: `${topCat.name} accounts for ₹${topCat.value.toLocaleString('en-IN')} (${topCat.pct}% of your current estimated total).`,
      });
    }

    const trCat = activeCats.find((c) => c.key === 'transport');
    if (trCat && trCat.pct >= ALERT_SHARE_THRESHOLDS.HIGH_TRANSPORT_MIN_PCT) {
      alerts.push({
        id: 'high-transport-share',
        severity: 'warning',
        title: `Local Ground Transport Is ${trCat.pct}% of Total`,
        message: `Ground transportation reaches ₹${trCat.value.toLocaleString('en-IN')} (${trCat.pct}%), exceeding the ${ALERT_SHARE_THRESHOLDS.HIGH_TRANSPORT_MIN_PCT}% threshold.`,
      });
    }
  }

  // Highest-cost city comparison alert
  if (
    cityComparison?.highestCostCity &&
    cityComparison?.lowestCostCity &&
    cityComparison.highestCostCity.stopId !== cityComparison.lowestCostCity.stopId &&
    cityComparison.highestCostCity.cityTotalExpense > 0
  ) {
    const hi = cityComparison.highestCostCity;
    alerts.push({
      id: `highest-city-${hi.stopId}`,
      severity: 'info',
      title: `${hi.cityName} (${hi.cityCode}) Is Your Highest-Spend City`,
      message: `${hi.cityName} accounts for ₹${hi.cityTotalExpense.toLocaleString('en-IN')} (${hi.pctOfNonAirfare}% of city-level lodging, food & ground transport spend).`,
    });
  }

  // Premium selection note
  if (budgetBreakdown?.accommodationCategory === 'premium') {
    alerts.push({
      id: 'premium-acc-note',
      severity: 'info',
      title: 'Premium Accommodation Tier Active',
      message: `Premium lodging is configured at ₹${(budgetBreakdown.totals.accommodationEstimate || 0).toLocaleString('en-IN')} across ${budgetBreakdown.totalNights} night(s). Compare Budget/Standard scenarios below.`,
    });
  }

  // Incomplete/unavailable estimates transparency notice
  const missingAir = budgetBreakdown?.totals?.airfareEstimate === null;
  const missingTrans = transportBreakdown?.totals?.totalLocalTransportEstimate === null;
  const unavailTicketsCount = ticketBreakdown?.unavailableCount || 0;
  if (missingAir || missingTrans || unavailTicketsCount > 0) {
    const missingParts = [];
    if (missingAir) missingParts.push('CatBoost Airfare');
    if (missingTrans) missingParts.push('Local Road Transport');
    if (unavailTicketsCount > 0) {
      missingParts.push(`${unavailTicketsCount} Attraction Ticket Fee(s)`);
    }
    alerts.push({
      id: 'incomplete-categories',
      severity: 'warning',
      title: `Partial Total (${missingParts.join(' & ')} Excluded)`,
      message: `${missingParts.join(', ')} currently unavailable or not entered — excluded from totals without invented values.`,
    });
  }

  return alerts;
}

/**
 * Generates data-backed cost optimization insights by inspecting computed alternative scenarios.
 * Never claims savings are guaranteed and never auto-modifies user selections.
 */
export function generateOptimizationInsights({
  budgetBreakdown,
  transportBreakdown,
  cityComparison,
  scenarios,
}) {
  const insights = [];
  if (!budgetBreakdown || !scenarios?.length) return insights;

  const currentGrand = budgetBreakdown.totals.grandTotalEstimate;
  const pax = Math.max(1, budgetBreakdown.travellers || 1);

  const budgetScen = scenarios.find((s) => s.id === 'budget');
  const standardScen = scenarios.find((s) => s.id === 'standard');

  if (budgetScen && budgetScen.differenceFromCurrent < -500) {
    const altDiff = Math.abs(budgetScen.differenceFromCurrent);
    insights.push({
      id: 'compare-budget-scenario',
      title: 'Compare With Budget Travel Scenario',
      metricBadge: `-₹${altDiff.toLocaleString('en-IN')} modeled difference`,
      description: `Using city Budget defaults across lodging, dining & transit calculates an alternative total of ₹${budgetScen.grandTotalEstimate.toLocaleString('en-IN')} (₹${Math.abs(budgetScen.differencePerTraveller).toLocaleString('en-IN')} less per traveller), keeping current CatBoost airfare unchanged. Actual booking rates vary.`,
    });
  } else if (
    budgetBreakdown.accommodationCategory === 'premium' &&
    standardScen &&
    standardScen.differenceFromCurrent < -500
  ) {
    const altDiff = Math.abs(standardScen.differenceFromCurrent);
    insights.push({
      id: 'compare-standard-scenario',
      title: 'Compare Standard vs Premium Hospitality',
      metricBadge: `-₹${altDiff.toLocaleString('en-IN')} modeled difference`,
      description: `Switching assumptions to Standard tier reduces the modeled estimate to ₹${standardScen.grandTotalEstimate.toLocaleString('en-IN')} (saving ~₹${Math.round(altDiff / pax).toLocaleString('en-IN')} per traveller in planning estimates).`,
    });
  }

  // Transport mode comparison when using Standard/Premium with live road routes
  if (
    transportBreakdown?.totals?.totalLocalTransportEstimate > 0 &&
    budgetScen?.localTransportEstimate !== null &&
    budgetScen.localTransportEstimate < transportBreakdown.totals.totalLocalTransportEstimate
  ) {
    const tDiff =
      transportBreakdown.totals.totalLocalTransportEstimate -
      budgetScen.localTransportEstimate;
    if (tDiff > 200) {
      insights.push({
        id: 'compare-public-transit',
        title: 'Compare Metro/Bus vs Cab Transfers',
        metricBadge: `~₹${tDiff.toLocaleString('en-IN')} transport difference`,
        description: `Switching city ground transit defaults to Budget public transport lowers estimated local travel from ₹${transportBreakdown.totals.totalLocalTransportEstimate.toLocaleString('en-IN')} to ₹${budgetScen.localTransportEstimate.toLocaleString('en-IN')} based on the same Phase 4 road distances.`,
      });
    }
  }

  // Food & Expensive city stay review
  if ((budgetBreakdown.mealsPerDay || 3) > 2 && (budgetBreakdown.totals.foodEstimate || 0) > 0) {
    const oneThirdFood = Math.round(budgetBreakdown.totals.foodEstimate / budgetBreakdown.mealsPerDay);
    insights.push({
      id: 'review-meals-assumption',
      title: 'Review Meals Per Day Assumption',
      metricBadge: `~₹${oneThirdFood.toLocaleString('en-IN')} / meal tier`,
      description: `If hotel breakfast is included with your stay, adjusting Meals/Day from ${budgetBreakdown.mealsPerDay} to ${budgetBreakdown.mealsPerDay - 1} in Food Estimator recalculates dining assumptions proportionally.`,
    });
  }

  if (cityComparison?.highestCostCity && cityComparison.highestCostCity.cityTotalExpense > 0) {
    const top = cityComparison.highestCostCity;
    insights.push({
      id: 'review-top-city',
      title: `Inspect ${top.cityName} (${top.cityCode}) Cost Drivers`,
      metricBadge: `${top.pctOfNonAirfare}% of city spend`,
      description: `${top.cityName} carries ₹${top.accommodationCost.toLocaleString('en-IN')} in lodging and ₹${top.foodCost.toLocaleString('en-IN')} in food across ${top.nights} night(s). Adjusting stay duration or custom nightly rates affects overall budget most noticeably here.`,
    });
  }

  return insights;
}
