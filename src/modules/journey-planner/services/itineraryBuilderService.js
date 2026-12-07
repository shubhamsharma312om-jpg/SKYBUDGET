/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  addDaysToIso,
  formatCatBoostLabel,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';
import { formatINR } from '../../../shared/utilities/formatters';
import { formatMinutesText, formatTimeOfDay } from '../../india-explorer/services/routingService';
import {
  FLIGHT_PLANNING_WINDOWS,
  diffCalendarDays,
  getSuggestedArrivalTimeSlot,
} from './journeyValidation';

/**
 * Computes automatic balanced day-offset distribution (0 .. spanDays-1) for a city's
 * ordered stops, respecting capacity per day (~420 min sightseeing+drive threshold).
 */
export function computeAutoDayOffsetsForCity(itineraryStops = [], spanDays = 1) {
  const result = {};
  const safeDays = Math.max(1, Number(spanDays) || 1);
  if (safeDays <= 1 || itineraryStops.length === 0) {
    itineraryStops.forEach((st) => {
      result[st.place.id] = 0;
    });
    return result;
  }

  // Spread stops evenly across available days without exceeding balanced daily time
  const targetPerDay = Math.ceil(itineraryStops.length / safeDays);
  let curDay = 0;
  let countInDay = 0;
  let minsInDay = 0;

  itineraryStops.forEach((st) => {
    const estStopMins = (st.visitDurationMinutes || 60) + (st.incomingDriveMinutes || 20);
    if (
      curDay < safeDays - 1 &&
      (countInDay >= targetPerDay || (countInDay > 0 && minsInDay + estStopMins > 420))
    ) {
      curDay += 1;
      countInDay = 0;
      minsInDay = 0;
    }
    result[st.place.id] = curDay;
    countInDay += 1;
    minsInDay += estStopMins;
  });

  return result;
}

/**
 * Builds the rich Phase 10 Day-Wise Intelligent Itinerary integrating:
 * - Flights + CatBoost fare estimates (with honest assumed timing windows)
 * - Phase 4 road routes, visit durations & verified opening hours
 * - Meal break windows (Breakfast / Lunch / Dinner), hotel rest periods & overnight stays
 * - Per-day expenditure breakdown (flights, lodging night rate, daily food, transport, tickets)
 * - Smart daily warnings (overloaded day, tight transfer, hours conflict, missing info)
 */
