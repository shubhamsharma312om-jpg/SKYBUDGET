/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  TRANSPORT_MODE_MAP,
  getCityTransportDefaultSpec,
} from '../data/cityTransportAssumptions';
import {
  parseStrictNonNegativeNumber,
  sanitizePositiveInt,
} from './budgetEstimatorService';

export function createDefaultTransportBudgetState() {
  return {
    defaultMode: 'standard', // 'budget' | 'standard' | 'premium'
    // Per stopId settings: { mode, baseFare, perKmRate, includeAirportTransfers }
    citySettings: {},
  };
}

export function getTransportUnitMultiplier(modeId, travellers) {
  const modeMeta = TRANSPORT_MODE_MAP[modeId] || TRANSPORT_MODE_MAP.standard;
  const safePax = sanitizePositiveInt(travellers, 1, 1, 50);
  if (modeMeta.pricingUnit === 'PER_TRAVELLER') {
    return {
      multiplier: safePax,
      label: `${safePax} passenger ticket${safePax > 1 ? 's' : ''}`,
    };
  }
  const vehicles = Math.ceil(safePax / (modeMeta.vehicleCapacity || 4));
  const unitName = modeId === 'premium' ? 'SUV' : 'cab';
  return {
    multiplier: vehicles,
    label: `${vehicles} ${unitName}${vehicles > 1 ? 's' : ''} (${safePax} pax, max ${modeMeta.vehicleCapacity}/veh)`,
  };
}

/**
 * Calculates local ground transport expenses for a single city using its
 * already-computed Phase 4 route segments.
 *
 * Strict Integrity Guarantees:
 * - Never calculates costs from flight legs.
 * - Deduplicates segments cleanly so no leg (especially return-to-airport) is counted twice.
 * - Never charges straight-line APPROXIMATE_FALLBACK distances as verified road fares:
 *   clearly flags them as approximate & marks cost unavailable.
 */
