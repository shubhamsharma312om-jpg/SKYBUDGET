/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateDistanceKm, sanitizeSecretFreeMessage } from './placesService';
import { getActiveGoogleMapsApiKey } from './mapsKeyConfig';

const GOOGLE_ROUTES_ENDPOINT = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const OSRM_BASE_URL = 'https://router.project-osrm.org';

// In-memory session caches to prevent redundant road-network API calls
const SESSION_MATRIX_CACHE = new Map();
const SESSION_ROUTE_CACHE = new Map();

const CATEGORY_DEFAULT_STAY_MINUTES = {
  heritage: 60,
  temples: 45,
  museums: 90,
  nature: 60,
  family: 120,
  popular: 60,
};

const PACE_MULTIPLIERS = {
  relaxed: 1.25,
  balanced: 1.0,
  compact: 0.75,
};

/**
 * Decode a Google / OSRM Precision-5 Encoded Polyline into [{ lat, lng }] points.
 */
export function decodeEncodedPolyline(encoded) {
  if (!encoded || typeof encoded !== 'string') return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      if (index >= encoded.length) break;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

function parseGoogleDurationSeconds(durStr) {
  if (!durStr) return 0;
  const cleaned = String(durStr).replace(/s$/i, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

export function formatMinutesText(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs === 0) return `${rem} min`;
  if (rem === 0) return `${hrs} hr`;
  return `${hrs} hr ${rem} min`;
}

export function formatTimeOfDay(minutesFromMidnight) {
  const m = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function parseClockTokenToMinutes(clockStr) {
  const match = String(clockStr || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  const meridiem = match[3] ? match[3].toUpperCase() : null;
  if (meridiem === 'PM' && hh < 12) hh += 12;
  if (meridiem === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

/**
 * Inspect verified Google Places weekdayDescriptions for the current weekday
 * without fabricating unverified hours.
 */
export function getVerifiedHoursWindow(place, dayIndex = new Date().getDay()) {
  const descriptions = place?.openingHours?.weekdayDescriptions;
  if (!Array.isArray(descriptions) || descriptions.length === 0) {
    return { verified: false, isOpenToday: null, intervals: [], rawText: null };
  }

  // Google weekdayDescriptions starts on Monday (index 0) -> Sun (index 6)
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const targetDayName = dayNames[dayIndex] || 'Monday';
  const dayLine =
    descriptions.find((ln) => String(ln).toLowerCase().startsWith(targetDayName.toLowerCase())) ||
    descriptions[0];

  const afterColon = String(dayLine || '').split(/:\s(.+)/)[1] || String(dayLine || '');
  if (/closed/i.test(afterColon)) {
    return { verified: true, isOpenToday: false, is24Hours: false, intervals: [], rawText: dayLine };
  }
  if (/open\s*24\s*hours/i.test(afterColon)) {
    return {
      verified: true,
      isOpenToday: true,
      is24Hours: true,
      intervals: [{ openMin: 0, closeMin: 1440 }],
      rawText: dayLine,
    };
  }

  // Parse windows like "9:30 AM – 5:30 PM" or "9:00 AM - 12:30 PM, 4:00 PM - 8:30 PM"
  const intervals = [];
  const segments = afterColon.split(',');
  for (const seg of segments) {
    const parts = seg.split(/[–—-]/);
    if (parts.length !== 2) continue;
    let startTxt = parts[0].trim();
    const endTxt = parts[1].trim();
    // Propagate AM/PM from end token if omitted on start token (e.g. "9:30 – 11:30 AM")
    if (!/(AM|PM)$/i.test(startTxt) && /(AM|PM)$/i.test(endTxt)) {
      startTxt = `${startTxt} ${endTxt.slice(-2)}`;
    }
    const openMin = parseClockTokenToMinutes(startTxt);
    const closeMin = parseClockTokenToMinutes(endTxt);
    if (openMin !== null && closeMin !== null) {
      intervals.push({
        openMin,
        closeMin: closeMin <= openMin ? closeMin + 1440 : closeMin,
      });
    }
  }

  return {
    verified: intervals.length > 0,
    isOpenToday: intervals.length > 0 ? true : null,
    is24Hours: false,
    intervals,
    rawText: dayLine,
  };
}

export function getEstimatedVisitMinutes(place, pace = 'balanced') {
  const base = CATEGORY_DEFAULT_STAY_MINUTES[place?.categoryId] || 60;
  const mult = PACE_MULTIPLIERS[pace] || 1.0;
  return Math.max(25, Math.round((base * mult) / 5) * 5);
}

/**
 * Fetch an N x N real road distance & duration matrix in ONE batch request via OSRM Table API.
 * Falls back cleanly with source='HAVERSINE_ORDER_ONLY' if OSRM Table is unavailable.
 */
async function fetchRoadDistanceMatrix(stops) {
  const cacheKey = stops.map((s) => `${s.position.lat.toFixed(4)},${s.position.lng.toFixed(4)}`).join('|');
  if (SESSION_MATRIX_CACHE.has(cacheKey)) {
    return SESSION_MATRIX_CACHE.get(cacheKey);
  }

  const coordsParam = stops
    .map((s) => `${Number(s.position.lng).toFixed(5)},${Number(s.position.lat).toFixed(5)}`)
    .join(';');

  try {
    const res = await fetch(
      `${OSRM_BASE_URL}/table/v1/driving/${coordsParam}?annotations=distance,duration`,
      { method: 'GET', headers: { Accept: 'application/json' } }
    );
    if (!res.ok) {
      throw new Error(`OSRM Table HTTP ${res.status}`);
    }
    const data = await res.json();
    if (
      data?.code === 'Ok' &&
      Array.isArray(data.distances) &&
      Array.isArray(data.durations)
    ) {
      const payload = {
        distances: data.distances,
        durations: data.durations,
        source: 'OSRM_ROAD_MATRIX',
      };
      SESSION_MATRIX_CACHE.set(cacheKey, payload);
      return payload;
    }
    throw new Error(data?.message || 'OSRM Table response incomplete');
  } catch {
    // Approximate ordering matrix ONLY when OSRM matrix is unreachable
    // (Segment route metrics & polylines below still require real road routes)
    const n = stops.length;
    const distances = Array.from({ length: n }, () => Array(n).fill(0));
    const durations = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const km =
          calculateDistanceKm(
            stops[i].position.lat,
            stops[i].position.lng,
            stops[j].position.lat,
            stops[j].position.lng
          ) || 1;
        distances[i][j] = km * 1000;
        durations[i][j] = (km / 28) * 3600;
      }
    }
    const fallback = { distances, durations, source: 'HAVERSINE_ORDER_ONLY' };
    SESSION_MATRIX_CACHE.set(cacheKey, fallback);
    return fallback;
  }
}

function evaluateOpeningHourFit(hoursInfo, arrivalMin, stayMin) {
  if (!hoursInfo?.verified) {
    return { status: 'UNVERIFIED_HOURS', label: 'Hours Unverified', penaltyScore: 0 };
  }
  if (hoursInfo.isOpenToday === false) {
    return { status: 'CLOSED_TODAY', label: 'Closed Today', penaltyScore: 40000 };
  }
  if (hoursInfo.is24Hours) {
    return { status: 'WITHIN_HOURS', label: 'Open 24 Hours', penaltyScore: 0 };
  }
  const departMin = arrivalMin + stayMin;
  for (const iv of hoursInfo.intervals) {
    if (arrivalMin >= iv.openMin && departMin <= iv.closeMin) {
      if (iv.closeMin - departMin <= 30) {
        return { status: 'CLOSES_SOON', label: 'Tight Closing Window', penaltyScore: 2500 };
      }
      return { status: 'WITHIN_HOURS', label: 'Within Verified Hours', penaltyScore: 0 };
    }
  }
  return { status: 'OUTSIDE_HOURS', label: 'Outside Opening Hours', penaltyScore: 22000 };
}

/**
 * Heuristic Sightseeing Route Ordering:
 * 1. Nearest feasible road neighbor with verified opening-hour window alignment & closing-urgency bias
 * 2. Closed-loop 2-Opt refinement reducing total Airport -> Stops -> Airport road distance
 *    without introducing verified opening-hour violations.
 */
function computeHeuristicSightseeingOrder({
  places,
  matrix,
  startTimeMinutes,
  pace,
}) {
  const k = places.length;
  if (k <= 1) {
    return places.map((_, i) => i + 1); // indices inside [Airport, ...places]
  }

  const distMat = matrix.distances;
  const durMat = matrix.durations;
  const hoursCache = places.map((p) => getVerifiedHoursWindow(p));
  const stayCache = places.map((p) => getEstimatedVisitMinutes(p, pace));

  const unvisited = new Set(places.map((_, idx) => idx + 1));
  const order = [];
  let currentNode = 0; // Starts at Airport
  let currentTimeMin = startTimeMinutes;

  while (unvisited.size > 0) {
    let bestNode = null;
    let bestCost = Infinity;

    for (const candidate of unvisited) {
      const pIdx = candidate - 1;
      const roadMeters = distMat[currentNode]?.[candidate] ?? 25000;
      const driveMin = (durMat[currentNode]?.[candidate] ?? 1800) / 60;
      const arrivalMin = currentTimeMin + driveMin;
      const stayMin = stayCache[pIdx];
      const fit = evaluateOpeningHourFit(hoursCache[pIdx], arrivalMin, stayMin);

      // Slightly bias visiting earlier-closing places before evening/24h spots
      let earlyCloseBonus = 0;
      const firstClose = hoursCache[pIdx]?.intervals?.[0]?.closeMin;
      if (firstClose && firstClose < 1140) {
        earlyCloseBonus = (1140 - firstClose) * 8;
      }

      // Mild return-to-airport gravity near end of list to reduce backtracking
      const returnBias =
        unvisited.size <= 2 ? (distMat[candidate]?.[0] ?? 0) * 0.25 : 0;

      const cost = roadMeters + fit.penaltyScore + returnBias - earlyCloseBonus;
      if (cost < bestCost) {
        bestCost = cost;
        bestNode = candidate;
      }
    }

    order.push(bestNode);
    unvisited.delete(bestNode);
    const driveMin = (durMat[currentNode]?.[bestNode] ?? 1800) / 60;
    currentTimeMin += driveMin + stayCache[bestNode - 1];
    currentNode = bestNode;
  }

  // 2-Opt Loop Refinement strictly checking loop road distance + hour safety
  const loopCost = (seq) => {
    let totalDist = distMat[0][seq[0]];
    let t = startTimeMinutes + (durMat[0][seq[0]] || 0) / 60;
    let hourPenalty = evaluateOpeningHourFit(
      hoursCache[seq[0] - 1],
      t,
      stayCache[seq[0] - 1]
    ).penaltyScore;
    t += stayCache[seq[0] - 1];

    for (let i = 0; i < seq.length - 1; i++) {
      const a = seq[i];
      const b = seq[i + 1];
      totalDist += distMat[a][b];
      t += (durMat[a][b] || 0) / 60;
      hourPenalty += evaluateOpeningHourFit(
        hoursCache[b - 1],
        t,
        stayCache[b - 1]
      ).penaltyScore;
      t += stayCache[b - 1];
    }
    totalDist += distMat[seq[seq.length - 1]][0];
    return { totalDist, hourPenalty };
  };

  let bestSeq = [...order];
  let bestMetrics = loopCost(bestSeq);
  let improved = true;
  let guard = 0;

  while (improved && guard < 25) {
    improved = false;
    guard += 1;
    for (let i = 0; i < bestSeq.length - 1; i++) {
      for (let j = i + 1; j < bestSeq.length; j++) {
        const candidateSeq = [
          ...bestSeq.slice(0, i),
          ...bestSeq.slice(i, j + 1).reverse(),
          ...bestSeq.slice(j + 1),
        ];
        const candMetrics = loopCost(candidateSeq);
        if (
          candMetrics.hourPenalty <= bestMetrics.hourPenalty &&
          candMetrics.totalDist + 150 < bestMetrics.totalDist
        ) {
          bestSeq = candidateSeq;
          bestMetrics = candMetrics;
          improved = true;
        }
      }
    }
  }

  return bestSeq;
}

async function fetchGoogleRoutesLegs(waypoints) {
  const apiKey = getActiveGoogleMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key environment variable is not configured.');
  }

  const origin = waypoints[0];
  const destination = waypoints[waypoints.length - 1];
  const intermediates = waypoints.slice(1, -1);

  const body = {
    origin: {
      location: { latLng: { latitude: origin.position.lat, longitude: origin.position.lng } },
    },
    destination: {
      location: { latLng: { latitude: destination.position.lat, longitude: destination.position.lng } },
    },
    intermediates: intermediates.map((wp) => ({
      location: { latLng: { latitude: wp.position.lat, longitude: wp.position.lng } },
    })),
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
  };

  const response = await fetch(GOOGLE_ROUTES_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'routes.duration,routes.distanceMeters,routes.legs.distanceMeters,routes.legs.duration,routes.legs.polyline.encodedPolyline',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let errMsg = `Google Routes API returned HTTP ${response.status}.`;
    try {
      const errData = await response.json();
      if (errData?.error?.message) {
        errMsg = `${errData.error.status || response.status}: ${errData.error.message}`;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(sanitizeSecretFreeMessage(errMsg));
  }

  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route || !Array.isArray(route.legs) || route.legs.length !== waypoints.length - 1) {
    throw new Error('Google Routes API returned incomplete leg data.');
  }

  return {
    provider: 'Google Routes API v2',
    dataStatus: 'LIVE_ROAD_ROUTE',
    legs: route.legs.map((lg) => {
      const encoded = lg?.polyline?.encodedPolyline || '';
      const path = decodeEncodedPolyline(encoded);
      const sec = parseGoogleDurationSeconds(lg.duration);
      const meters = Number(lg.distanceMeters || 0);
      return {
        distanceKm: Math.round((meters / 1000) * 100) / 100,
        durationMinutes: Math.max(1, Math.round(sec / 60)),
        durationSeconds: sec,
        path,
      };
    }),
  };
}

async function fetchOsrmRoadLegs(waypoints) {
  const coords = waypoints
    .map((wp) => `${Number(wp.position.lng).toFixed(5)},${Number(wp.position.lat).toFixed(5)}`)
    .join(';');

  // Request steps=true so each individual leg carries exact road geometry points cleanly
  const response = await fetch(
    `${OSRM_BASE_URL}/route/v1/driving/${coords}?overview=false&steps=true&geometries=polyline`,
    { method: 'GET', headers: { Accept: 'application/json' } }
  );
  if (!response.ok) {
    throw new Error(`OSRM Route API returned HTTP ${response.status}.`);
  }
  const data = await response.json();
  const route = data?.routes?.[0];
  if (!route || !Array.isArray(route.legs) || route.legs.length !== waypoints.length - 1) {
    throw new Error(data?.message || 'OSRM Route API returned incomplete route legs.');
  }

  return {
    provider: 'OSRM (OpenStreetMap Road Network)',
    dataStatus: 'LIVE_ROAD_ROUTE',
    legs: route.legs.map((lg) => {
      const path = [];
      (lg.steps || []).forEach((st) => {
        const pts = decodeEncodedPolyline(st.geometry);
        pts.forEach((pt, idx) => {
          if (idx === 0 && path.length > 0) return;
          path.push(pt);
        });
      });
      const sec = Math.round(Number(lg.duration || 0));
      const meters = Number(lg.distance || 0);
      return {
        distanceKm: Math.round((meters / 1000) * 100) / 100,
        durationMinutes: Math.max(1, Math.round(sec / 60)),
        durationSeconds: sec,
        path,
      };
    }),
  };
}

function buildApproximateFallbackLegs(waypoints) {
  // Never emit straight-line polyline paths as fake road geometries!
  return {
    provider: 'Approximate Haversine Fallback (Routing Unavailable)',
    dataStatus: 'APPROXIMATE_FALLBACK',
    legs: waypoints.slice(0, -1).map((fromWp, idx) => {
      const toWp = waypoints[idx + 1];
      const straightKm =
        calculateDistanceKm(
          fromWp.position.lat,
          fromWp.position.lng,
          toWp.position.lat,
          toWp.position.lng
        ) || 0;
      return {
        distanceKm: straightKm,
        durationMinutes: Math.max(5, Math.round((straightKm / 25) * 60)),
        durationSeconds: Math.round((straightKm / 25) * 3600),
        path: [], // Intentionally empty — never draw fabricated straight lines as road geometry
      };
    }),
  };
}

/**
 * Full Sightseeing Route Optimizer for any of the 6 supported SKYBUDGET cities:
 * Airport -> Ordered Attractions -> Airport
 */
export async function optimizeSightseeingRoute({
  cityHub,
  selectedAttractions,
  startTimeMinutes = 540, // 09:00 AM
  maxHours = 8,
  pace = 'balanced',
  forceRecalculate = false,
}) {
  if (!cityHub) {
    throw new Error('City airport hub metadata is required.');
  }
  const selected = Array.isArray(selectedAttractions) ? selectedAttractions.filter(Boolean) : [];
  if (selected.length === 0) {
    throw new Error('Select at least one attraction to generate an optimized route.');
  }

  // Deduplicate selected places cleanly while keeping order deterministic for cache key
  const uniqPlaces = [];
  const seen = new Set();
  for (const p of selected) {
    if (!p?.id || seen.has(p.id)) continue;
    seen.add(p.id);
    uniqPlaces.push(p);
  }

  const sortedIdSig = uniqPlaces
    .map((p) => p.id)
    .sort()
    .join(',');
  const routeCacheKey = `${cityHub.code}|${sortedIdSig}|${startTimeMinutes}|${maxHours}|${pace}`;
  if (!forceRecalculate && SESSION_ROUTE_CACHE.has(routeCacheKey)) {
    return SESSION_ROUTE_CACHE.get(routeCacheKey);
  }

  const airportStop = {
    id: `AIRPORT-${cityHub.code}`,
    name: `${cityHub.name} (${cityHub.code})`,
    shortName: `${cityHub.city} Airport (${cityHub.code})`,
    type: 'AIRPORT',
    position: cityHub.position,
  };

  // Step 1: Fetch real N x N road distance/duration matrix in 1 call (OSRM Table)
  const matrixStops = [airportStop, ...uniqPlaces];
  const matrix = await fetchRoadDistanceMatrix(matrixStops);

  // Step 2: Intelligent sightseeing sequence ordering
  const orderedMatrixIndices = computeHeuristicSightseeingOrder({
    places: uniqPlaces,
    matrix,
    startTimeMinutes,
    pace,
  });
  const orderedAttractions = orderedMatrixIndices.map((idx) => uniqPlaces[idx - 1]);

  const fullWaypoints = [
    airportStop,
    ...orderedAttractions.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.name,
      type: 'ATTRACTION',
      place: p,
      position: p.position,
    })),
    airportStop,
  ];

  // Step 3: Fetch authoritative road route legs & geometry (Google Routes API v2 -> OSRM -> Honest Fallback)
  let routingPayload;
  let primaryProviderNotice = null;
  try {
    routingPayload = await fetchGoogleRoutesLegs(fullWaypoints);
  } catch (googleErr) {
    primaryProviderNotice = googleErr?.message || 'Google Routes API unavailable.';
    try {
      routingPayload = await fetchOsrmRoadLegs(fullWaypoints);
    } catch (osrmErr) {
      primaryProviderNotice = `${primaryProviderNotice} OSRM fallback also failed (${osrmErr?.message || 'network error'}).`;
      routingPayload = buildApproximateFallbackLegs(fullWaypoints);
    }
  }

  // Step 4: Build enriched individual segments & schedule timeline with strict Data Honesty
  const segments = [];
  const itineraryStops = [];
  let cursorTimeMin = startTimeMinutes;
  let totalDistanceKm = 0;
  let totalDrivingMinutes = 0;
  let totalVisitMinutes = 0;

  routingPayload.legs.forEach((leg, legIdx) => {
    const fromWp = fullWaypoints[legIdx];
    const toWp = fullWaypoints[legIdx + 1];
    const isAirportTransfer = fromWp.type === 'AIRPORT' || toWp.type === 'AIRPORT';
    const isReturnToAirport = toWp.type === 'AIRPORT' && legIdx === routingPayload.legs.length - 1;

    totalDistanceKm += leg.distanceKm;
    totalDrivingMinutes += leg.durationMinutes;

    const departFromPrevMin = cursorTimeMin;
    const arriveNextMin = departFromPrevMin + leg.durationMinutes;

    segments.push({
      segmentIndex: legIdx + 1,
      kind: isReturnToAirport
        ? 'AIRPORT_RETURN'
        : isAirportTransfer
        ? 'AIRPORT_TRANSFER'
        : 'SIGHTSEEING',
      fromId: fromWp.id,
      fromName: fromWp.shortName,
      toId: toWp.id,
      toName: toWp.shortName,
      distanceKm: leg.distanceKm,
      durationMinutes: leg.durationMinutes,
      durationSeconds: leg.durationSeconds,
      departureTimeText: formatTimeOfDay(departFromPrevMin),
      arrivalTimeText: formatTimeOfDay(arriveNextMin),
      path: leg.path,
      hasGeometry: Array.isArray(leg.path) && leg.path.length >= 2,
      routingProvider: routingPayload.provider,
      dataStatus: routingPayload.dataStatus,
    });

    cursorTimeMin = arriveNextMin;

    if (toWp.type === 'ATTRACTION' && toWp.place) {
      const place = toWp.place;
      const visitMinutes = getEstimatedVisitMinutes(place, pace);
      const hoursWindow = getVerifiedHoursWindow(place);
      const hourFit = evaluateOpeningHourFit(hoursWindow, cursorTimeMin, visitMinutes);
      const departureTimeMin = cursorTimeMin + visitMinutes;

      totalVisitMinutes += visitMinutes;
      itineraryStops.push({
        sequence: itineraryStops.length + 1,
        place,
        arrivalTimeMinutes: cursorTimeMin,
        arrivalTimeText: formatTimeOfDay(cursorTimeMin),
        visitDurationMinutes: visitMinutes,
        departureTimeMinutes: departureTimeMin,
        departureTimeText: formatTimeOfDay(departureTimeMin),
        openingHoursVerified: hoursWindow.verified,
        openingHoursLabel: hoursWindow.rawText || 'Opening hours not verified in Google Places',
        scheduleFitStatus: hourFit.status,
        scheduleFitLabel: hourFit.label,
        incomingDistanceKm: leg.distanceKm,
        incomingDriveMinutes: leg.durationMinutes,
      });

      cursorTimeMin = departureTimeMin;
    }
  });

  const totalOverallMinutes = totalDrivingMinutes + totalVisitMinutes;
  const maxBudgetMinutes = Number(maxHours || 8) * 60;
  const returnSegment = segments[segments.length - 1] || null;
  const finalAttractionStop = itineraryStops[itineraryStops.length - 1] || null;

  const result = {
    cityCode: cityHub.code,
    cityName: cityHub.city,
    airportName: cityHub.name,
    routingProvider: routingPayload.provider,
    orderingMatrixSource: matrix.source,
    dataStatus: routingPayload.dataStatus,
    primaryProviderNotice,
    generatedAt: new Date().toISOString(),
    config: {
      startTimeMinutes,
      startTimeText: formatTimeOfDay(startTimeMinutes),
      endTimeText: formatTimeOfDay(startTimeMinutes + totalOverallMinutes),
      maxHours,
      pace,
    },
    summary: {
      selectedAttractionsCount: itineraryStops.length,
      totalRoadDistanceKm: Math.round(totalDistanceKm * 100) / 100,
      totalDrivingMinutes,
      totalVisitMinutes,
      totalOverallMinutes,
      exceedsTimeBudget: totalOverallMinutes > maxBudgetMinutes,
      exceededByMinutes: Math.max(0, totalOverallMinutes - maxBudgetMinutes),
      startingAirport: `${cityHub.name} (${cityHub.code})`,
      finalDestination: finalAttractionStop ? finalAttractionStop.place.name : '-',
      returnToAirportDistanceKm: returnSegment ? returnSegment.distanceKm : 0,
      returnToAirportDurationMinutes: returnSegment ? returnSegment.durationMinutes : 0,
    },
    orderedAttractionIds: orderedAttractions.map((p) => p.id),
    itineraryStops,
    segments,
  };

  SESSION_ROUTE_CACHE.set(routeCacheKey, result);
  return result;
}
