/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const CACHE_TTL = {
  DASHBOARD_SUMMARY: 45 * 1000,
  EVENTS: 60 * 1000,
  PASSENGERS: 2 * 60 * 1000,
  BUDGETS: 45 * 1000,
  EXPENSES: 45 * 1000,
  ANALYTICS: 60 * 1000,
  REPORTS: 60 * 1000,
  NOTIFICATIONS: 30 * 1000,
  SETTINGS: 5 * 60 * 1000,
  MODEL_INFO: 5 * 60 * 1000,
  FARE_HISTORY: 45 * 1000,
  BOOKINGS: 45 * 1000,
  DB_HEALTH: 30 * 1000,
};

const cacheStore = new Map();
const subscribers = new Map();
const uiStateStore = new Map();

function ensureEntry(key) {
  let entry = cacheStore.get(key);
  if (!entry) {
    entry = {
      key,
      data: undefined,
      hasData: false,
      lastFetchedAt: null,
      expiresAt: 0,
      loading: false,
      refreshing: false,
      error: null,
      inFlight: null,
    };
    cacheStore.set(key, entry);
  }
  return entry;
}

function notifyKeySubscribers(key, entry) {
  const snapshot = getCacheEntry(key);
  const exact = subscribers.get(key);
  if (exact) {
    exact.forEach((cb) => {
      try {
        cb(snapshot, entry);
      } catch {
        // Ignore subscriber callback errors
      }
    });
  }
}

export function normalizeFilterParams(params = {}) {
  if (!params || typeof params !== 'object') return {};
  const out = {};
  Object.keys(params)
    .sort()
    .forEach((k) => {
      const v = params[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        out[k] = String(v).trim();
      }
    });
  return out;
}

export function buildCacheKey(prefix, params = null) {
  if (!params || typeof params !== 'object') {
    return prefix;
  }
  const normalized = normalizeFilterParams(params);
  const keys = Object.keys(normalized);
  if (keys.length === 0) {
    return `${prefix}:all`;
  }
  return `${prefix}:${JSON.stringify(normalized)}`;
}

export function getCacheEntry(key) {
  const entry = cacheStore.get(key);
  if (!entry || !entry.hasData) {
    return {
      key,
      data: undefined,
      hasData: false,
      isFresh: false,
      isStale: false,
      lastFetchedAt: null,
      expiresAt: 0,
      loading: Boolean(entry?.loading),
      refreshing: Boolean(entry?.refreshing),
      error: entry?.error || null,
    };
  }
  const now = Date.now();
  const isFresh = now < entry.expiresAt;
  return {
    key,
    data: entry.data,
    hasData: true,
    isFresh,
    isStale: !isFresh,
    lastFetchedAt: entry.lastFetchedAt,
    expiresAt: entry.expiresAt,
    loading: entry.loading,
    refreshing: entry.refreshing,
    error: entry.error,
  };
}

export function subscribeCache(key, listener) {
  if (!key || typeof listener !== 'function') {
    return () => {};
  }
  let set = subscribers.get(key);
  if (!set) {
    set = new Set();
    subscribers.set(key, set);
  }
  set.add(listener);
  return () => {
    const cur = subscribers.get(key);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) {
      subscribers.delete(key);
    }
  };
}

export function setCacheData(key, data, ttlMs = CACHE_TTL.EVENTS) {
  if (data === undefined || data === null) return null;
  const entry = ensureEntry(key);
  const now = Date.now();
  entry.data = data;
  entry.hasData = true;
  entry.lastFetchedAt = now;
  entry.expiresAt = now + Math.max(0, ttlMs);
  entry.loading = false;
  entry.refreshing = false;
  entry.error = null;
  notifyKeySubscribers(key, entry);
  return entry;
}

