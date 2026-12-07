/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ATTRACTION_CATEGORIES,
  ATTRACTION_CATEGORY_MAP,
} from '../data/attractionCategories';
import { getCuratedFallbackAttractionsForCity } from '../data/curatedFallbackAttractions';
import { getActiveGoogleMapsApiKey } from './mapsKeyConfig';

const PLACES_NEW_BASE = 'https://places.googleapis.com/v1';

const PLACES_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
  'places.types',
  'places.primaryType',
  'places.primaryTypeDisplayName',
  'places.rating',
  'places.userRatingCount',
  'places.regularOpeningHours',
  'places.currentOpeningHours',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.editorialSummary',
  'places.photos',
  'places.businessStatus',
].join(',');

// In-memory session cache (never stored permanently in DB to comply with Google Places Terms)
const SESSION_DISCOVERY_CACHE = new Map();
const CITY_DISCOVERY_STATUS = new Map();

const CIRCUIT_STORAGE_KEY = 'skybudget:places-circuit-breaker-v1';
const DEFAULT_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

let circuitConfig = {
  cooldownMs: DEFAULT_COOLDOWN_MS,
};

let circuitState = loadInitialCircuitState();

function loadInitialCircuitState() {
  const base = {
    state: 'CLOSED', // 'CLOSED' | 'OPEN' | 'HALF_OPEN'
    openedAt: null,
    cooldownUntil: null,
    tripCount: 0,
    lastReason: null,
  };
  if (typeof window === 'undefined' || !window.sessionStorage) return base;
  try {
    const raw = window.sessionStorage.getItem(CIRCUIT_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...base, ...parsed };
    }
  } catch {
    // Ignore storage read failure
  }
  return base;
}

function persistCircuitState() {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      CIRCUIT_STORAGE_KEY,
      JSON.stringify({
        state: circuitState.state,
        openedAt: circuitState.openedAt,
        cooldownUntil: circuitState.cooldownUntil,
        tripCount: circuitState.tripCount,
        lastReason: circuitState.lastReason,
      })
    );
  } catch {
    // Ignore quota/storage errors
  }
}

export function sanitizeSecretFreeMessage(msg) {
  return String(msg || '')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
}

export function isResourceExhaustedError(error) {
  if (!error) return false;
  if (error.status === 429 || error.code === 'RESOURCE_EXHAUSTED') return true;
  const txt = `${error.code || ''} ${error.message || ''}`.toUpperCase();
  return (
    txt.includes('RESOURCE_EXHAUSTED') ||
    txt.includes('QUOTA EXCEEDED') ||
    txt.includes('RATE_LIMIT_EXCEEDED')
  );
}

export function isTransientNetworkError(error) {
  if (!error || isResourceExhaustedError(error)) return false;
  if (
    error.status === 408 ||
    error.status === 500 ||
    error.status === 502 ||
    error.status === 503 ||
    error.status === 504
  ) {
    return true;
  }
  if (error.name === 'TypeError') return true;
  const txt = String(error.message || '').toLowerCase();
  return (
    txt.includes('fetch failed') ||
    txt.includes('failed to fetch') ||
    txt.includes('network') ||
    txt.includes('timed out')
  );
}

export function configurePlacesCircuitBreaker({ cooldownMs } = {}) {
  if (typeof cooldownMs === 'number' && Number.isFinite(cooldownMs) && cooldownMs >= 0) {
    circuitConfig.cooldownMs = cooldownMs;
    if (circuitState.state === 'OPEN' && circuitState.openedAt) {
      circuitState = {
        ...circuitState,
        cooldownUntil: circuitState.openedAt + cooldownMs,
      };
      persistCircuitState();
    }
  }
}

