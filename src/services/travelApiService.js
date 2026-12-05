/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import { emitNotificationsUpdated } from './notificationsService';

export async function checkDatabaseHealth() {
  try {
    return await apiClient('/api/database/health', { method: 'GET', timeoutMs: 12000 });
  } catch (err) {
    return {
      status: err?.status === 503 ? 'unconfigured' : 'unavailable',
      connected: false,
      error: err?.message || 'Database health check failed.',
    };
  }
}

// Passengers
export function fetchPassengers(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiClient(`/api/passengers${suffix}`, { method: 'GET' });
}

export function createPassenger(payload) {
  return apiClient('/api/passengers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchPassengerById(id) {
  return apiClient(`/api/passengers/${id}`, { method: 'GET' });
}

export function updatePassenger(id, payload) {
  return apiClient(`/api/passengers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deletePassenger(id) {
  return apiClient(`/api/passengers/${id}`, { method: 'DELETE' });
}

// Events & Event Passengers
export function fetchEvents(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiClient(`/api/events${suffix}`, { method: 'GET' });
}

export async function createEvent(payload) {
  const res = await apiClient('/api/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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
  emitNotificationsUpdated();
  return res;
}

export async function deleteEvent(id) {
  const res = await apiClient(`/api/events/${id}`, { method: 'DELETE' });
  emitNotificationsUpdated();
  return res;
}

export function fetchEventPassengers(eventId) {
  return apiClient(`/api/events/${eventId}/passengers`, { method: 'GET' });
}

export function assignEventPassengers(eventId, payload) {
  return apiClient(`/api/events/${eventId}/passengers`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function removeEventPassenger(eventId, passengerId) {
  return apiClient(`/api/events/${eventId}/passengers/${passengerId}`, {
    method: 'DELETE',
  });
}

// Budgets
export function fetchBudgets(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiClient(`/api/budgets${suffix}`, { method: 'GET' });
}

export function fetchBudgetById(id) {
  return apiClient(`/api/budgets/${id}`, { method: 'GET' });
}

export async function createBudget(payload) {
  const res = await apiClient('/api/budgets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  emitNotificationsUpdated();
  return res;
}

export async function updateBudget(id, payload) {
  const res = await apiClient(`/api/budgets/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  emitNotificationsUpdated();
  return res;
}

export async function deleteBudget(id) {
  const res = await apiClient(`/api/budgets/${id}`, { method: 'DELETE' });
  emitNotificationsUpdated();
  return res;
}

// Expenses
export function fetchExpenses(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiClient(`/api/expenses${suffix}`, { method: 'GET' });
}

export function fetchExpenseById(id) {
  return apiClient(`/api/expenses/${id}`, { method: 'GET' });
}

export async function createExpense(payload) {
  const res = await apiClient('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  emitNotificationsUpdated();
  return res;
}

export async function updateExpense(id, payload) {
  const res = await apiClient(`/api/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  emitNotificationsUpdated();
  return res;
}

export async function deleteExpense(id) {
  const res = await apiClient(`/api/expenses/${id}`, { method: 'DELETE' });
  emitNotificationsUpdated();
  return res;
}