export async function fetchWithCache(key, fetcher, options = {}) {
  const {
    ttlMs = CACHE_TTL.EVENTS,
    forceRefresh = false,
    staleWhileRevalidate = true,
    validate = (val) => val !== undefined && val !== null,
    onBackgroundUpdate = null,
  } = options;

  const entry = ensureEntry(key);
  const now = Date.now();

  if (!forceRefresh && entry.hasData && now < entry.expiresAt) {
    return {
      data: entry.data,
      fromCache: true,
      stale: false,
      refreshing: Boolean(entry.inFlight),
      lastFetchedAt: entry.lastFetchedAt,
    };
  }

  const runFetch = () => {
    if (entry.inFlight) {
      return entry.inFlight;
    }

    entry.loading = !entry.hasData;
    entry.refreshing = entry.hasData;
    entry.error = null;
    notifyKeySubscribers(key, entry);

    const promise = Promise.resolve()
      .then(() => fetcher())
      .then((result) => {
        if (!validate(result)) {
          throw new Error(`Received incomplete response for cache key "${key}".`);
        }
        const finishedAt = Date.now();
        entry.data = result;
        entry.hasData = true;
        entry.lastFetchedAt = finishedAt;
        entry.expiresAt = finishedAt + Math.max(0, ttlMs);
        entry.loading = false;
        entry.refreshing = false;
        entry.error = null;
        notifyKeySubscribers(key, entry);
        return result;
      })
      .catch((err) => {
        entry.loading = false;
        entry.refreshing = false;
        entry.error = err?.message || 'Request failed.';
        notifyKeySubscribers(key, entry);
        throw err;
      })
      .finally(() => {
        entry.inFlight = null;
      });

    entry.inFlight = promise;
    return promise;
  };

  if (!forceRefresh && staleWhileRevalidate && entry.hasData) {
    const bgPromise = runFetch();
    bgPromise
      .then((freshData) => {
        if (typeof onBackgroundUpdate === 'function') {
          onBackgroundUpdate(freshData, entry.lastFetchedAt);
        }
      })
      .catch(() => {
        // Keep previously valid cached data if background refresh fails
      });

    return {
      data: entry.data,
      fromCache: true,
      stale: true,
      refreshing: true,
      lastFetchedAt: entry.lastFetchedAt,
      backgroundPromise: bgPromise,
    };
  }

  const data = await runFetch();
  return {
    data,
    fromCache: false,
    stale: false,
    refreshing: false,
    lastFetchedAt: entry.lastFetchedAt,
  };
}

export function invalidateCache(prefixes, { dropData = false } = {}) {
  const prefixList = Array.isArray(prefixes) ? prefixes : [prefixes];
  for (const [key, entry] of cacheStore.entries()) {
    const matched = prefixList.some((prefix) => prefix && key.startsWith(prefix));
    if (!matched) continue;
    entry.expiresAt = 0;
    if (dropData) {
      entry.data = undefined;
      entry.hasData = false;
      entry.lastFetchedAt = null;
    }
    notifyKeySubscribers(key, entry);
  }
}

export function clearAllCache() {
  cacheStore.clear();
  uiStateStore.clear();
}

export function getUiState(pageKey, defaultState = {}) {
  if (!uiStateStore.has(pageKey)) {
    return { ...defaultState };
  }
  return { ...defaultState, ...uiStateStore.get(pageKey) };
}

export function setUiState(pageKey, patch) {
  const prev = uiStateStore.get(pageKey) || {};
  uiStateStore.set(pageKey, { ...prev, ...patch });
}

export function formatLastUpdatedLabel(timestamp) {
  if (!timestamp) return '';
  const ms =
    typeof timestamp === 'number'
      ? timestamp
      : new Date(
          typeof timestamp === 'string' && !timestamp.includes('T')
            ? `${timestamp.replace(' ', 'T')}Z`
            : timestamp
        ).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 10) return 'Updated just now';
  if (diffSec < 60) return `Updated ${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Updated ${diffHr}h ago`;
}
