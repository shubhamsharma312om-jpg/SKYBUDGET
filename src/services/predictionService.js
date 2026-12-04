/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';

export async function checkCatBoostHealth() {
  try {
    const res = await apiClient('/api/fare/health');
    return res;
  } catch (error) {
    return { status: 'unavailable', error: error.message };
  }
}

export async function fetchModelInfo() {
  try {
    const res = await apiClient('/api/fare/model-info');
    return res;
  } catch (error) {
    throw error;
  }
}

export async function predictAirfare(flightData) {
  // flightData expected fields:
  // airline, flight, source_city, departure_time, stops, arrival_time, destination_city, class, duration, days_left
  try {
    const response = await apiClient('/api/fare/predict', {
      method: 'POST',
      body: JSON.stringify(flightData)
    });
    return response;
  } catch (error) {
    console.error('CatBoost prediction error:', error);
    throw error;
  }
}