export function getPlacesCircuitBreakerState() {
  if (
    circuitState.state === 'OPEN' &&
    circuitState.cooldownUntil &&
    Date.now() >= circuitState.cooldownUntil
  ) {
    circuitState = {
      ...circuitState,
      state: 'HALF_OPEN',
    };
    persistCircuitState();
  }
  return {
    ...circuitState,
    remainingCooldownMs:
      circuitState.state === 'OPEN' && circuitState.cooldownUntil
        ? Math.max(0, circuitState.cooldownUntil - Date.now())
        : 0,
  };
}

export function resetPlacesCircuitBreaker() {
  circuitState = {
    state: 'CLOSED',
    openedAt: null,
    cooldownUntil: null,
    tripCount: 0,
    lastReason: null,
  };
  persistCircuitState();
  return getPlacesCircuitBreakerState();
}

function tripPlacesCircuitBreaker(reason) {
  const now = Date.now();
  circuitState = {
    state: 'OPEN',
    openedAt: now,
    cooldownUntil: now + circuitConfig.cooldownMs,
    tripCount: (circuitState.tripCount || 0) + 1,
    lastReason: sanitizeSecretFreeMessage(reason || 'Google Places API daily quota exhausted.'),
  };
  persistCircuitState();
}

function recordPlacesSuccess() {
  if (circuitState.state !== 'CLOSED' || circuitState.tripCount > 0) {
    circuitState = {
      state: 'CLOSED',
      openedAt: null,
      cooldownUntil: null,
      tripCount: 0,
      lastReason: null,
    };
    persistCircuitState();
  }
}

function updateCityDiscoveryStatus(cityCode, statusPayload) {
  if (!cityCode) return;
  CITY_DISCOVERY_STATUS.set(cityCode, {
    cityCode,
    updatedAt: new Date().toISOString(),
    ...statusPayload,
  });
}

export function getCityDiscoveryStatus(cityCode) {
  return (
    CITY_DISCOVERY_STATUS.get(cityCode) || {
      cityCode,
      status: 'IDLE',
      sourceMode: null,
      attractionsCount: 0,
      updatedAt: null,
      message: null,
    }
  );
}

