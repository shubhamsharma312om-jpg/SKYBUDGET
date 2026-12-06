/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

function resolveApiBaseUrl() {
  const candidates = [
    import.meta?.env?.VITE_API_BASE_URL,
    import.meta?.env?.VITE_API_URL,
  ];
  const raw = candidates
    .find((val) => typeof val === 'string' && val.trim().length > 0)
    ?.trim()
    .replace(/\/+$/, '');

  if (!raw) return '';

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    // Never bypass the SKYBUDGET backend proxy to call the upstream ML API directly
    if (parsed.hostname === 'air-fare-predictor-catboost-7000.onrender.com') {
      return '';
    }
    const isLocalTarget =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '0.0.0.0';
    const isBrowserLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocalTarget && !isBrowserLocal) {
      return '';
    }
    // Prevent /api/api/... duplication because all service endpoints already start with /api/
    return raw.replace(/\/api$/i, '');
  } catch {
    // Ignore invalid non-URL placeholders and fall back to same-origin proxy
    return '';
  }
}

export const API_BASE_URL = resolveApiBaseUrl();
const DEFAULT_TIMEOUT_MS = 48000;

function buildApiUrl(endpoint) {
  const path = String(endpoint || '').startsWith('/')
    ? String(endpoint)
    : `/${String(endpoint || '')}`;
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

function formatHttpErrorMessage(status, serverMessage) {
  if (serverMessage) {
    return serverMessage;
  }
  switch (status) {
    case 400:
      return 'Invalid request sent to the server (HTTP 400).';
    case 404:
      return 'Requested API endpoint or record was not found (HTTP 404).';
    case 409:
      return 'Duplicate or conflicting record detected (HTTP 409).';
    case 422:
      return 'Input validation failed (HTTP 422). Please check all form fields.';
    case 500:
      return 'Internal server error occurred while processing the request (HTTP 500).';
    case 502:
      return 'Bad gateway received from an upstream service (HTTP 502).';
    case 503:
      return 'Backend service or database is temporarily unavailable (HTTP 503).';
    case 504:
      return 'Request timed out waiting for the upstream service (HTTP 504).';
    default:
      return `API request failed with HTTP ${status}.`;
  }
}

export async function apiClient(endpoint, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers: customHeaders, ...fetchOptions } = options;
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(customHeaders || {}),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(buildApiUrl(endpoint), {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsedBody = null;
    let isMalformedJson = false;

    if (rawText) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        isMalformedJson = true;
      }
    }

    if (!response.ok) {
      let serverMessage = '';
      if (parsedBody && typeof parsedBody === 'object') {
        if (typeof parsedBody.error === 'string') {
          serverMessage = parsedBody.error;
        } else if (typeof parsedBody.detail === 'string') {
          serverMessage = parsedBody.detail;
        } else if (Array.isArray(parsedBody.detail)) {
          serverMessage = parsedBody.detail
            .map((item) => item?.msg || JSON.stringify(item))
            .join('; ');
        } else if (typeof parsedBody.message === 'string') {
          serverMessage = parsedBody.message;
        }
      }

      const err = new Error(formatHttpErrorMessage(response.status, serverMessage));
      err.status = response.status;
      err.payload = parsedBody;
      throw err;
    }

    if (isMalformedJson || parsedBody === null) {
      const err = new Error('Received a malformed or empty JSON response from the backend.');
      err.status = 502;
      throw err;
    }

    return parsedBody;
  } catch (error) {
    if (error && error.name === 'AbortError') {
      const timeoutErr = new Error(
        'Request timed out waiting for the CatBoost service. Render cold starts can take up to 30–45 seconds—please retry.'
      );
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    if (error instanceof TypeError) {
      const netErr = new Error(
        'Network error: Unable to reach the SKYBUDGET backend server. Verify the backend is running.'
      );
      netErr.status = 0;
      throw netErr;
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
