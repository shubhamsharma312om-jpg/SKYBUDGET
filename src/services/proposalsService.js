/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import { invalidateCache } from './dataCacheService';
import { emitNotificationsUpdated } from './notificationsService';

export async function fetchEventProposals(eventId) {
  return apiClient(`/api/events/${eventId}/proposals`, { method: 'GET' });
}

export async function createEventProposal(eventId, payload) {
  const res = await apiClient(`/api/events/${eventId}/proposals`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'dashboard:', 'notifications:']);
  emitNotificationsUpdated();
  return res;
}

export async function updateEventProposal(eventId, proposalId, payload) {
  const res = await apiClient(`/api/events/${eventId}/proposals/${proposalId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'dashboard:']);
  return res;
}

export async function fetchEventReceipt(eventId) {
  return apiClient(`/api/events/${eventId}/receipt`, { method: 'GET' });
}

export async function createUnpaidBookingWithEvent(payload) {
  const res = await apiClient('/api/bookings/unpaid-with-event', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  invalidateCache(['events:', 'bookings:', 'dashboard:', 'notifications:', 'fare:history']);
  emitNotificationsUpdated();
  return res;
}
