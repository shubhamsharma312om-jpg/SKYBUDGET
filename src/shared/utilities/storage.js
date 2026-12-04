/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const STORAGE_KEYS = {
  EVENTS: 'skybudget_events_v1',
  TRAVELLERS: 'skybudget_travellers_v1',
  BUDGETS: 'skybudget_budgets_v1',
  ESTIMATES: 'skybudget_estimates_v1'
};

export function getStoredData(key, fallback = []) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch (e) {
    console.error(`Error reading storage key ${key}:`, e);
    return fallback;
  }
}

export function setStoredData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Error writing storage key ${key}:`, e);
  }
}
