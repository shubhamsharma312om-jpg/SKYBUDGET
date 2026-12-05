/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';

export const NOTIFICATIONS_UPDATED_EVENT = 'skybudget:notifications-updated';

export const NOTIFICATION_CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'event_reminder', label: 'Event Reminders' },
  { value: 'budget_alert', label: 'Budget Alerts' },
  { value: 'expense_alert', label: 'Expense Alerts' },
  { value: 'travel_update', label: 'Travel Updates' },
];

export const NOTIFICATION_STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'unread', label: 'Unread Only' },
  { value: 'read', label: 'Read Only' },
];

export const NOTIFICATION_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
];

export function emitNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export async function fetchNotifications(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v).trim());
    }
  });
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiClient(`/api/notifications${suffix}`, { method: 'GET' });
}

export async function syncNotifications() {
  const res = await apiClient('/api/notifications/sync', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  emitNotificationsUpdated();
  return res;
}

export async function markNotificationRead(id) {
  const res = await apiClient(`/api/notifications/${id}/read`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
  emitNotificationsUpdated();
  return res;
}

export async function markAllNotificationsRead() {
  const res = await apiClient('/api/notifications/mark-all-read', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  emitNotificationsUpdated();
  return res;
}

export async function deleteNotification(id) {
  const res = await apiClient(`/api/notifications/${id}`, {
    method: 'DELETE',
  });
  emitNotificationsUpdated();
  return res;
}
