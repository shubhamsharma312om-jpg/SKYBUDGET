/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import {
  CACHE_TTL,
  fetchWithCache,
  getCacheEntry,
  invalidateCache,
  setCacheData,
} from './dataCacheService';

const CATBOOST_HEALTH_CACHE_KEY = 'fare:health';
const CATBOOST_MODEL_INFO_KEY = 'fare:model-info';
const CATBOOST_HISTORY_KEY = 'fare:history';

let inFlightHealthPromise = null;

export function getCachedCatBoostHealth() {
  const entry = getCacheEntry(CATBOOST_HEALTH_CACHE_KEY);
  return entry.hasData ? entry.data : null;
}

function isTransientError(error) {
  if (!error) return false;
  return error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504;
}

export async function checkCatBoostHealth({ retries = 2, delayMs = 2500, force = false } = {}) {
  if (!force) {
    const cached = getCacheEntry(CATBOOST_HEALTH_CACHE_KEY);
    if (cached.hasData && cached.isFresh) {
      return cached.data;
    }
    if (inFlightHealthPromise) {
      return inFlightHealthPromise;
    }
  }

  const runCheck = async () => {
    let lastError = null;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const res = await apiClient('/api/fare/health', { method: 'GET' });
        const upstream = res.upstream && typeof res.upstream === 'object' ? res.upstream : res;
        const isHealthy = upstream.status === 'healthy' && upstream.model_loaded === true;

        if (isHealthy) {
          const healthyPayload = {
            status: 'connected',
            connected: true,
            model_loaded: true,
            model_name: upstream.model_name || res.model_name || 'CatBoost Regressor',
            model_version: upstream.model_version || res.model_version || null,
            upstream,
            error: null,
          };
          setCacheData(CATBOOST_HEALTH_CACHE_KEY, healthyPayload, 60 * 1000);
          return healthyPayload;
        }

        return {
          status: 'unavailable',
          connected: false,
          model_loaded: Boolean(upstream.model_loaded),
          model_name: upstream.model_name || null,
          model_version: upstream.model_version || null,
          upstream,
          error: res.error || 'CatBoost API responded, but the model is not loaded.',
        };
      } catch (error) {
        lastError = error;
        if (!isTransientError(error) || attempt === retries - 1) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    return {
      status: 'unavailable',
      connected: false,
      model_loaded: false,
      model_name: null,
      model_version: null,
      upstream: null,
      httpStatus: lastError?.status ?? null,
      error: lastError?.message || 'CatBoost model service is unreachable.',
    };
  };

  inFlightHealthPromise = runCheck().finally(() => {
    inFlightHealthPromise = null;
  });

  return inFlightHealthPromise;
}

