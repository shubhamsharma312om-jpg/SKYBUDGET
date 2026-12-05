/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * API Contracts defining expected request/response payloads between Frontend and Backend
 * for the deployed CatBoost 7000 airfare prediction model.
 */
export const API_CONTRACTS = {
  FARE_HEALTH: {
    endpoint: '/api/fare/health',
    method: 'GET',
    response: {
      backend_status: 'string ("ok")',
      status: 'string ("healthy")',
      connected: 'boolean',
      model_loaded: 'boolean',
      model_name: 'string ("CatBoost Regressor")',
      model_version: 'string ("2.0")',
    },
  },
  FARE_MODEL_INFO: {
    endpoint: '/api/fare/model-info',
    method: 'GET',
    response: {
      model_name: 'string',
      model_version: 'string',
      algorithm: 'string ("CatBoostRegressor")',
      iterations: 'number (7000)',
      depth: 'number (8)',
      learning_rate: 'number (0.02)',
      features: 'string[] (10 features)',
      categorical_features: 'string[] (8 categorical features)',
      currency: 'string ("INR")',
      evaluation_metrics: 'object (MAE, RMSE, R2, MAPE)',
    },
  },
  FARE_PREDICTION: {
    endpoint: '/api/fare/predict',
    method: 'POST',
    payload: {
      airline: 'string (SpiceJet | AirAsia | Vistara | GO_FIRST | Indigo | Air_India)',
      flight: 'string (non-empty flight code e.g. UK-955)',
      source_city: 'string (Delhi | Mumbai | Bangalore | Kolkata | Hyderabad | Chennai)',
      departure_time: 'string (Early_Morning | Morning | Afternoon | Evening | Night | Late_Night)',
      stops: 'string (zero | one | two_or_more)',
      arrival_time: 'string (Early_Morning | Morning | Afternoon | Evening | Night | Late_Night)',
      destination_city: 'string (Delhi | Mumbai | Bangalore | Kolkata | Hyderabad | Chennai)',
      class: 'string (Economy | Business)',
      duration: 'number (> 0 and <= 48)',
      days_left: 'integer (1 to 49)',
    },
    response: {
      success: 'boolean',
      model: 'string ("CatBoost Regressor")',
      model_version: 'string ("2.0")',
      predicted_price: 'number (INR)',
      currency: 'string ("INR")',
      route: 'string',
      flight: 'string',
      class: 'string',
      message: 'string',
    },
  },
  EVENTS: {
    endpoint: '/api/v1/events',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
  TRAVELLERS: {
    endpoint: '/api/v1/travellers',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
};
