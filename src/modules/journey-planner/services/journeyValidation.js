/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { INDIA_AIRPORT_HUBS } from '../../india-explorer/indiaAirportsData';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  CATBOOST_TIMES,
  MAX_DAYS_LEFT,
  MIN_DAYS_LEFT,
  addDaysToIso,
  calculateDaysLeft,
  getLocalTodayIso,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';

export const HUB_BY_CODE = Object.fromEntries(
  INDIA_AIRPORT_HUBS.map((hub) => [hub.code, hub])
);

export const HUB_BY_CITY = Object.fromEntries(
  INDIA_AIRPORT_HUBS.map((hub) => [hub.city, hub])
);

export const FLIGHT_PLANNING_WINDOWS = {
  Early_Morning: {
    label: 'Early Morning (~06:30 planned slot)',
    shortLabel: '06:30',
    assumedDepartMinutes: 390,
  },
  Morning: {
    label: 'Morning (~09:30 planned slot)',
    shortLabel: '09:30',
    assumedDepartMinutes: 570,
  },
  Afternoon: {
    label: 'Afternoon (~13:30 planned slot)',
    shortLabel: '13:30',
    assumedDepartMinutes: 810,
  },
  Evening: {
    label: 'Evening (~17:30 planned slot)',
    shortLabel: '17:30',
    assumedDepartMinutes: 1050,
  },
  Night: {
    label: 'Night (~21:00 planned slot)',
    shortLabel: '21:00',
    assumedDepartMinutes: 1260,
  },
  Late_Night: {
    label: 'Late Night (~23:45 planned slot)',
    shortLabel: '23:45',
    assumedDepartMinutes: 1425,
  },
};