export function getAllCitiesDiscoveryStatuses() {
  return Object.fromEntries(CITY_DISCOVERY_STATUS.entries());
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function buildPlacePhotoMediaUrl(photoName, apiKey, maxWidthPx = 800) {
  if (!photoName || !apiKey) return null;
  const cleanName = String(photoName).replace(/^\/+/, '');
  return `${PLACES_NEW_BASE}/${cleanName}/media?maxWidthPx=${maxWidthPx}&key=${encodeURIComponent(
    apiKey
  )}`;
}

function normalizeOpeningHours(place) {
  const hours = place.currentOpeningHours || place.regularOpeningHours || null;
  if (!hours) {
    return {
      available: false,
      openNow: null,
      weekdayDescriptions: [],
      summaryText: null,
    };
  }
  const weekdayDescriptions = Array.isArray(hours.weekdayDescriptions)
    ? hours.weekdayDescriptions
    : [];
  return {
    available: weekdayDescriptions.length > 0 || typeof hours.openNow === 'boolean',
    openNow: typeof hours.openNow === 'boolean' ? hours.openNow : null,
    weekdayDescriptions,
    summaryText: weekdayDescriptions[0] || null,
  };
}

function normalizePlaceRecord(raw, categoryId, cityHub, apiKey) {
  const loc = raw.location || {};
  const lat = typeof loc.latitude === 'number' ? loc.latitude : null;
  const lng = typeof loc.longitude === 'number' ? loc.longitude : null;
  if (lat === null || lng === null) return null;

  const categoryMeta = ATTRACTION_CATEGORY_MAP[categoryId] || ATTRACTION_CATEGORIES[0];
  const rawPhotos = Array.isArray(raw.photos) ? raw.photos : [];
  const firstPhoto = rawPhotos[0] || null;
  const photoUrl = firstPhoto?.name
    ? buildPlacePhotoMediaUrl(firstPhoto.name, apiKey, 800)
    : null;
  const photoAttributions = Array.isArray(firstPhoto?.authorAttributions)
    ? firstPhoto.authorAttributions.map((a) => ({
        displayName: a.displayName || 'Google Maps Contributor',
        uri: a.uri || null,
      }))
    : [];

  const airportDistKm = calculateDistanceKm(
    cityHub.lat,
    cityHub.lng,
    lat,
    lng
  );
  const centerCoords = cityHub.cityCenter || cityHub.position;
  const centerDistKm = calculateDistanceKm(
    centerCoords.lat,
    centerCoords.lng,
    lat,
    lng
  );
  const maxAllowedKm = Number(cityHub.maxDistanceFromCenterKm || 65);
  if (centerDistKm !== null && centerDistKm > maxAllowedKm) {
    return null;
  }

  // Reject cross-city contamination if formatted address belongs explicitly to another supported hub
  const formattedAddress =
    raw.formattedAddress || raw.shortFormattedAddress || 'Address unavailable';
  const addrLower = formattedAddress.toLowerCase();
  const ownAliases = new Set(
    [cityHub.city, ...(cityHub.geoAliases || [])].map((x) => String(x).toLowerCase())
  );
  const otherCityNames = [
    'delhi',
    'mumbai',
    'bangalore',
    'bengaluru',
    'kolkata',
    'hyderabad',
    'chennai',
  ].filter((c) => !ownAliases.has(c));

  if (
    otherCityNames.some((other) => new RegExp(`\\b${other}\\b`, 'i').test(addrLower)) &&
    !Array.from(ownAliases).some((own) => addrLower.includes(own))
  ) {
    return null;
  }

  return {
    id: raw.id,
    name: raw.displayName?.text || 'Unnamed Destination',
    categoryId,
    categoryLabel: categoryMeta.label,
    categoryShortLabel: categoryMeta.shortLabel,
    primaryTypeLabel: raw.primaryTypeDisplayName?.text || null,
    types: Array.isArray(raw.types) ? raw.types : [],
    description: raw.editorialSummary?.text || null,
    formattedAddress,
    position: { lat, lng },
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    userRatingCount:
      typeof raw.userRatingCount === 'number' ? raw.userRatingCount : null,
    openingHours: normalizeOpeningHours(raw),
    websiteUri: raw.websiteUri || null,
    googleMapsUri: raw.googleMapsUri || null,
    photoUrl,
    photoAttributions,
    hasGooglePhoto: Boolean(photoUrl),
    businessStatus: raw.businessStatus || null,
    distanceFromAirportKm: airportDistKm,
    distanceFromCenterKm: centerDistKm,
    isCuratedFallback: false,
    dataSource: 'GOOGLE_PLACES_LIVE',
  };
}

async function fetchWithTransientRetry(url, fetchOptions, maxAttempts = 2) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, fetchOptions);
      if (response.ok) {
        return response;
      }

      let errDetail = `Google Places API returned HTTP ${response.status}.`;
      let errCode = String(response.status);
      try {
        const errJson = await response.json();
        if (errJson?.error?.message) {
          errCode = errJson.error.status || errCode;
          errDetail = `${errCode}: ${errJson.error.message}`;
        }
      } catch {
        // Keep HTTP fallback text
      }

      const err = new Error(sanitizeSecretFreeMessage(errDetail));
      err.status = response.status;
      err.code = errCode;

      if (isResourceExhaustedError(err)) {
        // NEVER retry quota exhaustion — immediately surface so circuit breaker trips once
        throw err;
      }
      if (!isTransientNetworkError(err) || attempt === maxAttempts) {
        throw err;
      }
      lastError = err;
    } catch (err) {
      if (isResourceExhaustedError(err)) {
        throw err;
      }
      const cleanErr = new Error(sanitizeSecretFreeMessage(err?.message || 'Network error'));
      cleanErr.status = err?.status;
      cleanErr.code = err?.code;
      cleanErr.name = err?.name || 'Error';
      if (!isTransientNetworkError(cleanErr) || attempt === maxAttempts) {
        throw cleanErr;
      }
      lastError = cleanErr;
    }
    await new Promise((r) => setTimeout(r, 350 * attempt));
  }
  throw lastError;
}

