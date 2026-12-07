# Model Output, Interpretation & Limitations

## 1. Model Output Format & UI Presentation

When `/api/fare/predict` succeeds, the FastAPI proxy returns the upstream JSON augmented with `prediction_id` and `predicted_at` (when `record_history=True`):

```json
{
  "success": true,
  "model": "CatBoost Regressor",
  "model_version": "2.0",
  "predicted_price": 6428.5,
  "currency": "INR",
  "route": "Delhi -> Mumbai",
  "flight": "UK-955",
  "class": "Economy",
  "message": "Prediction completed successfully",
  "prediction_id": "PRED-a1b2c3d4",
  "predicted_at": "2026-12-07T08:15:00+00:00"
}
```

### How SKYBUDGET Displays the Output
- **AI Fare Estimator (`FareResultCard.jsx`):** Renders the rounded INR single-passenger estimate, full 10-feature parameter summary, PDF report download (`farePredictionReportPdf.js`), and handoff actions: **"Plan This Trip"** (`/events/planning`) and **"Book a Flight"** (`/booking`).
- **Disclaimers Always Attached:** Every prediction surface explicitly warns (`AI Predicted Fare – Not a Live Ticket Price`, `AI Estimated Airfare — Not a live airline quotation`, or `IsEstimateOnly: true` inside Journey Planner).
- **Group Multiplier:** Multi-traveller planning pages multiply the per-person `predicted_price` cleanly (`Math.round(predicted_price) * travellers`) without altering model inference.

---

## 2. Evaluation Metrics & Training Context (Strict Accuracy Notice)

- **Repository Code Reality:** The SKYBUDGET repository consumes the trained model over HTTP (`/model-info` & `/predict`) from `https://air-fare-predictor-catboost-7000.onrender.com` and does **not** store `.cbm` model weights or training CSV datasets inside `SKYBUDGET/`.
- Live training metrics (`MAE`, `RMSE`, `R2`, `MAPE`) are dynamically queried from the upstream microservice via `GET /api/fare/model-info` and displayed in `SystemAnalysisPage.jsx` and `SettingsPage.jsx` (`API_CONTRACTS.md` / `apiContracts.js` list `evaluation_metrics: 'object (MAE, RMSE, R2, MAPE)'`).
- Consistent with SKYBUDGET engineering integrity rules, static numeric accuracy scores are **not fabricated or hardcoded** in frontend/backend files when upstream `/model-info` cannot be reached.

---

## 3. Key Model & Integration Limitations

1. **49-Day Prediction Ceiling:** Trips departing more than `49` days after `bookingDate` or on the same day (`days_left < 1`) cannot be predicted by the model contract (`MIN_DAYS_LEFT=1`, `MAX_DAYS_LEFT=49`). Both `fareEstimatorDefaults.js` and `journeyValidation.js` block out-of-range dates cleanly with clear inline errors.
2. **Restricted to 6 Metros & 6 Legacy Airlines:** Only `Delhi`, `Mumbai`, `Bangalore`, `Kolkata`, `Hyderabad`, `Chennai` and `Air_India`, `Vistara`, `Indigo`, `SpiceJet`, `AirAsia`, `GO_FIRST` are encoded in `CatBoostFlightInput`. Note that carrier branding changes (e.g., Vistara/Air India or Go First industry changes) reflect the historical dataset labels on which the CatBoost model was trained.
3. **Render Free-Tier Cold Starts:** First requests after idle periods can wait up to 30–45 seconds while Render spins up the ML container. If unreachable, SKYBUDGET returns `503`/`504` and displays `"CatBoost prediction service is currently unavailable. No fake estimate generated."` instead of fabricating fallback ticket prices.
4. **History Cap (`MAX_PREDICTION_HISTORY = 150`):** The TiDB `app_settings` prediction history ring buffer stores the 150 most recent `PRED-xxxxxxxx` entries (plus saved event planner metadata predictions). Older predictions age out naturally once exceeding 150 entries.
