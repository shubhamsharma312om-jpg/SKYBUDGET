/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';

let inFlightHealthPromise = null;

function isTransientError(error) {
  if (!error) return false;
  return error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504;
}

export async function checkCatBoostHealth({ retries = 2, delayMs = 2500, force = false } = {}) {
  if (!force && inFlightHealthPromise) {
    return inFlightHealthPromise;
  }

  const runCheck = async () => {
    let lastError = null;

    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const res = await apiClient('/api/fare/health', { method: 'GET' });
        const upstream = res.upstream && typeof res.upstream === 'object' ? res.upstream : res;
        const isHealthy = upstream.status === 'healthy' && upstream.model_loaded === true;

        if (isHealthy) {
          return {
            status: 'connected',
            connected: true,
            model_loaded: true,
            model_name: upstream.model_name || res.model_name || 'CatBoost Regressor',
            model_version: upstream.model_version || res.model_version || null,
            upstream,
            error: null,
          };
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

export async function fetchModelInfo() {
  return apiClient('/api/fare/model-info', { method: 'GET' });
}

export async function fetchPredictionHistory() {
  return apiClient('/api/fare/history', { method: 'GET' });
}

export async function predictAirfare(flightData) {
  let lastError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await apiClient('/api/fare/predict', {
        method: 'POST',
        body: JSON.stringify(flightData),
      });

      if (typeof response.predicted_price !== 'number' || !Number.isFinite(response.predicted_price)) {
        const err = new Error('Unexpected prediction response format: missing numeric predicted_price.');
        err.status = 502;
        throw err;
      }

      return response;
    } catch (error) {
      lastError = error;
      if (!isTransientError(error) || attempt === 2) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
  }

  throw lastError;
}
