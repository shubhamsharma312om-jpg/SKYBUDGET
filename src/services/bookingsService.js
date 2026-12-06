/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import {
  CACHE_TTL,
  buildCacheKey,
  fetchWithCache,
  getCacheEntry,
  invalidateCache,
} from './dataCacheService';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function getCachedBookings(params = {}) {
  return getCacheEntry(buildCacheKey('bookings:list', params));
}

export async function fetchBookings(params = {}, options = {}) {
  const { forceRefresh = false, onBackgroundUpdate = null } = options || {};
  const key = buildCacheKey('bookings:list', params);
  const query = buildQuery(params);
  const res = await fetchWithCache(
    key,
    () => apiClient(`/api/bookings${query}`, { method: 'GET' }),
    {
      ttlMs: CACHE_TTL.BOOKINGS,
      forceRefresh,
      validate: (data) => Boolean(data && Array.isArray(data.items)),
      onBackgroundUpdate,
    }
  );
  return res.data;
}

export async function fetchPaymentGatewayConfig() {
  return apiClient('/api/bookings/payment-config', { method: 'GET' });
}

export async function createBooking(payload) {
  const created = await apiClient('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['bookings:', 'dashboard:']);
  return created;
}

export async function updateBooking(bookingId, payload) {
  const updated = await apiClient(`/api/bookings/${bookingId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  invalidateCache(['bookings:', 'dashboard:']);
  return updated;
}

export async function deleteBooking(bookingId) {
  const res = await apiClient(`/api/bookings/${bookingId}`, {
    method: 'DELETE',
  });
  invalidateCache(['bookings:', 'dashboard:']);
  return res;
}

export async function initiateBookingPayment(bookingId, payload = {}) {
  const res = await apiClient(`/api/bookings/${bookingId}/payments/initiate`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['bookings:', 'dashboard:']);
  return res;
}

export async function verifyBookingPayment(bookingId, payload) {
  const res = await apiClient(`/api/bookings/${bookingId}/payments/verify`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['bookings:', 'dashboard:']);
  return res;
}
