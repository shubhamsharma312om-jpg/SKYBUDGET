/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * API Contracts defining expected request/response payloads between Frontend and FastAPI Backend.
 */
export const API_CONTRACTS = {
  PREDICTION: {
    endpoint: '/api/v1/predict-fare',
    method: 'POST',
    payload: {
      origin: 'string (e.g. DEL)',
      destination: 'string (e.g. BOM)',
      date: 'string (YYYY-MM-DD)',
      airline: 'string (optional)',
      class: 'string (economy/business)'
    },
    response: {
      estimatedPrice: 'number (INR)',
      confidenceScore: 'number (0-1)',
      priceRangeLow: 'number',
      priceRangeHigh: 'number',
      modelUsed: 'string (CatBoost / H2O)'
    }
  },
  EVENTS: {
    endpoint: '/api/v1/events',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  },
  TRAVELLERS: {
    endpoint: '/api/v1/travellers',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
};
