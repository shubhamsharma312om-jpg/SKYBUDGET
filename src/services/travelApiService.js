/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import { emitNotificationsUpdated } from './notificationsService';
import {
  CACHE_TTL,
  buildCacheKey,
  fetchWithCache,
  getCacheEntry,
  invalidateCache,
} from './dataCacheService';

function buildQuerySuffix(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  return qs.toString() ? `?${qs.toString()}` : '';
}

export function getCachedDatabaseHealth() {
  const entry = getCacheEntry('database:health');
  return entry.hasData ? entry.data : null;
}

export async function checkDatabaseHealth(options = {}) {
  const { forceRefresh = false } = options || {};
  try {
    const res = await fetchWithCache(
      'database:health',
      () => apiClient('/api/database/health', { method: 'GET', timeoutMs: 12000 }),
      {
        ttlMs: CACHE_TTL.DB_HEALTH,
        forceRefresh,
        staleWhileRevalidate: false,
        validate: (r) => Boolean(r && r.connected === true),
      }
    );
    return res.data;
  } catch (err) {
    return {
      status: err?.status === 503 ? 'unconfigured' : 'unavailable',
      connected: false,
      error: err?.message || 'Database health check failed.',
    };
  }
}

// Passengers
export function getCachedPassengers(params = {}) {
  const key = buildCacheKey('passengers:list', params);
  return getCacheEntry(key);
}

export async function fetchPassengers(params = {}, options = {}) {
  const { forceRefresh = false, onBackgroundUpdate = null } = options || {};
  const key = buildCacheKey('passengers:list', params);
  const suffix = buildQuerySuffix(params);
  const result = await fetchWithCache(
    key,
    () => apiClient(`/api/passengers${suffix}`, { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.PASSENGERS,
      forceRefresh,
      validate: (data) => Array.isArray(data),
      onBackgroundUpdate,
    }
  );
  return result.data;
}

export async function createPassenger(payload) {
  const res = await apiClient('/api/passengers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['passengers:', 'events:', 'dashboard:', 'settings:']);
  return res;
}

export function fetchPassengerById(id) {
  return apiClient(`/api/passengers/${id}`, { method: 'GET' });
}

export async function updatePassenger(id, payload) {
  const res = await apiClient(`/api/passengers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateCache(['passengers:', 'events:', 'budgets:', 'expenses:', 'dashboard:']);
  return res;
}

export async function deletePassenger(id) {
  const res = await apiClient(`/api/passengers/${id}`, { method: 'DELETE' });
  invalidateCache(['passengers:', 'events:', 'dashboard:', 'settings:']);
  return res;
}

// Events & Event Passengers
export function getCachedEvents(params = {}) {
  const key = buildCacheKey('events:list', params);
  return getCacheEntry(key);
}

export async function fetchEvents(params = {}, options = {}) {
  const { forceRefresh = false, onBackgroundUpdate = null } = options || {};
  const key = buildCacheKey('events:list', params);
  const suffix = buildQuerySuffix(params);
  const result = await fetchWithCache(
    key,
    () => apiClient(`/api/events${suffix}`, { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.EVENTS,
      forceRefresh,
      validate: (data) => Array.isArray(data),
      onBackgroundUpdate,
    }
  );
  return result.data;
}

export async function createEvent(payload) {
  const res = await apiClient('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'passengers:', 'budgets:', 'dashboard:', 'notifications:', 'fare:history', 'settings:']);
  emitNotificationsUpdated();
  return res;
}

export function fetchEventById(id) {
  return apiClient(`/api/events/${id}`, { method: 'GET' });
}

export async function updateEvent(id, payload) {
  const res = await apiClient(`/api/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'passengers:', 'budgets:', 'expenses:', 'dashboard:', 'notifications:']);
  emitNotificationsUpdated();
  return res;
}

export async function deleteEvent(id) {
  const res = await apiClient(`/api/events/${id}`, { method: 'DELETE' });
  invalidateCache(['events:', 'passengers:', 'dashboard:', 'notifications:', 'settings:']);
  emitNotificationsUpdated();
  return res;
}

export function fetchEventPassengers(eventId) {
  return apiClient(`/api/events/${eventId}/passengers`, { method: 'GET' });
}

export async function assignEventPassengers(eventId, payload) {
  const res = await apiClient(`/api/events/${eventId}/passengers`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'passengers:', 'dashboard:']);
  return res;
}