export async function fetchModelInfo(options = {}) {
  const { forceRefresh = false } = options || {};
  const result = await fetchWithCache(
    CATBOOST_MODEL_INFO_KEY,
    () => apiClient('/api/fare/model-info', { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.MODEL_INFO,
      forceRefresh,
      validate: (r) => Boolean(r && typeof r === 'object' && r.model_name),
    }
  );
  return result.data;
}

export async function fetchPredictionHistory(options = {}) {
  const { forceRefresh = false } = options || {};
  const result = await fetchWithCache(
    CATBOOST_HISTORY_KEY,
    () => apiClient('/api/fare/history', { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.FARE_HISTORY,
      forceRefresh,
      validate: (r) => Boolean(r && Array.isArray(r.predictions)),
    }
  );
  return result.data;
}

// Canonical 10-feature fingerprint for exact CatBoost request deduplication & result reuse
const predictionResultCache = new Map();
const inFlightPredictionPromises = new Map();
const MAX_CONCURRENT_PREDICTIONS = 2;
let activePredictionCount = 0;
const predictionWaitQueue = [];

function acquireConcurrencySlot() {
  if (activePredictionCount < MAX_CONCURRENT_PREDICTIONS) {
    activePredictionCount += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    predictionWaitQueue.push(resolve);
  });
}

function releaseConcurrencySlot() {
  activePredictionCount = Math.max(0, activePredictionCount - 1);
  if (predictionWaitQueue.length > 0 && activePredictionCount < MAX_CONCURRENT_PREDICTIONS) {
    activePredictionCount += 1;
    const nextResolve = predictionWaitQueue.shift();
    if (nextResolve) nextResolve();
  }
}

export function buildCatBoostCanonicalKey(flightData) {
  if (!flightData || typeof flightData !== 'object') return '';
  return [
    String(flightData.airline ?? ''),
    String(flightData.flight ?? ''),
    String(flightData.source_city ?? ''),
    String(flightData.departure_time ?? ''),
    String(flightData.stops ?? ''),
    String(flightData.arrival_time ?? ''),
    String(flightData.destination_city ?? ''),
    String(flightData.class ?? ''),
    Number(flightData.duration ?? 0).toFixed(2),
    String(Number(flightData.days_left ?? 0)),
  ].join('|');
}

export function getCachedCatBoostPrediction(flightData) {
  const key = buildCatBoostCanonicalKey(flightData);
  return key && predictionResultCache.has(key) ? predictionResultCache.get(key) : null;
}

export function seedCachedCatBoostPrediction(flightData, response) {
  const key = buildCatBoostCanonicalKey(flightData);
  if (
    key &&
    response &&
    typeof response.predicted_price === 'number' &&
    Number.isFinite(response.predicted_price)
  ) {
    predictionResultCache.set(key, response);
  }
}

export async function predictAirfare(flightData, options = {}) {
  const {
    recordHistory = true,
    departureDate = null,
    bookingDate = null,
    origin = 'primary',
    useCache = false,
    signal = null,
  } = options || {};

  const cacheKey = buildCatBoostCanonicalKey(flightData);

  if (useCache && !recordHistory && cacheKey && predictionResultCache.has(cacheKey)) {
    return predictionResultCache.get(cacheKey);
  }

  // Deduplicate identical in-flight non-history comparison requests
  if (!recordHistory && cacheKey && inFlightPredictionPromises.has(cacheKey)) {
    return inFlightPredictionPromises.get(cacheKey);
  }

  const executeRequest = async () => {
    if (signal?.aborted) {
      const abortErr = new Error('Prediction request was cancelled.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }

    await acquireConcurrencySlot();
    try {
      if (signal?.aborted) {
        const abortErr = new Error('Prediction request was cancelled.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }

      const queryParams = new URLSearchParams();
      if (recordHistory === false) {
        queryParams.set('record_history', 'false');
      }
      if (departureDate) {
        queryParams.set('departure_date', String(departureDate));
      }
      if (bookingDate) {
        queryParams.set('booking_date', String(bookingDate));
      }
      if (origin && origin !== 'primary') {
        queryParams.set('origin', String(origin));
      }
      const qs = queryParams.toString();
      const endpoint = qs ? `/api/fare/predict?${qs}` : '/api/fare/predict';

      let lastError = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await apiClient(endpoint, {
            method: 'POST',
            body: JSON.stringify(flightData),
          });

          if (
            typeof response.predicted_price !== 'number' ||
            !Number.isFinite(response.predicted_price)
          ) {
            const err = new Error(
              'Unexpected prediction response format: missing numeric predicted_price.'
            );
            err.status = 502;
            throw err;
          }

          if (cacheKey) {
            predictionResultCache.set(cacheKey, response);
          }
          if (recordHistory !== false) {
            invalidateCache([CATBOOST_HISTORY_KEY, 'dashboard:']);
          }

          return response;
        } catch (error) {
          lastError = error;
          if (!isTransientError(error) || attempt === 2 || signal?.aborted) {
            throw error;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      throw lastError;
    } finally {
      releaseConcurrencySlot();
    }
  };

  if (!recordHistory && cacheKey) {
    const promise = executeRequest().finally(() => {
      inFlightPredictionPromises.delete(cacheKey);
    });
    inFlightPredictionPromises.set(cacheKey, promise);
    return promise;
  }

  return executeRequest();
}
