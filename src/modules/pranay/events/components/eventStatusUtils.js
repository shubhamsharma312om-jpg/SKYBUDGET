/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const EVENT_STATUS_OPTIONS = [
  { value: 'Planned', label: 'Planned' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Ongoing', label: 'Ongoing' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

export const EVENT_TYPE_OPTIONS = [
  { value: 'Individual', label: 'Individual' },
  { value: 'Corporate', label: 'Corporate' },
  { value: 'Family', label: 'Family' },
  { value: 'Friends', label: 'Friends' },
  { value: 'Educational', label: 'Educational' },
  { value: 'Other', label: 'Other' },
];

export const GROUP_EVENT_TYPE_OPTIONS = [
  { value: 'Corporate', label: 'Corporate' },
  { value: 'Family', label: 'Family' },
  { value: 'Friends', label: 'Friends' },
  { value: 'Educational', label: 'Educational' },
  { value: 'Other', label: 'Other' },
];

export function normalizeDisplayStatus(status) {
  const s = String(status || 'Planned').trim();
  if (s.toLowerCase() === 'upcoming') return 'Planned';
  return s || 'Planned';
}

export function getEventStatusVariant(status) {
  const normalized = normalizeDisplayStatus(status).toLowerCase();
  switch (normalized) {
    case 'confirmed':
      return 'success';
    case 'ongoing':
      return 'warning';
    case 'completed':
      return 'neutral';
    case 'cancelled':
      return 'error';
    case 'planned':
    default:
      return 'info';
  }
}

export function isUpcomingEvent(evt, todayIso) {
  const status = normalizeDisplayStatus(evt.status).toLowerCase();
  if (status === 'completed' || status === 'cancelled' || status === 'ongoing') {
    return false;
  }
  const dep = String(evt.departure_date || evt.departureDate || '').slice(0, 10);
  if (!dep) return status === 'planned' || status === 'confirmed';
  return dep >= todayIso;
}
