/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getStoredData, setStoredData, STORAGE_KEYS } from '../shared/utilities/storage';

export function getTravellers() {
  const data = getStoredData(STORAGE_KEYS.TRAVELLERS, []);
  return Array.isArray(data) ? data : [];
}

export function saveTraveller(traveller) {
  const current = getTravellers();
  const newTraveller = {
    id: `TRV-${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    ...traveller,
  };
  const updated = [newTraveller, ...current];
  setStoredData(STORAGE_KEYS.TRAVELLERS, updated);
  return newTraveller;
}
