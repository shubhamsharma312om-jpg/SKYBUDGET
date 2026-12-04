/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Supported Domestic Indian Airports for SKYBUDGET
 * Restricted strictly to domestic Indian aviation.
 */
export const AIRPORTS = [
  { code: 'DEL', name: 'Indira Gandhi International Airport', city: 'Delhi', state: 'Delhi NCR' },
  { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj International Airport', city: 'Mumbai', state: 'Maharashtra' },
  { code: 'BLR', name: 'Kempegowda International Airport', city: 'Bangalore', state: 'Karnataka' },
  { code: 'CCU', name: 'Netaji Subhash Chandra Bose International Airport', city: 'Kolkata', state: 'West Bengal' },
  { code: 'HYD', name: 'Rajiv Gandhi International Airport', city: 'Hyderabad', state: 'Telangana' },
  { code: 'MAA', name: 'Chennai International Airport', city: 'Chennai', state: 'Tamil Nadu' }
];

export function getAirportByCode(code) {
  return AIRPORTS.find(a => a.code === code) || null;
}