export function buildIntelligentDayWiseItinerary({
  validationResult,
  legEstimatesById = {},
  cityRoutesByStopId = {},
  selectedAttractionsByStopId = {},
  budgetBreakdown = null,
  transportBreakdown = null,
  ticketBreakdown = null,
  cityStartTimeByStopId = {},
  cityPaceByStopId = {},
  attractionDayOffsetByStopId = {},
}) {
  if (!validationResult || !validationResult.cityWindows?.length) {
    return [];
  }

  const legs = validationResult.legs || [];
  const cityWindows = validationResult.cityWindows || [];
  const travellers = validationResult.travellers || 1;
  const startIso = validationResult.startDate;

  const cityBudgetMap = new Map(
    (budgetBreakdown?.cityBudgets || []).map((cb) => [cb.stopId, cb])
  );
  const cityTransportMap = new Map(
    (transportBreakdown?.cityTransports || []).map((ct) => [ct.stopId, ct])
  );
  const cityTicketMap = new Map(
    (ticketBreakdown?.cityTicketBreakdowns || []).map((tc) => [tc.stopId, tc])
  );

  // Store events organized cleanly by date string
  const dayRecordsMap = new Map();
  const ensureDayRecord = (dateStr, fallbackOrder = 1) => {
    const key = dateStr || 'Unscheduled';
    if (!dayRecordsMap.has(key)) {
      const dayNumber =
        startIso && key !== 'Unscheduled'
          ? Math.max(1, (diffCalendarDays(startIso, key) ?? fallbackOrder - 1) + 1)
          : fallbackOrder;
      dayRecordsMap.set(key, {
        dayNumber,
        date: key,
        citiesSet: new Set(),
        events: [],
        sightseeingStops: [],
        warnings: [],
        costs: {
          airfare: 0,
          accommodation: 0,
          food: 0,
          transport: 0,
          tickets: 0,
          hasUnavailableAirfare: false,
          hasUnavailableTransport: false,
          hasUnavailableTickets: false,
        },
        totalRoadDistanceKm: 0,
        totalDrivingMinutes: 0,
        totalVisitMinutes: 0,
      });
    }
    return dayRecordsMap.get(key);
  };

  // Helper to allocate city sightseeing stops + transport + tickets + meals + lodging across spanDays
  const populateCityStayAndSightseeing = (cw, defaultStartDate, spanDays, sortBase) => {
    const cityRoute = cityRoutesByStopId[cw.stopId] || null;
    const selectedPicks = selectedAttractionsByStopId[cw.stopId] || [];
    const cb = cityBudgetMap.get(cw.stopId) || null;
    const ct = cityTransportMap.get(cw.stopId) || null;
    const tc = cityTicketMap.get(cw.stopId) || null;

    const effectiveStartMin =
      cityStartTimeByStopId[cw.stopId] || cw.recommendedStartMinutes || 540;
    const pace = cityPaceByStopId[cw.stopId] || 'balanced';
    const customOffsets = attractionDayOffsetByStopId[cw.stopId] || null;
    const itineraryStops = cityRoute?.itineraryStops || [];
    const segments = cityRoute?.segments || [];

    const autoOffsets = computeAutoDayOffsetsForCity(itineraryStops, spanDays);
    const activeOffsets = customOffsets
      ? { ...autoOffsets, ...customOffsets }
      : autoOffsets;

    // Distribute stops across days
    const stopsByDayIdx = new Map();
    for (let d = 0; d < spanDays; d++) {
      stopsByDayIdx.set(d, []);
    }
    itineraryStops.forEach((st) => {
      const rawOffset = Number(activeOffsets[st.place.id] ?? 0);
      const clampedDay = Math.min(Math.max(0, rawOffset), Math.max(0, spanDays - 1));
      stopsByDayIdx.get(clampedDay).push(st);
    });

    // Allocate daily hospitality share from actual city budgets (exact split, no fake charges)
    const nightlyAcc = cb?.accommodation?.calcNights > 0
      ? Math.round(cb.accommodation.subtotal / Math.max(1, spanDays))
      : 0;
    const dailyFood = cb?.food?.calcFoodDays > 0
      ? Math.round(cb.food.subtotal / Math.max(1, spanDays))
      : 0;

    // Build ticket map per placeId
    const ticketByPlaceId = new Map(
      (tc?.items || []).map((item) => [item.placeId, item])
    );

    for (let dIdx = 0; dIdx < spanDays; dIdx++) {
      const curDate = defaultStartDate
        ? addDaysToIso(defaultStartDate, dIdx) || 'Unscheduled'
        : 'Unscheduled';
      const dayRec = ensureDayRecord(curDate, dIdx + 1);
      dayRec.citiesSet.add(`${cw.cityName} (${cw.cityCode})`);

      // Track cityWarnings propagated to first day of stay
      if (dIdx === 0 && cw.warnings?.length) {
        cw.warnings.forEach((w) =>
          dayRec.warnings.push({ severity: 'warning', text: w })
        );
      }

      // Daily accommodation & food allocations
      if (cb?.accommodation?.calcNights > 0 && dIdx < cb.accommodation.calcNights) {
        dayRec.costs.accommodation +=
          cb.accommodation.rooms * cb.accommodation.ratePerRoomPerNight;
      }
      if (dailyFood > 0 && dIdx < (cb?.food?.calcFoodDays || spanDays)) {
        dayRec.costs.food += dailyFood;
      }

      const dayStops = stopsByDayIdx.get(dIdx) || [];

      // Morning meal suggestion when food days > 0
      if (dIdx > 0 && dailyFood > 0) {
        dayRec.events.push({
          sortOrder: sortBase + dIdx * 100 + 2,
          type: 'MEAL_BREAK',
          cityCode: cw.cityCode,
          cityName: cw.cityName,
          title: `Morning Breakfast Window (${cw.cityName})`,
          subtitle: `Suggested meal break before sightseeing (${cb?.food?.mealsPerDay || 3} meals/day plan · ${travellers} pax).`,
          timeLabel: '08:00 AM – 08:45 AM (Planned meal)',
        });
      }

      if (cityRoute && dayStops.length > 0) {
        // Compute local day clock starting at cityStartTimeMinutes (adjusted on multi-day splits)
        let cursorMin = dIdx === 0 ? effectiveStartMin : 540;
        let dayRoadKm = 0;
        let dayDriveMins = 0;
        let dayVisitMins = 0;
        let lunchInserted = false;

        dayStops.forEach((st, sIdx) => {
          // Match incoming segment from routeResult or previous stop
          const matchingSeg =
            segments.find((seg) => seg.toId === st.place.id) || null;
          const driveMins = matchingSeg ? matchingSeg.durationMinutes : st.incomingDriveMinutes || 20;
          const legKm = matchingSeg ? matchingSeg.distanceKm : st.incomingDistanceKm || 0;

          if (!lunchInserted && cursorMin >= 740 && cursorMin <= 840) {
            dayRec.events.push({
              sortOrder: sortBase + dIdx * 100 + 20 + sIdx * 2,
              type: 'MEAL_BREAK',
              cityCode: cw.cityCode,
              cityName: cw.cityName,
              title: `Midday Lunch Break (${cw.cityName})`,
              subtitle: `Included in ${cw.cityName} daily dining allowance (${formatINR(cb?.food?.ratePerPersonPerDay || 0)}/person/day baseline).`,
              timeLabel: `${formatTimeOfDay(cursorMin)} – ${formatTimeOfDay(cursorMin + 45)} (Planned meal)`,
            });
            cursorMin += 45;
            lunchInserted = true;
          }

          const arrMin = cursorMin + driveMins;
          const stayMin = st.visitDurationMinutes || 60;
          const depMin = arrMin + stayMin;

          dayRoadKm += legKm;
          dayDriveMins += driveMins;
          dayVisitMins += stayMin;

          const tkItem = ticketByPlaceId.get(st.place.id);
          if (tkItem) {
            if (tkItem.isAvailable) {
              dayRec.costs.tickets += tkItem.groupTotal || 0;
            } else {
              dayRec.costs.hasUnavailableTickets = true;
            }
          }

          if (
            st.scheduleFitStatus === 'OUTSIDE_HOURS' ||
            st.scheduleFitStatus === 'CLOSED_TODAY'
          ) {
            dayRec.warnings.push({
              severity: 'warning',
              text: `${st.place.name}: Scheduled time (${formatTimeOfDay(arrMin)}) falls outside verified Google Places opening hours.`,
            });
          } else if (st.scheduleFitStatus === 'UNVERIFIED_HOURS') {
            dayRec.warnings.push({
              severity: 'info',
              text: `${st.place.name}: Opening hours unverified via Google Places API — confirm locally.`,
            });
          }

          dayRec.sightseeingStops.push({
            stopId: cw.stopId,
            cityCode: cw.cityCode,
            cityName: cw.cityName,
            hub: cw.hub,
            sequence: st.sequence,
            dayOffset: dIdx,
            maxDaySpan: spanDays,
            place: st.place,
            driveMinutes: driveMins,
            distanceKm: legKm,
            arrivalTimeText: formatTimeOfDay(arrMin),
            departureTimeText: formatTimeOfDay(depMin),
            visitDurationMinutes: stayMin,
            scheduleFitStatus: st.scheduleFitStatus,
            scheduleFitLabel: st.scheduleFitLabel,
            ticketItem: tkItem || null,
          });

          cursorMin = depMin;
        });

        // Add return-to-airport road leg on final sightseeing day if active
        const returnSeg = segments.find((s) => s.kind === 'AIRPORT_RETURN');
        if (returnSeg && dIdx === spanDays - 1) {
          dayRoadKm += returnSeg.distanceKm || 0;
          dayDriveMins += returnSeg.durationMinutes || 0;
        }

        // Pro-rate live city road transport cost cleanly across active sightseeing days (exact total preserved)
        if (ct?.hasEstimatedCost && typeof ct.totalCityTransportCost === 'number') {
          const activeDays = Array.from(stopsByDayIdx.values()).filter((arr) => arr.length > 0).length || 1;
          dayRec.costs.transport += Math.round(ct.totalCityTransportCost / activeDays);
        } else if (dayStops.length > 0) {
          dayRec.costs.hasUnavailableTransport = true;
        }

        dayRec.totalRoadDistanceKm = Math.round((dayRec.totalRoadDistanceKm + dayRoadKm) * 100) / 100;
        dayRec.totalDrivingMinutes += dayDriveMins;
        dayRec.totalVisitMinutes += dayVisitMins;

        const dayTotalActiveMins = dayDriveMins + dayVisitMins;
        if (dayTotalActiveMins > 510) {
          dayRec.warnings.push({
            severity: 'warning',
            text: `Overloaded Day: ${formatMinutesText(dayTotalActiveMins)} active travel + sightseeing in ${cw.cityName}. Move stop(s) to another day or switch to Compact pace.`,
          });
        }
        if (dayTotalActiveMins > cw.availableHours * 60 && spanDays === 1) {
          dayRec.warnings.push({
            severity: 'warning',
            text: `Insufficient Time Window: ${formatMinutesText(dayTotalActiveMins)} planned exceeds ${cw.cityName}'s ${cw.availableHours}h realistic window.`,
          });
        }

        dayRec.events.push({
          sortOrder: sortBase + dIdx * 100 + 25,
          type: 'CITY_SIGHTSEEING',
          stopId: cw.stopId,
          cityCode: cw.cityCode,
          cityName: cw.cityName,
          hub: cw.hub,
          pace,
          startTimeMinutes: effectiveStartMin,
          spanDays,
          dayOffset: dIdx,
          title: `${cw.cityName} Sightseeing Schedule (${dayStops.length} Stop${dayStops.length > 1 ? 's' : ''})`,
          subtitle: `${dayRoadKm.toFixed(1)} km road · ${formatMinutesText(dayDriveMins)} drive + ${formatMinutesText(dayVisitMins)} sightseeing · Pace: ${pace}`,
          timeLabel: `${formatTimeOfDay(dIdx === 0 ? effectiveStartMin : 540)} – ${formatTimeOfDay(cursorMin)}`,
          dayStops: dayRec.sightseeingStops.filter(
            (x) => x.stopId === cw.stopId && x.dayOffset === dIdx
          ),
          routeResult: cityRoute,
          cityWindow: cw,
        });
      } else if (dIdx === 0 && cw.availableHours > 0) {
        dayRec.events.push({
          sortOrder: sortBase + dIdx * 100 + 25,
          type: 'CITY_SIGHTSEEING_PENDING',
          stopId: cw.stopId,
          cityCode: cw.cityCode,
          cityName: cw.cityName,
          hub: cw.hub,
          title: `${cw.cityName} (${cw.cityCode}) Sightseeing Window Open`,
          subtitle:
            selectedPicks.length > 0
              ? `${selectedPicks.length} attraction(s) selected — click Recalculate Itinerary or Optimize Route to populate exact road legs & timings.`
              : `${cw.windowReason} (${cw.availableHours} hr available). Select attractions to schedule stops.`,
          timeLabel: `${cw.availableHours} hr available window`,
          cityWindow: cw,
        });
        if (selectedPicks.length > 0 && !cityRoute) {
          dayRec.warnings.push({
            severity: 'info',
            text: `${cw.cityName} has ${selectedPicks.length} selected stop(s) without calculated road routes yet.`,
          });
        }
      }

      // Overnight rest & check-in event when staying the night
      if (cb?.accommodation?.calcNights > 0 && dIdx < cb.accommodation.calcNights) {
        dayRec.events.push({
          sortOrder: sortBase + dIdx * 100 + 90,
          type: 'REST_PERIOD',
          cityCode: cw.cityCode,
          cityName: cw.cityName,
          title: `${cw.cityName} Hotel Stay & Overnight Rest`,
          subtitle: `${cb.accommodation.rooms} room(s) (${cb.accommodation.category} tier assumption · est. ${formatINR(nightlyAcc)}/night). Not a live hotel booking.`,
          timeLabel: '20:00 PM onward (Rest & restocking)',
        });
      }
    }
  };

  // 1. Process Origin City if pre-departure sightseeing enabled
  const originWin = cityWindows[0];
  if (originWin) {
    if (originWin.availableHours > 0) {
      const originDays = Math.max(
        1,
        diffCalendarDays(originWin.arrivalDate, originWin.departureDate) || 1
      );
      populateCityStayAndSightseeing(
        originWin,
        originWin.arrivalDate || startIso,
        originDays,
        10
      );
    } else if (legs[0]) {
      const d0 = ensureDayRecord(legs[0].departureDate, 1);
      d0.citiesSet.add(`${originWin.cityName} (${originWin.cityCode})`);
      d0.events.push({
        sortOrder: 5,
        type: 'JOURNEY_START',
        cityCode: originWin.cityCode,
        cityName: originWin.cityName,
        title: `Journey Starts at ${originWin.hub?.name || originWin.cityName} (${originWin.cityCode})`,
        subtitle: 'Airport arrival & departure check-in for Flight 1.',
        timeLabel:
          FLIGHT_PLANNING_WINDOWS[legs[0].departureTime]?.label ||
          'Planned departure window',
      });
    }
  }

  // 2. Process all consecutive flight legs + destination stays
  legs.forEach((leg, idx) => {
    const est = legEstimatesById[leg.legId] || null;
    const depWin = FLIGHT_PLANNING_WINDOWS[leg.departureTime];
    const arrSlot =
      leg.arrivalTime || getSuggestedArrivalTimeSlot(leg.departureTime, leg.duration);
    const arrWin = FLIGHT_PLANNING_WINDOWS[arrSlot];

    const fDay = ensureDayRecord(leg.departureDate, idx + 1);
    fDay.citiesSet.add(`${leg.destinationCity} (${leg.destHub?.code || ''})`);

    if (est?.status === 'ESTIMATED' && typeof est.totalFare === 'number') {
      fDay.costs.airfare += est.totalFare;
    } else {
      fDay.costs.hasUnavailableAirfare = true;
      fDay.warnings.push({
        severity: 'info',
        text: `Flight ${leg.legIndex} (${leg.sourceCity} → ${leg.destinationCity}): CatBoost airfare estimate not yet calculated or unavailable.`,
      });
    }

    if (validationResult.legWarnings?.[leg.legId]?.length) {
      validationResult.legWarnings[leg.legId].forEach((w) => {
        fDay.warnings.push({ severity: 'warning', text: w });
      });
    }

    fDay.events.push({
      sortOrder: 20 + idx * 15,
      type: 'FLIGHT_LEG',
      cityCode: leg.destinationCity,
      cityName: leg.destinationCity,
      leg,
      estimate: est,
      title: `Flight ${leg.legIndex}: ${leg.sourceCity} (${leg.originHub?.code || ''}) → ${leg.destinationCity} (${leg.destHub?.code || ''})`,
      subtitle: `${formatCatBoostLabel(leg.airline)} · ${leg.classType} · ${formatCatBoostLabel(leg.stops)} · ~${leg.duration} hr flight (Assumed planning slot)`,
      timeLabel: `Depart ~${depWin?.shortLabel || leg.departureTime} → Arrive ~${arrWin?.shortLabel || arrSlot}`,
    });

    if (!leg.isReturnLeg) {
      const destWin = cityWindows[leg.legIndex];
      if (destWin) {
        const spanDays =
          destWin.arrivalDate && destWin.departureDate
            ? Math.max(1, diffCalendarDays(destWin.arrivalDate, destWin.departureDate) || 1)
            : 1;
        populateCityStayAndSightseeing(
          destWin,
          destWin.arrivalDate,
          spanDays,
          500 + idx * 1000
        );
      }
    }
  });

  // Sort chronological dates & assemble finalized daily records
  const sortedDates = Array.from(dayRecordsMap.keys()).sort((a, b) => {
    if (a === 'Unscheduled') return 1;
    if (b === 'Unscheduled') return -1;
    return a.localeCompare(b);
  });

  return sortedDates.map((dateStr, idx) => {
    const rec = dayRecordsMap.get(dateStr);
    const orderedEvents = [...rec.events].sort((a, b) => a.sortOrder - b.sortOrder);
    const dailyEstimatedCost =
      rec.costs.airfare +
      rec.costs.accommodation +
      rec.costs.food +
      rec.costs.transport +
      rec.costs.tickets;

    // Deduplicate identical warning texts per day
    const uniqueWarnings = [];
    const seenW = new Set();
    rec.warnings.forEach((w) => {
      if (!seenW.has(w.text)) {
        seenW.add(w.text);
        uniqueWarnings.push(w);
      }
    });

    return {
      dayNumber:
        startIso && dateStr !== 'Unscheduled'
          ? Math.max(1, (diffCalendarDays(startIso, dateStr) ?? idx) + 1)
          : idx + 1,
      date: dateStr,
      citiesLabel: Array.from(rec.citiesSet).join(' → '),
      events: orderedEvents,
      sightseeingStops: rec.sightseeingStops,
      warnings: uniqueWarnings,
      totalRoadDistanceKm: rec.totalRoadDistanceKm,
      totalDrivingMinutes: rec.totalDrivingMinutes,
      totalVisitMinutes: rec.totalVisitMinutes,
      dailyCosts: {
        ...rec.costs,
        totalDailyEstimate: dailyEstimatedCost,
      },
    };
  });
}