export async function removeEventPassenger(eventId, passengerId) {
  const res = await apiClient(`/api/events/${eventId}/passengers/${passengerId}`, {
    method: 'DELETE',
  });
  invalidateCache(['events:', 'passengers:', 'dashboard:']);
  return res;
}

export function fetchEventQuotations(eventId) {
  return apiClient(`/api/events/${eventId}/quotations`, { method: 'GET' });
}

export async function generateEventQuotation(eventId, payload = {}) {
  const res = await apiClient(`/api/events/${eventId}/quotations`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:']);
  return res;
}

// Budgets
export function getCachedBudgets(params = {}) {
  const key = buildCacheKey('budgets:list', params);
  return getCacheEntry(key);
}

export async function fetchBudgets(params = {}, options = {}) {
  const { forceRefresh = false, onBackgroundUpdate = null } = options || {};
  const key = buildCacheKey('budgets:list', params);
  const suffix = buildQuerySuffix(params);
  const result = await fetchWithCache(
    key,
    () => apiClient(`/api/budgets${suffix}`, { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.BUDGETS,
      forceRefresh,
      validate: (data) => Array.isArray(data),
      onBackgroundUpdate,
    }
  );
  return result.data;
}

export function fetchBudgetById(id) {
  return apiClient(`/api/budgets/${id}`, { method: 'GET' });
}

export async function createBudget(payload) {
  const res = await apiClient('/api/budgets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['budgets:', 'events:', 'passengers:', 'dashboard:', 'notifications:', 'settings:']);
  emitNotificationsUpdated();
  return res;
}

export async function updateBudget(id, payload) {
  const res = await apiClient(`/api/budgets/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateCache(['budgets:', 'events:', 'passengers:', 'expenses:', 'dashboard:', 'notifications:']);
  emitNotificationsUpdated();
  return res;
}

export async function deleteBudget(id) {
  const res = await apiClient(`/api/budgets/${id}`, { method: 'DELETE' });
  invalidateCache(['budgets:', 'events:', 'passengers:', 'dashboard:', 'notifications:', 'settings:']);
  emitNotificationsUpdated();
  return res;
}

// Expenses
export function getCachedExpenses(params = {}) {
  const key = buildCacheKey('expenses:list', params);
  return getCacheEntry(key);
}

export async function fetchExpenses(params = {}, options = {}) {
  const { forceRefresh = false, onBackgroundUpdate = null } = options || {};
  const key = buildCacheKey('expenses:list', params);
  const suffix = buildQuerySuffix(params);
  const result = await fetchWithCache(
    key,
    () => apiClient(`/api/expenses${suffix}`, { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.EXPENSES,
      forceRefresh,
      validate: (data) => Array.isArray(data),
      onBackgroundUpdate,
    }
  );
  return result.data;
}

export function fetchExpenseById(id) {
  return apiClient(`/api/expenses/${id}`, { method: 'GET' });
}

export async function createExpense(payload) {
  const res = await apiClient('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['expenses:', 'budgets:', 'events:', 'passengers:', 'dashboard:', 'notifications:', 'settings:']);
  emitNotificationsUpdated();
  return res;
}

export async function updateExpense(id, payload) {
  const res = await apiClient(`/api/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  invalidateCache(['expenses:', 'budgets:', 'events:', 'passengers:', 'dashboard:', 'notifications:']);
  emitNotificationsUpdated();
  return res;
}

export async function deleteExpense(id) {
  const res = await apiClient(`/api/expenses/${id}`, { method: 'DELETE' });
  invalidateCache(['expenses:', 'budgets:', 'events:', 'passengers:', 'dashboard:', 'notifications:', 'settings:']);
  emitNotificationsUpdated();
  return res;
}