async function fetchCategoryPlaces(category, cityHub, apiKey) {
  const center = cityHub.cityCenter || cityHub.position;
  const radiusMeters = Number(cityHub.searchRadiusMeters || 35000);
  let endpoint = `${PLACES_NEW_BASE}/places:searchText`;
  let requestBody;

  if (category.queryType === 'nearby') {
    endpoint = `${PLACES_NEW_BASE}/places:searchNearby`;
    requestBody = {
      includedTypes: category.includedTypes || ['tourist_attraction'],
      maxResultCount: Math.min(20, category.maxResults || 12),
      locationRestriction: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: radiusMeters,
        },
      },
    };
  } else {
    const queryTxt = category.textQueryTemplate
      ? category.textQueryTemplate
          .replace(/\{city\}/g, cityHub?.city || 'India')
          .replace(/\{state\}/g, cityHub?.state || '')
      : `top attractions in ${cityHub?.city || 'India'}`;
    requestBody = {
      textQuery: queryTxt,
      pageSize: Math.min(20, category.maxResults || 12),
      locationBias: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: radiusMeters,
        },
      },
    };
  }

  const response = await fetchWithTransientRetry(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': PLACES_FIELD_MASK,
    },
    body: JSON.stringify(requestBody),
  });

  const data = await response.json();
  return Array.isArray(data?.places) ? data.places : [];
}

function buildFallbackDiscoveryPayload(cityHub, reason, breakerSnapshot) {
  const curated = getCuratedFallbackAttractionsForCity(cityHub);
  const categoryStats = {};
  ATTRACTION_CATEGORIES.forEach((c) => {
    categoryStats[c.id] = curated.filter((p) => p.categoryId === c.id).length;
  });

  const payload = {
    cityCode: cityHub.code,
    cityName: cityHub.city,
    fetchedAt: new Date().toISOString(),
    attractions: curated,
    categoryStats,
    categoryErrors: {},
    photosAvailable: false,
    photosReturnedCount: 0,
    partialError: null,
    isFallback: true,
    sourceMode: 'CURATED_FALLBACK',
    fallbackReason: sanitizeSecretFreeMessage(reason),
    circuitBreaker: breakerSnapshot,
  };

  updateCityDiscoveryStatus(cityHub.code, {
    status: 'CURATED_FALLBACK',
    sourceMode: 'CURATED_FALLBACK',
    attractionsCount: curated.length,
    message: payload.fallbackReason,
  });

  return payload;
}

/**
 * Fetch real attractions across all 6 categories for the specified city hub
 * using Google Places API (New), protected by a RESOURCE_EXHAUSTED circuit breaker
 * and honest curated fallback across all 6 supported cities.
 */