export const SUPPORTED_JOURNEY_AIRLINES = CATBOOST_AIRLINES;
export const SUPPORTED_JOURNEY_CLASSES = CATBOOST_CLASSES;
export const SUPPORTED_JOURNEY_STOPS = CATBOOST_STOPS;
export const SUPPORTED_JOURNEY_TIMES = CATBOOST_TIMES;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtcMs(isoStr) {
  if (!isoStr || !ISO_DATE_RE.test(isoStr)) return null;
  const [y, m, d] = isoStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const verify = new Date(utc);
  if (
    verify.getUTCFullYear() !== y ||
    verify.getUTCMonth() !== m - 1 ||
    verify.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

export function diffCalendarDays(startIso, endIso) {
  const s = parseIsoDateUtcMs(startIso);
  const e = parseIsoDateUtcMs(endIso);
  if (s === null || e === null) return null;
  return Math.round((e - s) / 86400000);
}

/**
 * Estimates realistic flight duration & arrival slot defaults between two domestic hubs.
 * Users can override duration, airline, stops, class, and time slots per leg.
 */
export function buildDefaultLegFlightConfig(originHub, destHub) {
  return {
    airline: 'Indigo',
    classType: 'Economy',
    stops: 'zero',
    departureTime: 'Morning',
    arrivalTime: 'Afternoon',
    duration: '2.25',
    flight: '6E-505',
  };
}

export function getSuggestedArrivalTimeSlot(departureTime, durationHours) {
  const win =
    FLIGHT_PLANNING_WINDOWS[departureTime] || FLIGHT_PLANNING_WINDOWS.Morning;
  const durMin = Math.round((Number(durationHours) || 2.25) * 60);
  const arrMin = (win.assumedDepartMinutes + durMin) % 1440;
  if (arrMin < 360) return 'Late_Night';
  if (arrMin < 510) return 'Early_Morning';
  if (arrMin < 720) return 'Morning';
  if (arrMin < 960) return 'Afternoon';
  if (arrMin < 1200) return 'Evening';
  return 'Night';
}

export function createDefaultJourneyState(todayIso = getLocalTodayIso()) {
  const day7 = addDaysToIso(todayIso, 7);
  const day9 = addDaysToIso(todayIso, 9);
  const day11 = addDaysToIso(todayIso, 11);
  return {
    bookingDate: todayIso,
    travellers: 2,
    includeOriginSightseeing: true,
    originStartDate: day7,
    includeReturn: false,
    returnDate: day11,
    finalCityStayEndDate: day11,
    stops: [
      {
        stopId: 'stop-origin-1',
        cityCode: 'HYD',
        departureDate: null, // Origin has no inbound flight
        flightConfig: null,
      },
      {
        stopId: 'stop-dest-2',
        cityCode: 'DEL',
        departureDate: day7, // Inbound flight HYD -> DEL
        flightConfig: {
          airline: 'Indigo',
          classType: 'Economy',
          stops: 'zero',
          departureTime: 'Morning',
          arrivalTime: 'Afternoon',
          duration: '2.25',
          flight: '6E-505',
        },
      },
      {
        stopId: 'stop-dest-3',
        cityCode: 'BOM',
        departureDate: day9, // Inbound flight DEL -> BOM
        flightConfig: {
          airline: 'Air_India',
          classType: 'Economy',
          stops: 'zero',
          departureTime: 'Morning',
          arrivalTime: 'Afternoon',
          duration: '2.15',
          flight: 'AI-505',
        },
      },
    ],
  };
}

/**
 * Validates the multi-city journey sequence, dates, consecutive pairs, CatBoost days_left bounds,
 * same-day connections, and derives realistic sightseeing hours per city stop without mutating inputs.
 */
export function validateAndAnalyzeJourney(journey) {
  const errors = [];
  const warnings = [];
  const legErrors = {};
  const legWarnings = {};
  const cityWarnings = {};

  const bookingDate = journey?.bookingDate || getLocalTodayIso();
  const travellers = Number(journey?.travellers || 1);
  const stops = Array.isArray(journey?.stops) ? journey.stops : [];
  const includeReturn = Boolean(journey?.includeReturn);
  const includeOriginSightseeing = Boolean(journey?.includeOriginSightseeing);

  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 12) {
    errors.push('Number of travellers must be a whole number between 1 and 12.');
  }

  if (stops.length < 2) {
    errors.push('Select an origin city and at least one destination city to plan flights and sightseeing.');
  }

  stops.forEach((st, idx) => {
    if (!HUB_BY_CODE[st.cityCode]) {
      errors.push(`City #${idx + 1} (${st.cityCode || 'unknown'}) is not one of the 6 supported Indian cities.`);
    }
  });

  // Build consecutive flight legs
  const legs = [];
  for (let i = 1; i < stops.length; i++) {
    const prevStop = stops[i - 1];
    const currStop = stops[i];
    const originHub = HUB_BY_CODE[prevStop.cityCode] || null;
    const destHub = HUB_BY_CODE[currStop.cityCode] || null;
    const legId = `leg-${i}-${currStop.stopId}`;
    const fc = currStop.flightConfig || buildDefaultLegFlightConfig(originHub, destHub);
    legs.push({
      legIndex: i,
      legId,
      targetStopId: currStop.stopId,
      isReturnLeg: false,
      originHub,
      destHub,
      sourceCity: originHub?.city || '',
      destinationCity: destHub?.city || '',
      departureDate: currStop.departureDate || '',
      airline: fc.airline || 'Indigo',
      classType: fc.classType || 'Economy',
      stops: fc.stops || 'zero',
      departureTime: fc.departureTime || 'Morning',
      arrivalTime: fc.arrivalTime || getSuggestedArrivalTimeSlot(fc.departureTime, fc.duration),
      duration: Number(fc.duration || 2.25),
      flight: fc.flight || 'AI-505',
    });
  }

  if (includeReturn && stops.length >= 2) {
    const firstStop = stops[0];
    const lastStop = stops[stops.length - 1];
    const originHub = HUB_BY_CODE[lastStop.cityCode] || null;
    const destHub = HUB_BY_CODE[firstStop.cityCode] || null;
    const fc = journey?.returnFlightConfig || buildDefaultLegFlightConfig(originHub, destHub);
    legs.push({
      legIndex: legs.length + 1,
      legId: 'leg-return',
      targetStopId: firstStop.stopId,
      isReturnLeg: true,
      originHub,
      destHub,
      sourceCity: originHub?.city || '',
      destinationCity: destHub?.city || '',
      departureDate: journey?.returnDate || '',
      airline: fc.airline || 'Indigo',
      classType: fc.classType || 'Economy',
      stops: fc.stops || 'zero',
      departureTime: fc.departureTime || 'Evening',
      arrivalTime: fc.arrivalTime || getSuggestedArrivalTimeSlot(fc.departureTime, fc.duration),
      duration: Number(fc.duration || 2.25),
      flight: fc.flight || 'AI-505',
    });
  }

  // Validate each flight leg chronologically, geographically, and against CatBoost input constraints
  legs.forEach((leg, idx) => {
    const lErrs = [];
    const lWarns = [];

    if (!leg.originHub || !leg.destHub) {
      lErrs.push(`Flight ${leg.legIndex}: Both origin and destination hubs must be supported SKYBUDGET cities.`);
    } else if (leg.originHub.code === leg.destHub.code) {
      lErrs.push(
        `Flight ${leg.legIndex}: Consecutive origin and destination cannot both be ${leg.originHub.city} (${leg.originHub.code}).`
      );
    }

    if (parseIsoDateUtcMs(leg.departureDate) === null) {
      lErrs.push(`Flight ${leg.legIndex} (${leg.sourceCity} → ${leg.destinationCity}): Select a valid departure date.`);
    } else {
      const daysLeft = calculateDaysLeft(bookingDate, leg.departureDate);
      leg.daysLeft = daysLeft;

      if (daysLeft === null || daysLeft < 0) {
        lErrs.push(
          `Flight ${leg.legIndex} (${leg.sourceCity} → ${leg.destinationCity}): Departure date (${leg.departureDate}) cannot be earlier than booking date (${bookingDate}).`
        );
      } else if (daysLeft < MIN_DAYS_LEFT) {
        lWarns.push(
          `Flight ${leg.legIndex} departs today (0 days lead time). CatBoost fare prediction supports ${MIN_DAYS_LEFT}–${MAX_DAYS_LEFT} days ahead.`
        );
        lErrs.push(
          `Flight ${leg.legIndex} (${leg.departureDate}): CatBoost model requires at least ${MIN_DAYS_LEFT} day ahead of booking date (${bookingDate}).`
        );
      } else if (daysLeft > MAX_DAYS_LEFT) {
        lWarns.push(
          `Flight ${leg.legIndex} is ${daysLeft} days ahead; CatBoost model predictions are capped at ${MAX_DAYS_LEFT} days ahead.`
        );
        lErrs.push(
          `Flight ${leg.legIndex} (${leg.departureDate}): ${daysLeft} days ahead exceeds CatBoost's ${MAX_DAYS_LEFT}-day prediction horizon.`
        );
      }
    }

    if (!Number.isFinite(leg.duration) || leg.duration <= 0 || leg.duration > 48) {
      lErrs.push(`Flight ${leg.legIndex}: Duration must be greater than 0 and up to 48 hours.`);
    }

    if (idx > 0) {
      const prevLeg = legs[idx - 1];
      const deltaDays = diffCalendarDays(prevLeg.departureDate, leg.departureDate);
      if (deltaDays !== null) {
        if (deltaDays < 0) {
          lErrs.push(
            `Flight ${leg.legIndex} (${leg.departureDate}) occurs earlier than Flight ${prevLeg.legIndex} (${prevLeg.departureDate}). Dates must stay chronological.`
          );
        } else if (deltaDays === 0) {
          const prevStart =
            FLIGHT_PLANNING_WINDOWS[prevLeg.departureTime]?.assumedDepartMinutes ?? 570;
          const prevEnd = prevStart + Math.round((prevLeg.duration || 2.25) * 60);
          const nextStart =
            FLIGHT_PLANNING_WINDOWS[leg.departureTime]?.assumedDepartMinutes ?? 810;
          const layoverMins = nextStart - prevEnd;

          if (layoverMins < 90) {
            lWarns.push(
              `Same-day connection (${leg.departureDate}) between ${prevLeg.destinationCity} arrival and Flight ${leg.legIndex} departure leaves only ~${Math.max(0, layoverMins)} min buffer and essentially zero local sightseeing time.`
            );
          } else {
            lWarns.push(
              `Same-day turnaround in ${prevLeg.destinationCity} on ${leg.departureDate} leaves only a brief transfer/sightseeing window (~${Math.round(layoverMins / 60)} hr total layover including airport transit).`
            );
          }
        }
      }
    }

    leg.catBoostReady = lErrs.length === 0;

    if (lErrs.length > 0) {
      legErrors[leg.legId] = lErrs;
      errors.push(...lErrs);
    }
    if (lWarns.length > 0) {
      legWarnings[leg.legId] = lWarns;
      warnings.push(...lWarns);
    }
  });

  // Validate origin sightseeing pre-departure date if enabled
  const firstFlight = legs[0] || null;
  if (includeOriginSightseeing && stops[0] && firstFlight?.departureDate) {
    const originStart = journey?.originStartDate || firstFlight.departureDate;
    const originDaysDelta = diffCalendarDays(originStart, firstFlight.departureDate);
    if (originDaysDelta !== null && originDaysDelta < 0) {
      const err = `Origin sightseeing start (${originStart}) cannot be after Flight 1 departure (${firstFlight.departureDate}).`;
      errors.push(err);
    }
  }

  // Validate final stay end date when return leg is disabled
  const lastLeg = legs[legs.length - 1] || null;
  if (!includeReturn && lastLeg?.departureDate && journey?.finalCityStayEndDate) {
    const stayDelta = diffCalendarDays(lastLeg.departureDate, journey.finalCityStayEndDate);
    if (stayDelta !== null && stayDelta < 0) {
      errors.push(
        `Journey end date (${journey.finalCityStayEndDate}) cannot be before your final arrival flight (${lastLeg.departureDate}).`
      );
    }
  }

  // Derive realistic sightseeing time budget & recommended start minute for each stop in the sequence
  const cityWindows = stops.map((stop, idx) => {
    const hub = HUB_BY_CODE[stop.cityCode] || null;
    const cWarns = [];
    let arrivalDate = null;
    let departureDate = null;
    let availableHours = 8;
    let recommendedStartMinutes = 540; // 09:00 AM
    let windowReason = 'Standard full-day sightseeing budget';

    if (idx === 0) {
      const outboundDate =
        firstFlight?.departureDate ||
        journey?.finalCityStayEndDate ||
        journey?.originStartDate ||
        bookingDate;
      arrivalDate = includeOriginSightseeing
        ? journey?.originStartDate || outboundDate
        : outboundDate;
      departureDate = outboundDate;

      if (!includeOriginSightseeing) {
        availableHours = 0;
        windowReason = 'Origin departure city only (local sightseeing disabled)';
      } else if (!firstFlight) {
        const spanDays = Math.max(0, diffCalendarDays(arrivalDate, departureDate) ?? 0);
        availableHours = spanDays >= 2 ? 10 : 8;
        recommendedStartMinutes = 540;
        windowReason =
          spanDays > 0
            ? `${spanDays} day(s) in ${hub?.city || stop.cityCode} (single-city itinerary)`
            : `Single-city full-day sightseeing plan (${availableHours} hr window)`;
      } else {
        const daysInOrigin = diffCalendarDays(arrivalDate, departureDate) ?? 0;
        if (daysInOrigin <= 0) {
          const outboundMin =
            FLIGHT_PLANNING_WINDOWS[firstFlight?.departureTime]?.assumedDepartMinutes ?? 570;
          const usableHrs = Math.max(0, Math.floor((outboundMin - 540 - 90) / 60));
          availableHours = Math.min(8, Math.max(0, usableHrs));
          recommendedStartMinutes = 480; // 08:00 AM
          if (availableHours < 4) {
            cWarns.push(
              `Same-day outbound flight from ${hub?.city || stop.cityCode} at ~${FLIGHT_PLANNING_WINDOWS[firstFlight?.departureTime]?.shortLabel || '09:30'} leaves only ~${availableHours} hr before airport check-in.`
            );
            windowReason = `Same-day departure window (${availableHours} hr realistic sightseeing max)`;
          } else {
            windowReason = `Same-day morning window before departure (${availableHours} hr max)`;
          }
        } else {
          availableHours = Math.min(10, daysInOrigin >= 2 ? 10 : 8);
          recommendedStartMinutes = 540;
          windowReason = `${daysInOrigin} day(s) in ${hub?.city || stop.cityCode} prior to Flight 1`;
        }
      }
    } else {
      const inboundLeg = legs[idx - 1];
      const outboundLeg = idx < stops.length - 1 ? legs[idx] : includeReturn ? legs[legs.length - 1] : null;
      arrivalDate = inboundLeg?.departureDate || null;
      departureDate = outboundLeg?.departureDate || journey?.finalCityStayEndDate || arrivalDate;

      const stayDays =
        arrivalDate && departureDate ? diffCalendarDays(arrivalDate, departureDate) : 1;
      const inboundStart =
        FLIGHT_PLANNING_WINDOWS[inboundLeg?.departureTime]?.assumedDepartMinutes ?? 570;
      const inboundArriveMin = inboundStart + Math.round((inboundLeg?.duration || 2.25) * 60);

      if (stayDays !== null && stayDays <= 0) {
        // Same-day departure / final same-day arrival
        if (outboundLeg) {
          const outboundDepartMin =
            FLIGHT_PLANNING_WINDOWS[outboundLeg.departureTime]?.assumedDepartMinutes ?? 1050;
          const netGroundMin = Math.max(0, outboundDepartMin - inboundArriveMin - 150); // airport exit + re-checkin buffer
          availableHours = Math.max(0, Math.min(6, Math.floor(netGroundMin / 60)));
          recommendedStartMinutes = Math.min(1140, inboundArriveMin + 45);
          cWarns.push(
            `Same-day flight arrival & departure in ${hub?.city || stop.cityCode} (${arrivalDate}) allows only ~${availableHours} hr for sightseeing. Plan at most ${availableHours <= 2 ? '1 nearby stop' : '2 short stops'}.`
          );
          windowReason = `Same-day connection window (~${availableHours} hr realistic sightseeing)`;
        } else {
          // One-way final city ending same date as arrival flight
          const daylightRemainingMin = Math.max(0, 1200 - (inboundArriveMin + 60)); // until ~08:00 PM
          availableHours = Math.max(2, Math.min(8, Math.floor(daylightRemainingMin / 60)));
          recommendedStartMinutes = Math.min(1080, inboundArriveMin + 60);
          if (availableHours <= 4) {
            cWarns.push(
              `Arriving on ${arrivalDate} in ${hub?.city || stop.cityCode} leaves ~${availableHours} hr of remaining sightseeing time unless extending stay end date.`
            );
          }
          windowReason = `Arrival-day window (~${availableHours} hr available after landing transfer)`;
        }
      } else if (stayDays === 1) {
        // 1 night / next-day departure
        if (inboundArriveMin >= 1080 && outboundLeg && (FLIGHT_PLANNING_WINDOWS[outboundLeg.departureTime]?.assumedDepartMinutes ?? 570) <= 630) {
          availableHours = 3;
          recommendedStartMinutes = 510;
          cWarns.push(
            `Late arrival + early next-day flight in ${hub?.city || stop.cityCode} yields a short ~3 hr sightseeing window.`
          );
          windowReason = 'Tight 1-night layover (~3 hr realistic window)';
        } else {
          availableHours = 6;
          recommendedStartMinutes =
            inboundArriveMin <= 780 ? Math.max(540, inboundArriveMin + 60) : 540;
          windowReason = '1-night stop (6 hr realistic sightseeing budget)';
        }
      } else {
        availableHours = stayDays >= 3 ? 10 : 8;
        recommendedStartMinutes = 540;
        windowReason = `${stayDays} nights stay (${availableHours} hr daily sightseeing budget)`;
      }
    }

    if (cWarns.length > 0) {
      cityWarnings[stop.stopId] = cWarns;
      warnings.push(...cWarns);
    }

    return {
      stopId: stop.stopId,
      sequenceIndex: idx,
      cityCode: stop.cityCode,
      cityName: hub?.city || stop.cityCode,
      hub,
      arrivalDate,
      departureDate,
      availableHours,
      recommendedStartMinutes,
      windowReason,
      warnings: cWarns,
    };
  });

  // Compute total calendar span
  const allDates = [
    ...legs.map((l) => l.departureDate),
    ...(includeOriginSightseeing && journey?.originStartDate ? [journey.originStartDate] : []),
    ...(!includeReturn && journey?.finalCityStayEndDate ? [journey.finalCityStayEndDate] : []),
  ]
    .filter((d) => parseIsoDateUtcMs(d) !== null)
    .sort();

  const startDate = allDates[0] || null;
  const endDate = allDates[allDates.length - 1] || null;
  const totalCalendarDays =
    startDate && endDate ? Math.max(1, (diffCalendarDays(startDate, endDate) ?? 0) + 1) : 1;

  return {
    isValid: errors.length === 0,
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings)),
    legErrors,
    legWarnings,
    cityWarnings,
    legs,
    cityWindows,
    travellers,
    bookingDate,
    startDate,
    endDate,
    totalCalendarDays,
    uniqueCitiesCount: new Set(stops.map((s) => s.cityCode)).size,
  };
}
