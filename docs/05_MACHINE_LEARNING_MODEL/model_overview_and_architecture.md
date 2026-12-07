# CatBoost Machine Learning Model — Overview & Architecture

## 1. Why Machine Learning & Why CatBoost Regressor?

**Simple Explanation:**  
Domestic Indian airline ticket prices change constantly based on carrier, travel class, flight duration, departure/arrival time bands, layovers, and how many days remain before takeoff. Instead of static lookup tables that break across combinations, SKYBUDGET uses a trained **CatBoost Regressor** machine learning model that learned real pricing patterns from historical Indian flight fare data and returns an instant predicted ticket fare in INR.

**Technical Explanation:**  
As verified from `src/shared/contracts/apiContracts.js`, `src/modules/shubham/fare-estimator/fareEstimatorDefaults.js`, and `backend/app/services/catboost_service.py`:
- **Algorithm:** `CatBoostRegressor` (Gradient Boosted Decision Trees natively optimized for **categorical features** using ordered target statistics and oblivious trees).
- **Configured Hyperparameters Documented in `apiContracts.js`:** `iterations: 7000`, `depth: 8`, `learning_rate: 0.02`, handling `10` input features (`8` categorical features + `2` numeric features) outputting INR predictions.
- **Why CatBoost fits SKYBUDGET's 10-feature aviation dataset:** 8 of the 10 flight inputs (`airline`, `flight`, `source_city`, `departure_time`, `stops`, `arrival_time`, `destination_city`, `class`) are categorical strings. CatBoost processes categorical interactions without exploding feature dimensionality via manual one-hot encoding matrices.

---

## 2. Independent Microservice Deployment Architecture

The CatBoost model is **NOT** bundled inside `backend/app/`. Instead, it runs as an independently deployed microservice:

- **Default Upstream Base URL:** `https://air-fare-predictor-catboost-7000.onrender.com` (overridable server-side via `CATBOOST_API_URL` or `CATBOOST_ML_API_BASE_URL`).
- **Source Model Reference Links (`fareEstimatorDefaults.js`):**
  - Service Root: `https://air-fare-predictor-catboost-7000.onrender.com`
  - Swagger Docs: `https://air-fare-predictor-catboost-7000.onrender.com/docs`
  - GitHub Repository: `https://github.com/shubhamsharma312om-jpg/AIR-FARE-PREDICTOR-CATBOOST-7000`
  - Saved Models Folder: `https://github.com/shubhamsharma312om-jpg/AIR-FARE-PREDICTOR-CATBOOST-7000/tree/main/models`

### Why FastAPI Proxies the ML Service Instead of Direct Browser Calls
1. **Contract Enforcement & Validation:** FastAPI validates payloads strictly against `CatBoostFlightInput` (`422`) before forwarding.
2. **TiDB Audit Trail & Tamper Resistance:** Only predictions proxied through FastAPI are assigned a server-side `PRED-xxxxxxxx` receipt and persisted to `AppSetting('catboost_prediction_history')`, allowing `verify_prediction_integrity()` to stop clients from modifying `predicted_price` before booking.
3. **CORS & Timeout Resilience:** Server-to-server `httpx` avoids browser preflight issues against Render and standardizes `504` cold-start messaging.

---

## 3. Exposed ML Proxy Endpoints (Implemented in `backend/app/api/fare.py`)

| FastAPI Proxy Endpoint | Upstream Render Path | Purpose |
|---|---|---|
| `GET /api/fare/health` | `GET {base_url}/health` | Confirms `upstream.status == "healthy"` AND `upstream.model_loaded == True`; returns `model_name`, `model_version`, `connected`. |
| `GET /api/fare/model-info` | `GET {base_url}/model-info` | Fetches live training/architecture metadata (algorithm, iterations, depth, categorical features, evaluation metrics if exposed upstream). |
| `POST /api/fare/predict` | `POST {base_url}/predict` | Sends serialized 10-feature JSON (`by_alias=True` for `"class"`), optionally records `PRED-xxxxxxxx` in memory + TiDB, returns `predicted_price` in INR. |
| `GET /api/fare/history` | *(Local FastAPI + TiDB)* | Returns up to `150` persisted predictions hydrated from `catboost_prediction_history` and `event_plan_meta_*`. |
