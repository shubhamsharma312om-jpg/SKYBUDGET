/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getStoredData, setStoredData, STORAGE_KEYS } from '../shared/utilities/storage';

const INITIAL_TRAVELLERS = [
  { id: 'TRV-1', name: 'Aarav Sharma', email: 'aarav.sharma@corp.in', department: 'Engineering', status: 'Assigned', route: 'DEL → BLR' },
  { id: 'TRV-2', name: 'Priya Patel', email: 'priya.patel@corp.in', department: 'Product', status: 'Assigned', route: 'DEL → BOM' },
  { id: 'TRV-3', name: 'Rohan Gupta', email: 'rohan.g@corp.in', department: 'Sales', status: 'Confirmed', route: 'BOM → HYD' },
  { id: 'TRV-4', name: 'Ananya Iyer', email: 'ananya.iyer@corp.in', department: 'Marketing', status: 'Pending', route: 'BLR → CCU' },
  { id: 'TRV-5', name: 'Vikram Malhotra', email: 'vikram.m@corp.in', department: 'Leadership', status: 'Assigned', route: 'DEL → MAA' }
];

export function getTravellers() {
  const data = getStoredData(STORAGE_KEYS.TRAVELLERS, null);
  if (!data) {
    setStoredData(STORAGE_KEYS.TRAVELLERS, INITIAL_TRAVELLERS);
    return INITIAL_TRAVELLERS;
  }
  return data;
}

export function saveTraveller(traveller) {
  const current = getTravellers();
  const updated = [{ id: `TRV-${current.length + 1}`, ...traveller }, ...current];
  setStoredData(STORAGE_KEYS.TRAVELLERS, updated);
  return updated[0];
}
