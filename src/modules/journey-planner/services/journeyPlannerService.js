/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  buildCatBoostPredictionPayload,
  formatCatBoostLabel,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';
import {
  checkCatBoostHealth,
  predictAirfare,
} from '../../../services/predictionService';
import { formatMinutesText } from '../../india-explorer/services/routingService';
import {
  FLIGHT_PLANNING_WINDOWS,
  diffCalendarDays,
  getSuggestedArrivalTimeSlot,
} from './journeyValidation';

/**
 * Predicts airfare for a single multi-city flight leg using the existing CatBoost endpoint.
 * Never fabricates fallback fares when the backend/CatBoost service is unavailable.
 */
export async function estimateSingleLegFare({
  leg,
  bookingDate,
  travellers = 1,
  signal = null,
}) {
  if (!leg || !leg.catBoostReady) {
    return {
      legId: leg?.legId || '',
      status: 'INVALID_INPUT',
      perTravellerFare: null,
      totalFare: null,
      error: 'Fix flight route or departure date validation errors before estimating.',
      payload: null,
      modelName: null,
      isEstimateOnly: true,
    };
  }

  const arrivalTime =
    leg.arrivalTime ||
    getSuggestedArrivalTimeSlot(leg.departureTime, leg.duration);

  const payload = buildCatBoostPredictionPayload({
    airline: leg.airline,
    flight: leg.flight,
    sourceCity: leg.sourceCity,
    destinationCity: leg.destinationCity,
    departureTime: leg.departureTime,
    arrivalTime,
    stops: leg.stops,
    classType: leg.classType,
    duration: leg.duration,
    bookingDate,
    departureDate: leg.departureDate,
  });

  try {
    const res = await predictAirfare(payload, {
      recordHistory: false,
      departureDate: leg.departureDate,
      bookingDate,
      origin: 'india-explorer-multi-city',
      useCache: true,
      signal,
    });

    const unitFare = Math.round(Number(res.predicted_price));
    const pax = Math.max(1, Number(travellers || 1));

    return {
      legId: leg.legId,
      status: 'ESTIMATED',
      perTravellerFare: unitFare,
      totalFare: unitFare * pax,
      currency: res.currency || 'INR',
      modelName: res.model_name || 'CatBoost Regressor',
      predictedAt: res.timestamp || new Date().toISOString(),
      payload,
      error: null,
      isEstimateOnly: true,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    return {
      legId: leg.legId,
      status: 'UNAVAILABLE',
      perTravellerFare: null,
      totalFare: null,
      modelName: null,
      payload,
      error:
        err?.message ||
        'CatBoost prediction service is currently unavailable. No fake estimate generated.',
      isEstimateOnly: true,
    };
  }
}

/**
 * Estimates fares for all valid consecutive flight legs via the existing CatBoost service.
 */
export async function estimateMultiCityFlightFares({
  validationResult,
  signal = null,
}) {
  const legs = validationResult?.legs || [];
  const travellers = Number(validationResult?.travellers || 1);
  const bookingDate = validationResult?.bookingDate;

  const health = await checkCatBoostHealth({ retries: 2, delayMs: 1200 });
  const results = await Promise.all(
    legs.map((leg) =>
      estimateSingleLegFare({
        leg,
        bookingDate,
        travellers,
        signal,
      })
    )
  );

  const estimatesByLegId = {};
  let totalEstimatedAirfare = 0;
  let estimatedCount = 0;
  let unavailableCount = 0;
  let invalidCount = 0;

  results.forEach((item) => {
    estimatesByLegId[item.legId] = item;
    if (item.status === 'ESTIMATED' && typeof item.totalFare === 'number') {
      totalEstimatedAirfare += item.totalFare;
      estimatedCount += 1;
    } else if (item.status === 'UNAVAILABLE') {
      unavailableCount += 1;
    } else {
      invalidCount += 1;
    }
  });

  return {
    health,
    estimatesByLegId,
    totalEstimatedAirfare: estimatedCount > 0 ? totalEstimatedAirfare : null,
    estimatedCount,
    unavailableCount,
    invalidCount,
    allEstimated: legs.length > 0 && estimatedCount === legs.length,
  };
}

/**
 * Computes a curved visual arc between two airports so flight connections are
 * clearly distinguished from local ground-road polylines on the map.
 */
export function buildFlightArcCoordinates(originPos, destPos, steps = 32) {
  if (
    !originPos ||
    !destPos ||
    !Number.isFinite(originPos.lat) ||
    !Number.isFinite(originPos.lng) ||
    !Number.isFinite(destPos.lat) ||
    !Number.isFinite(destPos.lng)
  ) {
    return [];
  }

  const lat1 = originPos.lat;
  const lng1 = originPos.lng;
  const lat2 = destPos.lat;
  const lng2 = destPos.lng;

  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const dist = Math.hypot(dLat, dLng) || 1;
  // Perpendicular arc offset (~14% of chord length) pointing gently northward/outward
  const curveScale = Math.min(3.5, dist * 0.16);
  const ctrlLat = midLat + (-dLng / dist) * curveScale + Math.abs(dLat) * 0.04;
  const ctrlLng = midLng + (dLat / dist) * curveScale;

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    pts.push({
      lat: inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2,
      lng: inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2,
    });
  }
  return pts;
}