export async function discoverCityAttractions(
  cityHub,
  { forceRefresh = false, allowFallback = true } = {}
) {
  if (!cityHub) {
    throw new Error('Selected city hub is missing.');
  }

  const cacheKey = `${cityHub.code}:all-v1`;
  const breaker = getPlacesCircuitBreakerState();

  // 1. Reuse previously discovered session results whenever permitted
  if (!forceRefresh && SESSION_DISCOVERY_CACHE.has(cacheKey)) {
    const cached = SESSION_DISCOVERY_CACHE.get(cacheKey);
    updateCityDiscoveryStatus(cityHub.code, {
      status: breaker.state === 'OPEN' ? 'CACHED_QUOTA_PROTECTED' : 'LIVE',
      sourceMode: cached.sourceMode || 'GOOGLE_PLACES_LIVE',
      attractionsCount: cached.attractions.length,
      message: breaker.state === 'OPEN' ? breaker.lastReason : null,
    });
    return {
      ...cached,
      circuitBreaker: breaker,
    };
  }

  // 2. If circuit breaker is OPEN (quota exhausted within cooldown), short-circuit BEFORE making network calls
  if (breaker.state === 'OPEN') {
    if (SESSION_DISCOVERY_CACHE.has(cacheKey)) {
      const cached = SESSION_DISCOVERY_CACHE.get(cacheKey);
      return {
        ...cached,
        sourceMode: 'SESSION_CACHE_QUOTA_PROTECTED',
        fallbackReason: breaker.lastReason,
        circuitBreaker: breaker,
      };
    }
    if (allowFallback) {
      return buildFallbackDiscoveryPayload(
        cityHub,
        breaker.lastReason || 'Google Places API daily quota temporarily exhausted.',
        breaker
      );
    }
    throw new Error(
      breaker.lastReason || 'Google Places API circuit breaker is OPEN due to quota exhaustion.'
    );
  }

  const apiKey = getActiveGoogleMapsApiKey();
  if (!apiKey) {
    const missingMsg =
      'Google Maps API key environment variable is not configured.';
    if (allowFallback) {
      return buildFallbackDiscoveryPayload(cityHub, missingMsg, breaker);
    }
    throw new Error(missingMsg);
  }

  // 3. Quota-aware category discovery (batches of 2; aborts remaining categories immediately if RESOURCE_EXHAUSTED)
  const rawByCategory = [];
  let abortedDueToQuota = false;
  let quotaErrorMsg = null;

  for (let i = 0; i < ATTRACTION_CATEGORIES.length; i += 2) {
    if (abortedDueToQuota || getPlacesCircuitBreakerState().state === 'OPEN') {
      break;
    }
    const batch = ATTRACTION_CATEGORIES.slice(i, i + 2);
    const batchResults = await Promise.all(
      batch.map(async (cat) => {
        try {
          const list = await fetchCategoryPlaces(cat, cityHub, apiKey);
          recordPlacesSuccess();
          return { categoryId: cat.id, places: list, error: null, isQuotaErr: false };
        } catch (err) {
          const isQuota = isResourceExhaustedError(err);
          const cleanMsg = sanitizeSecretFreeMessage(err?.message || `Failed to load ${cat.label}`);
          if (isQuota) {
            tripPlacesCircuitBreaker(cleanMsg);
          }
          return {
            categoryId: cat.id,
            places: [],
            error: cleanMsg,
            isQuotaErr: isQuota,
          };
        }
      })
    );

    rawByCategory.push(...batchResults);
    const quotaHit = batchResults.find((r) => r.isQuotaErr);
    if (quotaHit) {
      abortedDueToQuota = true;
      quotaErrorMsg = quotaHit.error;
    }
  }

  const firstError = quotaErrorMsg || rawByCategory.find((r) => r.error)?.error || null;
  const seenIds = new Set();
  const normalizedAttractions = [];
  const categoryStats = {};
  const categoryErrors = {};

  rawByCategory.forEach(({ categoryId, places, error }) => {
    if (error) {
      categoryErrors[categoryId] = error;
    }
    let countForCat = 0;
    for (const rawPlace of places) {
      if (!rawPlace?.id || seenIds.has(rawPlace.id)) continue;
      if (countForCat >= 10) break;
      const normalized = normalizePlaceRecord(rawPlace, categoryId, cityHub, apiKey);
      if (!normalized) continue;
      seenIds.add(normalized.id);
      normalizedAttractions.push(normalized);
      countForCat += 1;
    }
    categoryStats[categoryId] = countForCat;
  });

  // 4. Handle zero live places returned (either quota tripped or complete network outage)
  if (normalizedAttractions.length === 0) {
    if (SESSION_DISCOVERY_CACHE.has(cacheKey)) {
      const cached = SESSION_DISCOVERY_CACHE.get(cacheKey);
      updateCityDiscoveryStatus(cityHub.code, {
        status: 'CACHED_QUOTA_PROTECTED',
        sourceMode: 'SESSION_CACHE_QUOTA_PROTECTED',
        attractionsCount: cached.attractions.length,
        message: firstError,
      });
      return {
        ...cached,
        sourceMode: 'SESSION_CACHE_QUOTA_PROTECTED',
        fallbackReason: firstError,
        circuitBreaker: getPlacesCircuitBreakerState(),
      };
    }
    if (allowFallback) {
      return buildFallbackDiscoveryPayload(
        cityHub,
        firstError || `Google Places discovery unavailable for ${cityHub.city}.`,
        getPlacesCircuitBreakerState()
      );
    }
    updateCityDiscoveryStatus(cityHub.code, {
      status: 'FAILED',
      sourceMode: null,
      attractionsCount: 0,
      message: firstError || 'Google Places API request failed.',
    });
    throw new Error(firstError || 'Google Places API request failed.');
  }

  const photosReturnedCount = normalizedAttractions.filter((p) => p.hasGooglePhoto).length;
  const payload = {
    cityCode: cityHub.code,
    cityName: cityHub.city,
    fetchedAt: new Date().toISOString(),
    attractions: normalizedAttractions,
    categoryStats,
    categoryErrors,
    photosAvailable: photosReturnedCount > 0,
    photosReturnedCount,
    partialError: firstError,
    isFallback: false,
    sourceMode: firstError ? 'GOOGLE_PLACES_PARTIAL' : 'GOOGLE_PLACES_LIVE',
    fallbackReason: null,
    circuitBreaker: getPlacesCircuitBreakerState(),
  };

  SESSION_DISCOVERY_CACHE.set(cacheKey, payload);
  updateCityDiscoveryStatus(cityHub.code, {
    status: firstError ? 'PARTIAL_LIVE' : 'LIVE',
    sourceMode: payload.sourceMode,
    attractionsCount: normalizedAttractions.length,
    message: firstError,
  });

  return payload;
}