export function computeCityTransportCost({
  cityWindow,
  routeResult = null,
  travellers = 2,
  cityConfig = {},
  defaultMode = 'standard',
}) {
  const modeId =
    cityConfig.mode && TRANSPORT_MODE_MAP[cityConfig.mode]
      ? cityConfig.mode
      : TRANSPORT_MODE_MAP[defaultMode]
        ? defaultMode
        : 'standard';

  const modeMeta = TRANSPORT_MODE_MAP[modeId];
  const defaultSpec = getCityTransportDefaultSpec(cityWindow?.cityCode, modeId);

  const includeAirportTransfers =
    typeof cityConfig.includeAirportTransfers === 'boolean'
      ? cityConfig.includeAirportTransfers
      : true;

  const parsedBase = parseStrictNonNegativeNumber(cityConfig.baseFare);
  const hasManualBaseFare = !parsedBase.isEmpty;
  const baseFare = hasManualBaseFare
    ? parsedBase.valid
      ? parsedBase.value
      : 0
    : defaultSpec.baseFare;

  const parsedRate = parseStrictNonNegativeNumber(cityConfig.perKmRate);
  const hasManualPerKmRate = !parsedRate.isEmpty;
  const perKmRate = hasManualPerKmRate
    ? parsedRate.valid
      ? parsedRate.value
      : 0
    : defaultSpec.perKmRate;

  const minFare = defaultSpec.minFare;
  const airportTripSurcharge = defaultSpec.airportTripSurcharge;
  const unitInfo = getTransportUnitMultiplier(modeId, travellers);

  const warnings = [];
  if (!parsedBase.valid) {
    warnings.push('Invalid or negative base fare entered; clamped safely to ₹0.');
  }
  if (!parsedRate.valid) {
    warnings.push('Invalid or negative per-km rate entered; clamped safely to ₹0.');
  }

  // No Phase 4 road route exists yet or sightseeing disabled with 0 hours
  const rawSegments = Array.isArray(routeResult?.segments) ? routeResult.segments : [];
  if (!routeResult || rawSegments.length === 0) {
    return {
      stopId: cityWindow?.stopId || '',
      sequenceIndex: (cityWindow?.sequenceIndex ?? 0) + 1,
      cityCode: cityWindow?.cityCode || '',
      cityName: cityWindow?.cityName || '',
      availableHours: cityWindow?.availableHours ?? 0,
      status:
        (cityWindow?.availableHours ?? 0) <= 0 ? 'NO_ITINERARY' : 'ROUTE_UNOPTIMIZED',
      mode: modeId,
      modeMeta,
      includeAirportTransfers,
      baseFare,
      defaultBaseFare: defaultSpec.baseFare,
      hasManualBaseFare,
      perKmRate,
      defaultPerKmRate: defaultSpec.perKmRate,
      hasManualPerKmRate,
      minFare,
      airportTripSurcharge,
      assumptionNote: defaultSpec.assumptionNote,
      unitMultiplier: unitInfo.multiplier,
      unitLabel: unitInfo.label,
      totalRoadDistanceKm: 0,
      airportTransferDistanceKm: 0,
      sightseeingDistanceKm: 0,
      approximateDistanceKm: 0,
      totalLegsCount: 0,
      activeLegsCount: 0,
      airportTransferCost: null,
      sightseeingTransportCost: null,
      totalCityTransportCost: null,
      hasEstimatedCost: false,
      hasApproximateOnly: false,
      missingGeometryCount: 0,
      legBreakdowns: [],
      warnings,
    };
  }

  // Deduplicate segments cleanly by segment index + endpoints + kind so no leg is double-counted
  const seenKeys = new Set();
  const dedupedSegments = [];
  rawSegments.forEach((seg) => {
    const key = `${seg.segmentIndex}|${seg.kind}|${seg.fromId}|${seg.toId}`;
    if (seenKeys.has(key)) {
      return;
    }
    seenKeys.add(key);
    dedupedSegments.push(seg);
  });

  let liveRoadDistanceKm = 0;
  let airportTransferDistanceKm = 0;
  let sightseeingDistanceKm = 0;
  let approximateDistanceKm = 0;
  let airportCostSum = 0;
  let sightseeingCostSum = 0;
  let airportLiveCount = 0;
  let sightseeingLiveCount = 0;
  let approximateCount = 0;
  let invalidDistanceCount = 0;
  let missingGeometryCount = 0;
  let activeLegsCount = 0;

  const legBreakdowns = dedupedSegments.map((seg) => {
    const isAirportLeg =
      seg.kind === 'AIRPORT_TRANSFER' || seg.kind === 'AIRPORT_RETURN';
    const enabled = isAirportLeg ? includeAirportTransfers : true;
    const dist = Number(seg.distanceKm);
    const hasValidDist = Number.isFinite(dist) && dist >= 0;
    const isLiveRoad =
      seg.dataStatus === 'LIVE_ROAD_ROUTE' && hasValidDist;
    const hasGeom = Boolean(seg.hasGeometry && Array.isArray(seg.path) && seg.path.length >= 2);

    if (!hasGeom && enabled) {
      missingGeometryCount += 1;
    }

    if (!enabled) {
      return {
        segmentIndex: seg.segmentIndex,
        kind: seg.kind,
        isAirportLeg,
        fromName: seg.fromName,
        toName: seg.toName,
        distanceKm: hasValidDist ? dist : 0,
        durationMinutes: seg.durationMinutes || 0,
        status: 'DISABLED_BY_USER',
        hasGeometry: hasGeom,
        legCost: 0,
      };
    }

    if (!hasValidDist) {
      invalidDistanceCount += 1;
      return {
        segmentIndex: seg.segmentIndex,
        kind: seg.kind,
        isAirportLeg,
        fromName: seg.fromName,
        toName: seg.toName,
        distanceKm: null,
        durationMinutes: seg.durationMinutes || 0,
        status: 'MISSING_DISTANCE',
        hasGeometry: hasGeom,
        legCost: null,
      };
    }

    if (!isLiveRoad) {
      approximateCount += 1;
      approximateDistanceKm += dist;
      return {
        segmentIndex: seg.segmentIndex,
        kind: seg.kind,
        isAirportLeg,
        fromName: seg.fromName,
        toName: seg.toName,
        distanceKm: dist,
        durationMinutes: seg.durationMinutes || 0,
        status: 'APPROXIMATE_UNAVAILABLE',
        hasGeometry: false,
        legCost: null,
      };
    }

    activeLegsCount += 1;
    liveRoadDistanceKm += dist;
    if (isAirportLeg) {
      airportTransferDistanceKm += dist;
    } else {
      sightseeingDistanceKm += dist;
    }

    const rawSingleUnit = baseFare + dist * perKmRate;
    const effectiveMin = hasManualBaseFare || hasManualPerKmRate ? baseFare : minFare;
    const withMin = Math.max(effectiveMin, rawSingleUnit);
    const withSurcharge = isAirportLeg ? withMin + airportTripSurcharge : withMin;
    const singleUnitLegCost = Math.max(0, Math.round(withSurcharge));
    const legCost = singleUnitLegCost * unitInfo.multiplier;

    if (isAirportLeg) {
      airportCostSum += legCost;
      airportLiveCount += 1;
    } else {
      sightseeingCostSum += legCost;
      sightseeingLiveCount += 1;
    }

    return {
      segmentIndex: seg.segmentIndex,
      kind: seg.kind,
      isAirportLeg,
      fromName: seg.fromName,
      toName: seg.toName,
      distanceKm: dist,
      durationMinutes: seg.durationMinutes || 0,
      status: hasGeom ? 'ESTIMATED_LIVE_ROAD' : 'ESTIMATED_NO_GEOMETRY',
      hasGeometry: hasGeom,
      legCost,
    };
  });

  if (approximateCount > 0) {
    warnings.push(
      `${approximateCount} leg(s) only had approximate straight-line fallback distance (${approximateDistanceKm.toFixed(1)} km) because live road routing was unavailable — omitted from fare total.`
    );
  }
  if (invalidDistanceCount > 0) {
    warnings.push(
      `${invalidDistanceCount} leg(s) had missing road distance and were marked unavailable.`
    );
  }
  if (missingGeometryCount > 0 && approximateCount === 0) {
    warnings.push(
      `${missingGeometryCount} road leg(s) lack detailed map polyline geometry.`
    );
  }

  const hasAnyLivePricedLeg = activeLegsCount > 0;
  const totalCityTransportCost = hasAnyLivePricedLeg
    ? airportCostSum + sightseeingCostSum
    : null;

  let status = 'ESTIMATED';
  if (!hasAnyLivePricedLeg) {
    if (!includeAirportTransfers && dedupedSegments.every((s) => s.kind !== 'SIGHTSEEING')) {
      status = 'TRANSFERS_DISABLED';
    } else if (approximateCount > 0 || invalidDistanceCount > 0) {
      status = 'DISTANCE_UNAVAILABLE';
    } else {
      status = 'UNAVAILABLE';
    }
  } else if (approximateCount > 0 || invalidDistanceCount > 0) {
    status = 'PARTIAL_ESTIMATE';
  }

  return {
    stopId: cityWindow?.stopId || '',
    sequenceIndex: (cityWindow?.sequenceIndex ?? 0) + 1,
    cityCode: cityWindow?.cityCode || '',
    cityName: cityWindow?.cityName || '',
    availableHours: cityWindow?.availableHours ?? 0,
    status,
    mode: modeId,
    modeMeta,
    includeAirportTransfers,
    baseFare,
    defaultBaseFare: defaultSpec.baseFare,
    hasManualBaseFare,
    perKmRate,
    defaultPerKmRate: defaultSpec.perKmRate,
    hasManualPerKmRate,
    minFare,
    airportTripSurcharge,
    assumptionNote: defaultSpec.assumptionNote,
    unitMultiplier: unitInfo.multiplier,
    unitLabel: unitInfo.label,
    totalRoadDistanceKm: Math.round(liveRoadDistanceKm * 100) / 100,
    airportTransferDistanceKm: Math.round(airportTransferDistanceKm * 100) / 100,
    sightseeingDistanceKm: Math.round(sightseeingDistanceKm * 100) / 100,
    approximateDistanceKm: Math.round(approximateDistanceKm * 100) / 100,
    totalLegsCount: dedupedSegments.length,
    activeLegsCount,
    airportTransferCost:
      includeAirportTransfers && airportLiveCount > 0
        ? airportCostSum
        : !includeAirportTransfers
          ? 0
          : null,
    sightseeingTransportCost: sightseeingLiveCount > 0 ? sightseeingCostSum : null,
    totalCityTransportCost,
    hasEstimatedCost: hasAnyLivePricedLeg,
    hasApproximateOnly: !hasAnyLivePricedLeg && approximateCount > 0,
    missingGeometryCount,
    legBreakdowns,
    warnings,
  };
}