/**
 * Dynamically builds a chronological Day-by-Day Multi-City Journey Timeline
 * from selected dates, flight planning windows, and Phase 4 city road routes.
 */
export function buildChronologicalJourneyTimeline({
  validationResult,
  legEstimatesById = {},
  cityRoutesByStopId = {},
  selectedAttractionsByStopId = {},
}) {
  if (!validationResult || !validationResult.cityWindows?.length) {
    return [];
  }

  const legs = validationResult.legs || [];
  const cityWindows = validationResult.cityWindows || [];
  const startIso = validationResult.startDate;
  const events = [];

  // 1. Add origin sightseeing / journey start events
  const originWin = cityWindows[0];
  if (originWin) {
    const originRoute = cityRoutesByStopId[originWin.stopId] || null;
    const originPicks = selectedAttractionsByStopId[originWin.stopId] || [];

    if (originWin.availableHours > 0 && (originRoute || originPicks.length > 0)) {
      events.push({
        date: originWin.arrivalDate || startIso,
        sortOrder: 10,
        type: 'CITY_SIGHTSEEING',
        cityCode: originWin.cityCode,
        cityName: originWin.cityName,
        title: `${originWin.cityName} Origin Sightseeing`,
        subtitle: originRoute
          ? `${originRoute.summary.selectedAttractionsCount} stops · ${originRoute.summary.totalRoadDistanceKm} km road (${formatMinutesText(originRoute.summary.totalOverallMinutes)} total)`
          : `${originPicks.length} attraction(s) selected (route not calculated yet)`,
        timeLabel: originRoute
          ? `${originRoute.config.startTimeText} – ${originRoute.config.endTimeText}`
          : 'Pre-departure window',
        isAssumedTiming: true,
        routeResult: originRoute,
        windowInfo: originWin,
      });
    } else if (legs[0]) {
      events.push({
        date: legs[0].departureDate,
        sortOrder: 5,
        type: 'JOURNEY_START',
        cityCode: originWin.cityCode,
        cityName: originWin.cityName,
        title: `Journey Starts at ${originWin.hub?.name || originWin.cityName} (${originWin.cityCode})`,
        subtitle: 'Origin airport check-in and outbound departure.',
        timeLabel:
          FLIGHT_PLANNING_WINDOWS[legs[0].departureTime]?.label ||
          'Planned departure window',
        isAssumedTiming: true,
        windowInfo: originWin,
      });
    }
  }

  // 2. Add each flight leg + destination arrival/sightseeing/rest periods
  legs.forEach((leg, idx) => {
    const est = legEstimatesById[leg.legId] || null;
    const depWin = FLIGHT_PLANNING_WINDOWS[leg.departureTime];
    const arrSlot =
      leg.arrivalTime || getSuggestedArrivalTimeSlot(leg.departureTime, leg.duration);
    const arrWin = FLIGHT_PLANNING_WINDOWS[arrSlot];

    events.push({
      date: leg.departureDate,
      sortOrder: 20 + idx * 10,
      type: 'FLIGHT_LEG',
      cityCode: leg.destinationCity,
      cityName: leg.destinationCity,
      leg,
      estimate: est,
      title: `Flight ${leg.legIndex}: ${leg.sourceCity} (${leg.originHub?.code || ''}) → ${leg.destinationCity} (${leg.destHub?.code || ''})`,
      subtitle: `${formatCatBoostLabel(leg.airline)} · ${leg.classType} · ${formatCatBoostLabel(leg.stops)} · ~${leg.duration} hr flight`,
      timeLabel: `Depart ~${depWin?.shortLabel || leg.departureTime} → Arrive ~${arrWin?.shortLabel || arrSlot} (Assumed planning slot)`,
      isAssumedTiming: true,
    });

    if (!leg.isReturnLeg) {
      const destWin = cityWindows[leg.legIndex]; // cityWindows[1] matches leg 1, etc.
      if (destWin) {
        const cityRoute = cityRoutesByStopId[destWin.stopId] || null;
        const selectedPicks = selectedAttractionsByStopId[destWin.stopId] || [];
        const stayDays =
          destWin.arrivalDate && destWin.departureDate
            ? Math.max(0, diffCalendarDays(destWin.arrivalDate, destWin.departureDate) ?? 0)
            : 1;
        const sightseeingDate =
          stayDays >= 2 && idx + 1 < legs.length && legs[idx + 1]?.departureDate
            ? destWin.arrivalDate
            : destWin.arrivalDate;

        if (cityRoute) {
          events.push({
            date: sightseeingDate,
            sortOrder: 25 + idx * 10,
            type: 'CITY_SIGHTSEEING',
            cityCode: destWin.cityCode,
            cityName: destWin.cityName,
            title: `${destWin.cityName} Local Sightseeing Loop (${destWin.cityCode} → ${cityRoute.summary.selectedAttractionsCount} Stops → ${destWin.cityCode})`,
            subtitle: `${cityRoute.summary.totalRoadDistanceKm} km live road · ${formatMinutesText(cityRoute.summary.totalDrivingMinutes)} drive + ${formatMinutesText(cityRoute.summary.totalVisitMinutes)} visit · Provider: ${cityRoute.routingProvider}`,
            timeLabel: `${cityRoute.config.startTimeText} – ${cityRoute.config.endTimeText} (Estimated local loop)`,
            isAssumedTiming: true,
            routeResult: cityRoute,
            windowInfo: destWin,
          });
        } else {
          events.push({
            date: destWin.arrivalDate,
            sortOrder: 25 + idx * 10,
            type: 'CITY_SIGHTSEEING_PENDING',
            cityCode: destWin.cityCode,
            cityName: destWin.cityName,
            title: `${destWin.cityName} (${destWin.cityCode}) Sightseeing Window`,
            subtitle:
              selectedPicks.length > 0
                ? `${selectedPicks.length} attraction(s) chosen — optimize road route to populate turn-by-turn ground distances.`
                : `${destWin.windowReason} (${destWin.availableHours} hr available). Select attractions in Step 4.`,
            timeLabel: `${destWin.availableHours} hr realistic window`,
            isAssumedTiming: true,
            windowInfo: destWin,
          });
        }

        if (stayDays >= 1) {
          events.push({
            date: destWin.arrivalDate,
            sortOrder: 29 + idx * 10,
            type: 'REST_PERIOD',
            cityCode: destWin.cityCode,
            cityName: destWin.cityName,
            title: `${destWin.cityName} Hotel / Overnight Rest Period (${stayDays} Night${stayDays > 1 ? 's' : ''})`,
            subtitle:
              'Overnight recovery window between sightseeing & next travel day (accommodation & food budgets excluded in Phase 5).',
            timeLabel: 'Night rest window',
            isAssumedTiming: true,
          });
        }
      }
    }
  });

  // Sort chronologically by ISO date + intraday sortOrder, then group by calendar day
  const sorted = [...events].sort((a, b) => {
    const da = a.date || '9999-99-99';
    const db = b.date || '9999-99-99';
    if (da !== db) return da.localeCompare(db);
    return a.sortOrder - b.sortOrder;
  });

  const dayMap = new Map();
  sorted.forEach((ev) => {
    const key = ev.date || 'Unscheduled';
    if (!dayMap.has(key)) {
      dayMap.set(key, []);
    }
    dayMap.get(key).push(ev);
  });

  const days = [];
  let dayCounter = 1;
  for (const [dateStr, dayEvents] of dayMap.entries()) {
    const dayNum =
      startIso && dateStr !== 'Unscheduled'
        ? (diffCalendarDays(startIso, dateStr) ?? dayCounter - 1) + 1
        : dayCounter;
    const citiesOnDay = Array.from(new Set(dayEvents.map((e) => e.cityName))).join(' → ');
    days.push({
      dayNumber: Math.max(1, dayNum),
      date: dateStr,
      citiesLabel: citiesOnDay,
      events: dayEvents,
    });
    dayCounter += 1;
  }

  return days;
}

