# CatBoost Model Features & Input Preprocessing

Verified strictly from `backend/app/schemas/fare.py` (`CatBoostFlightInput`) and `src/modules/shubham/fare-estimator/fareEstimatorDefaults.js` (`buildCatBoostPredictionPayload`).

---

## Exact 10-Feature Input Contract

Every prediction payload sent to `/api/fare/predict` and forwarded to CatBoost MUST contain **only** these exact 10 JSON keys (`extra="forbid"` rejects extra fields):

| # | JSON Key | Type | Category / Bounds | Exact Allowed Values / Preprocessing Rule |
|---|---|---|---|---|
| 1 | `airline` | Categorical `string` | 6 airlines | `"Air_India"`, `"Vistara"`, `"Indigo"`, `"SpiceJet"`, `"AirAsia"`, `"GO_FIRST"` |
| 2 | `flight` | Categorical `string` | `1–32` chars | Non-blank trimmed carrier flight code (default `"AI-505"`, or `"6E-505"` / `"6E-506"` in journey defaults) |
| 3 | `source_city` | Categorical `string` | 6 hubs | `"Delhi"`, `"Mumbai"`, `"Bangalore"`, `"Kolkata"`, `"Hyderabad"`, `"Chennai"` |
| 4 | `departure_time` | Categorical `string` | 6 time slots | `"Early_Morning"`, `"Morning"`, `"Afternoon"`, `"Evening"`, `"Night"`, `"Late_Night"` |
| 5 | `stops` | Categorical `string` | 3 stop tiers | `"zero"`, `"one"`, `"two_or_more"` |
| 6 | `arrival_time` | Categorical `string` | 6 time slots | `"Early_Morning"`, `"Morning"`, `"Afternoon"`, `"Evening"`, `"Night"`, `"Late_Night"` |
| 7 | `destination_city` | Categorical `string` | 6 hubs | Same 6 cities; enforced `source_city != destination_city` |
| 8 | `class` | Categorical `string` | 2 cabins | `"Economy"`, `"Business"` *(mapped from `class_type` using Pydantic `alias="class"`)* |
| 9 | `duration` | Numeric `float` | `> 0.0` to `48.0` | Flight hours (e.g., `2.25`, `3.75`), rounded/validated finite float |
| 10 | `days_left` | Numeric `int` | `1` to `49` | Calendar days between `bookingDate` and `departureDate` (`calculateDaysLeft()`) |

---

## Client-Side Preprocessing (`fareEstimatorDefaults.js`)

Before sending the request, the frontend automatically performs deterministic preprocessing:

1. **Authoritative Defaults Resolution (`getAuthoritativeDefaultFlightPreferences`):**  
   Reads saved travel preferences from TiDB Settings (`settingsService.js` cached copy) and validates them against whitelisted sets (`VALID_AIRLINES_SET`, `VALID_TIMES_SET`, `VALID_STOPS_SET`, `VALID_CLASSES_SET`), falling back to `Air_India`, `Morning`, `Afternoon`, `one`, `Economy`, `duration="3.75"`, `flight="AI-505"`.
2. **Exact Lead-Time Calculation (`calculateDaysLeft`):**  
   Computes exact UTC day difference: `Math.round((depUtcMs - bookUtcMs) / 86400000)`.
   - Validation rejects `days_left < 1` (same-day or past date) and `days_left > 49` (beyond CatBoost's trained 49-day horizon) **before** wasting network calls.
3. **Hidden `flight` Code Handling:**  
   In simplified workflows (such as Dashboard quick estimates or Multi-City Journey Builder defaults), `DEFAULT_HIDDEN_FLIGHT = 'AI-505'` is supplied so non-technical users don't have to memorize carrier tail numbers unless expanding advanced flight overrides.
4. **Alias Serialization on Backend:**  
   FastAPI calls `payload.model_dump(by_alias=True)` so Python's reserved keyword-safe field `class_type` is transmitted over HTTP as exact JSON key `"class"`.

---

## Example Exact Valid Request JSON

```json
{
  "airline": "Vistara",
  "flight": "UK-955",
  "source_city": "Delhi",
  "departure_time": "Morning",
  "stops": "zero",
  "arrival_time": "Afternoon",
  "destination_city": "Mumbai",
  "class": "Economy",
  "duration": 2.25,
  "days_left": 15
}
```