/**
 * Aggregates city-wise local transportation estimates across the entire journey.
 */
export function computeMultiCityTransportBudget({
  validationResult,
  cityRoutesByStopId = {},
  transportState,
}) {
  const safeState = transportState || createDefaultTransportBudgetState();
  const defaultMode = safeState.defaultMode || 'standard';
  const travellers = sanitizePositiveInt(validationResult?.travellers, 1, 1, 12);
  const cityWindows = validationResult?.cityWindows || [];
  const citySettingsMap = safeState.citySettings || {};

  let totalLocalTransportEstimate = 0;
  let totalLiveRoadKm = 0;
  let totalAirportTransferCost = 0;
  let totalSightseeingCost = 0;
  let estimatedCitiesCount = 0;
  let unavailableOrPendingCitiesCount = 0;

  const cityTransports = cityWindows.map((cw) => {
    const result = computeCityTransportCost({
      cityWindow: cw,
      routeResult: cityRoutesByStopId[cw.stopId] || null,
      travellers,
      cityConfig: citySettingsMap[cw.stopId] || {},
      defaultMode,
    });

    if (result.hasEstimatedCost && typeof result.totalCityTransportCost === 'number') {
      totalLocalTransportEstimate += result.totalCityTransportCost;
      totalLiveRoadKm += result.totalRoadDistanceKm;
      totalAirportTransferCost += result.airportTransferCost || 0;
      totalSightseeingCost += result.sightseeingTransportCost || 0;
      estimatedCitiesCount += 1;
    } else if (cw.availableHours > 0) {
      unavailableOrPendingCitiesCount += 1;
    }
    return result;
  });

  const hasAnyEstimatedTransport = estimatedCitiesCount > 0;

  return {
    defaultMode,
    travellers,
    cityTransports,
    totals: {
      totalLocalTransportEstimate: hasAnyEstimatedTransport
        ? totalLocalTransportEstimate
        : null,
      totalAirportTransferCost: hasAnyEstimatedTransport
        ? totalAirportTransferCost
        : null,
      totalSightseeingCost: hasAnyEstimatedTransport ? totalSightseeingCost : null,
      totalLiveRoadKm: Math.round(totalLiveRoadKm * 100) / 100,
      estimatedCitiesCount,
      unavailableOrPendingCitiesCount,
      allActiveCitiesEstimated:
        estimatedCitiesCount > 0 && unavailableOrPendingCitiesCount === 0,
    },
  };
}
