/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getStoredData, setStoredData, STORAGE_KEYS } from '../shared/utilities/storage';

export function getEvents() {
  const events = getStoredData(STORAGE_KEYS.EVENTS, []);
  return Array.isArray(events) ? events : [];
}

export function saveEvent(eventData) {
  const events = getEvents();
  const newEvent = {
    id: `EVT-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    ...eventData,
  };
  const updated = [newEvent, ...events];
  setStoredData(STORAGE_KEYS.EVENTS, updated);
  return newEvent;
}