/**
 * Computes complete Journey Summary metrics across all cities, flights, and Phase 4 road routes.
 * Excludes hotel/accommodation/food pricing strictly per Phase 5 specification.
 */
export function computeJourneySummary({
  validationResult,
  legEstimatesById = {},
  cityRoutesByStopId = {},
}) {
  const cityWindows = validationResult?.cityWindows || [];
  const legs = validationResult?.legs || [];
  const travellers = validationResult?.travellers || 1;

  let totalEstimatedAirfare = 0;
  let estimatedFlightsCount = 0;
  legs.forEach((leg) => {
    const est = legEstimatesById[leg.legId];
    if (est?.status === 'ESTIMATED' && typeof est.totalFare === 'number') {
      totalEstimatedAirfare += est.totalFare;
      estimatedFlightsCount += 1;
    }
  });

  let totalRoadDistanceKm = 0;
  let totalDrivingMinutes = 0;
  let totalSightseeingMinutes = 0;
  let totalSelectedAttractions = 0;
  let optimizedCitiesCount = 0;

  const citySummaries = cityWindows.map((cw) => {
    const route = cityRoutesByStopId[cw.stopId] || null;
    if (route) {
      optimizedCitiesCount += 1;
      totalRoadDistanceKm += route.summary.totalRoadDistanceKm || 0;
      totalDrivingMinutes += route.summary.totalDrivingMinutes || 0;
      totalSightseeingMinutes += route.summary.totalVisitMinutes || 0;
      totalSelectedAttractions += route.summary.selectedAttractionsCount || 0;
    }
    return {
      stopId: cw.stopId,
      sequenceIndex: cw.sequenceIndex + 1,
      cityCode: cw.cityCode,
      cityName: cw.cityName,
      arrivalDate: cw.arrivalDate,
      departureDate: cw.departureDate,
      availableHours: cw.availableHours,
      optimized: Boolean(route),
      stopsCount: route?.summary?.selectedAttractionsCount || 0,
      roadDistanceKm: route?.summary?.totalRoadDistanceKm || 0,
      drivingMinutes: route?.summary?.totalDrivingMinutes || 0,
      visitMinutes: route?.summary?.totalVisitMinutes || 0,
      dataStatus: route?.dataStatus || null,
      routingProvider: route?.routingProvider || null,
      exceedsBudget: Boolean(route?.summary?.exceedsTimeBudget),
    };
  });

  return {
    stopsInSequenceCount: cityWindows.length,
    uniqueCitiesCount: validationResult?.uniqueCitiesCount || 0,
    flightLegsCount: legs.length,
    travellers,
    totalEstimatedAirfare: estimatedFlightsCount > 0 ? totalEstimatedAirfare : null,
    estimatedFlightsCount,
    allFlightsEstimated: legs.length > 0 && estimatedFlightsCount === legs.length,
    totalRoadDistanceKm: Math.round(totalRoadDistanceKm * 100) / 100,
    totalDrivingMinutes,
    totalSightseeingMinutes,
    totalSelectedAttractions,
    optimizedCitiesCount,
    journeyDurationDays: validationResult?.totalCalendarDays || 1,
    startDate: validationResult?.startDate || null,
    endDate: validationResult?.endDate || null,
    citySummaries,
  };
}