/**
 * Execute an on-demand Google Places Text Search scoped cleanly to the city,
 * respecting the quota circuit breaker and filtering curated results locally if open.
 */
export async function searchCityAttractionsByText(queryText, cityHub) {
  const clean = String(queryText || '').trim();
  if (!clean) return [];

  const breaker = getPlacesCircuitBreakerState();
  if (breaker.state === 'OPEN') {
    const qLower = clean.toLowerCase();
    const cached = SESSION_DISCOVERY_CACHE.get(`${cityHub.code}:all-v1`)?.attractions;
    const pool = cached?.length ? cached : getCuratedFallbackAttractionsForCity(cityHub);
    return pool.filter((p) =>
      `${p.name} ${p.description || ''} ${p.categoryLabel}`.toLowerCase().includes(qLower)
    );
  }

  const apiKey = getActiveGoogleMapsApiKey();
  if (!apiKey) {
    throw new Error('Google Maps API key is not configured in environment variables.');
  }

  const center = cityHub.cityCenter || cityHub.position;
  try {
    const response = await fetchWithTransientRetry(`${PLACES_NEW_BASE}/places:searchText`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': PLACES_FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery: `${clean} in ${cityHub.city}, India`,
        pageSize: 12,
        locationBias: {
          circle: {
            center: { latitude: center.lat, longitude: center.lng },
            radius: 35000.0,
          },
        },
      }),
    });

    recordPlacesSuccess();
    const data = await response.json();
    const seen = new Set();
    const results = [];
    for (const raw of data?.places || []) {
      if (!raw?.id || seen.has(raw.id)) continue;
      const item = normalizePlaceRecord(raw, 'popular', cityHub, apiKey);
      if (item) {
        seen.add(item.id);
        results.push(item);
      }
    }
    return results;
  } catch (err) {
    const cleanMsg = sanitizeSecretFreeMessage(err?.message || 'Google Places search failed.');
    if (isResourceExhaustedError(err)) {
      tripPlacesCircuitBreaker(cleanMsg);
    }
    throw new Error(cleanMsg);
  }
}
