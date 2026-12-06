/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import { getStoredData, setStoredData, STORAGE_KEYS } from './storageService';
import { emitNotificationsUpdated } from './notificationsService';
import {
  CACHE_TTL,
  fetchWithCache,
  getCacheEntry,
  invalidateCache,
  setCacheData,
} from './dataCacheService';

const SETTINGS_CACHE_KEY = 'settings:app';

export const SETTINGS_STORAGE_KEY = 'skybudget_app_settings_v1';
export const SETTINGS_UPDATED_EVENT = 'skybudget:settings-updated';

export const DEFAULT_SETTINGS = {
  general: {
    applicationName: 'SKYBUDGET',
    currency: 'INR',
    dateFormat: 'DD/MM/YYYY',
    timeZone: 'Asia/Kolkata',
    defaultDashboardDateRange: 'all',
    defaultCalendarView: 'month',
  },
  travelPreferences: {
    defaultAirline: 'Air_India',
    defaultTravelClass: 'Economy',
    defaultDepartureTime: 'Morning',
    defaultArrivalTime: 'Afternoon',
    defaultDuration: '3.75',
    defaultStops: 'one',
  },
  notifications: {
    eventReminders: true,
    departureReminders: true,
    budgetAlerts: true,
    expenseAlerts: true,
  },
};

export const DATE_FORMAT_OPTIONS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (India Standard)' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (ISO 8601)' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
];

export const TIME_ZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST · UTC+05:30)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
];

export const CALENDAR_VIEW_OPTIONS = [
  { value: 'month', label: 'Current Travel Month (Recommended)' },
  { value: 'next_month', label: 'Next Month Forecast Window' },
  { value: 'upcoming_window', label: 'Current Local Month' },
];

export function mergeSettingsWithDefaults(raw) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const g = obj.general && typeof obj.general === 'object' ? obj.general : {};
  const t = obj.travelPreferences && typeof obj.travelPreferences === 'object' ? obj.travelPreferences : {};
  const n = obj.notifications && typeof obj.notifications === 'object' ? obj.notifications : {};

  return {
    general: {
      ...DEFAULT_SETTINGS.general,
      ...g,
      currency: 'INR',
    },
    travelPreferences: {
      ...DEFAULT_SETTINGS.travelPreferences,
      ...t,
      defaultDuration:
        Number.isFinite(Number(t.defaultDuration)) && Number(t.defaultDuration) > 0
          ? String(Number(t.defaultDuration))
          : DEFAULT_SETTINGS.travelPreferences.defaultDuration,
    },
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...n,
    },
  };
}

export function getCachedSettings() {
  const stored = getStoredData(SETTINGS_STORAGE_KEY, null);
  return mergeSettingsWithDefaults(stored);
}

export function cacheSettings(settings) {
  const normalized = mergeSettingsWithDefaults(settings);
  setStoredData(SETTINGS_STORAGE_KEY, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function getCachedSettingsPayload() {
  const entry = getCacheEntry(SETTINGS_CACHE_KEY);
  return entry.hasData ? entry.data : null;
}

export async function fetchSettings(options = {}) {
  const { forceRefresh = false } = options || {};
  const result = await fetchWithCache(
    SETTINGS_CACHE_KEY,
    async () => {
      const res = await apiClient('/api/settings', { method: 'GET' });
      const normalized = cacheSettings(res?.settings);
      return {
        settings: normalized,
        updatedAt: res?.updatedAt || null,
        dataManagement: res?.dataManagement || null,
      };
    },
    {
      ttlMs: CACHE_TTL.SETTINGS,
      forceRefresh,
      validate: (r) => Boolean(r && r.settings),
    }
  );
  return result.data;
}

export async function saveSettings(payload) {
  const res = await apiClient('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  const normalized = cacheSettings(res?.settings);
  const formatted = {
    settings: normalized,
    updatedAt: res?.updatedAt || null,
    dataManagement: res?.dataManagement || null,
  };
  setCacheData(SETTINGS_CACHE_KEY, formatted, CACHE_TTL.SETTINGS);
  invalidateCache(['notifications:']);
  emitNotificationsUpdated();
  return formatted;
}

export async function resetSettings() {
  const res = await apiClient('/api/settings/reset', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const normalized = cacheSettings(res?.settings);
  const formatted = {
    settings: normalized,
    updatedAt: res?.updatedAt || null,
    dataManagement: res?.dataManagement || null,
  };
  setCacheData(SETTINGS_CACHE_KEY, formatted, CACHE_TTL.SETTINGS);
  invalidateCache(['notifications:']);
  emitNotificationsUpdated();
  return formatted;
}

export async function checkFastApiHealth() {
  try {
    const res = await apiClient('/api/health', { method: 'GET', timeoutMs: 8000 });
    return {
      connected: res?.status === 'ok' || res?.connected === true,
      status: res?.status || 'ok',
      service: res?.service || 'SKYBUDGET FastAPI Backend',
      runtime: res?.runtime || 'python-fastapi',
      port: res?.port || 8001,
      timestamp: res?.timestamp || null,
    };
  } catch (err) {
    return {
      connected: false,
      status: 'unavailable',
      error: err?.message || 'FastAPI backend health check failed.',
    };
  }
}

export const checkNodeApiHealth = checkFastApiHealth;

export async function fetchSavedPredictionsSummary() {
  const savedLocal = getStoredData(STORAGE_KEYS.ESTIMATES, []);
  const savedCount = Array.isArray(savedLocal) ? savedLocal.length : 0;
  let sessionCount = 0;
  try {
    const historyRes = await apiClient('/api/fare/history', { method: 'GET', timeoutMs: 8000 });
    sessionCount = Number(historyRes?.total || 0);
  } catch {
    sessionCount = 0;
  }
  return {
    savedCount,
    sessionCount,
  };
}
