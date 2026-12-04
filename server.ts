/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';

const CATBOOST_API_BASE_URL = process.env.CATBOOST_ML_API_BASE_URL || 'https://air-fare-predictor-catboost-7000.onrender.com';

const VALID_AIRLINES = ['SpiceJet', 'AirAsia', 'Vistara', 'GO_FIRST', 'Indigo', 'Air_India'];
const VALID_CITIES = ['Delhi', 'Mumbai', 'Bangalore', 'Kolkata', 'Hyderabad', 'Chennai'];
const VALID_TIMES = ['Early_Morning', 'Morning', 'Afternoon', 'Evening', 'Night', 'Late_Night'];
const VALID_STOPS = ['zero', 'one', 'two_or_more'];
const VALID_CLASSES = ['Economy', 'Business'];

function validateCatBoostPayload(body: any) {
  if (!body) return 'Request body is missing';
  if (body.source_city === body.destination_city) {
    return 'Source city and destination city cannot be identical.';
  }
  if (!VALID_CITIES.includes(body.source_city) || !VALID_CITIES.includes(body.destination_city)) {
    return 'Invalid source or destination city.';
  }
  if (!VALID_AIRLINES.includes(body.airline)) {
    return 'Invalid airline selected.';
  }
  if (!body.flight || typeof body.flight !== 'string' || body.flight.trim() === '') {
    return 'Flight number is required.';
  }
  if (body.duration === undefined || isNaN(Number(body.duration)) || Number(body.duration) <= 0 || Number(body.duration) > 48) {
    return 'Flight duration must be between 0 and 48 hours.';
  }
  if (body.days_left === undefined || isNaN(Number(body.days_left)) || Number(body.days_left) < 1 || Number(body.days_left) > 49) {
    return 'Days left before departure must be between 1 and 49.';
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Backend API Routes for SKYBUDGET CatBoost integration
  app.get('/api/fare/health', async (req, res) => {
    try {
      const response = await fetch(`${CATBOOST_API_BASE_URL}/health`);
      if (response.ok) {
        const data = await response.json();
        return res.json({ status: 'connected', upstream: data });
      } else {
        return res.status(502).json({ status: 'degraded', statusCode: response.status });
      }
    } catch (error: any) {
      return res.status(503).json({ status: 'unavailable', error: error.message });
    }
  });

  app.get('/api/fare/model-info', async (req, res) => {
    try {
      const response = await fetch(`${CATBOOST_API_BASE_URL}/model-info`);
      if (response.ok) {
        const data = await response.json();
        return res.json(data);
      } else {
        const text = await response.text();
        return res.status(response.status).json({ error: text || 'Failed to fetch model info' });
      }
    } catch (error: any) {
      return res.status(503).json({ error: `CatBoost upstream unavailable: ${error.message}` });
    }
  });

  app.post('/api/fare/predict', async (req, res) => {
    const validationError = validateCatBoostPayload(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    try {
      const response = await fetch(`${CATBOOST_API_BASE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req.body)
      });
      if (response.ok) {
        const data = await response.json();
        return res.json(data);
      } else {
        const text = await response.text();
        return res.status(response.status).json({ error: text || 'Prediction failed' });
      }
    } catch (error: any) {
      return res.status(503).json({ error: `CatBoost prediction failed: ${error.message}` });
    }
  });

  // Create Vite server in middleware mode
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  // Use vite's connect instance as middleware
  app.use(vite.middlewares);

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SKYBUDGET server running on http://localhost:${port}`);
  });
}

startServer();
