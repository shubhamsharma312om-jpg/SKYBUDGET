# Core Operational Tables Reference (7 Tables)

Source model file: `backend/app/models/travel.py`

---

## 1. `passengers`
**Purpose:** Master traveller directory tracking delegates, preferences, and participation history.  
**Primary Key:** `id` (`BigInteger`, `AUTO_INCREMENT`) · **Unique:** `passenger_code` (`P0001`, ...).  
**Indexes:** `passenger_code`, `seed_tag`.

| Column | SQL Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BigInteger` | `NO` | `AUTO_INCREMENT` | Surrogate PK |
| `passenger_code` | `String(20)` | `NO` | Generated `P{id:04d}` | Unique human-readable code |
| `full_name` | `String(150)` | `NO` | — | Trimmed traveller name |
| `email` | `String(255)` | `YES` | `NULL` | Duplicate-checked case-insensitively on create/update |
| `phone` | `String(30)` | `YES` | `NULL` | Validated `7–15` digits (`_PHONE_CHARS_RE`); duplicate-checked |
| `gender` | `String(30)` | `YES` | `NULL` | Optional gender metadata |
| `date_of_birth` | `Date` | `YES` | `NULL` | Bounded `1900-01-01` to today |
| `preferred_airline` | `String(80)` | `YES` | `NULL` | Carrier preference (`Indigo`, `Air_India`, etc.) |
| `preferred_class` | `String(40)` | `YES` | `NULL` | `Economy` / `Business` |
| `seed_tag` | `String(64)` | `YES` | `NULL` | Optional test/seed cohort identifier |
| `created_at` / `updated_at` | `DateTime` | `NO` | `now()` | Automatic timestamps |

**Relationships:** `event_links -> EventPassenger` (`CASCADE`), `budgets -> Budget`, `expenses -> Expense`.  
**API Accessors:** `/api/passengers/*`, `/api/events/{id}/passengers`, `/api/dashboard/summary`, `/api/analytics/summary`, `/api/reports/summary`.

---

## 2. `events`
**Purpose:** Tracks corporate or individual travel events (`INDIVIDUAL` or `GROUP`) with domestic routes and dates.  
**Primary Key:** `id` · **Unique:** `event_code` (`EVT0001`, ...).

| Column | SQL Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BigInteger` | `NO` | `AUTO_INCREMENT` | Surrogate PK |
| `event_code` | `String(24)` | `NO` | Generated `EVT{id:04d}` | Unique event identifier |
| `event_name` | `String(200)` | `NO` | Auto-generated for `INDIVIDUAL` if omitted | Event title |
| `event_type` | `String(60)` | `NO` | `Individual` / `Corporate` | Cohort category |
| `travel_type` | `String(20)` | `NO` | `'INDIVIDUAL'` | `INDIVIDUAL` or `GROUP` |
| `organizer_name` | `String(150)` | `YES` | `NULL` | Manager/organizer name |
| `source_city` | `String(100)` | `NO` | — | Origin domestic hub |
| `destination_city` | `String(100)` | `NO` | — | Destination domestic hub |
| `departure_date` | `Date` | `NO` | — | Departure date |
| `return_date` | `Date` | `YES` | `NULL` | Optional (`>= departure_date`) |
| `passenger_count` | `Integer` | `NO` | `1` | Planned count (`1–500`; `1` enforced for `INDIVIDUAL`) |
| `description` | `Text` | `YES` | `NULL` | Trip notes |
| `status` | `String(40)` | `NO` | `'Planned'` | Canonical: `Planned`, `Confirmed`, `Ongoing`, `Completed`, `Cancelled` |
| `seed_tag` | `String(64)` | `YES` | `NULL` | Indexed optional cohort tag |
| `created_at` / `updated_at` | `DateTime` | `NO` | `now()` | Automatic timestamps |

**API Accessors:** `/api/events/*`, `/api/bookings/unpaid-with-event`, `/api/dashboard/summary`, `/api/reports/summary`.

---

## 3. `event_passengers`
**Purpose:** Resolves the many-to-many manifest linking `events` and `passengers`.  
**Constraints:** Unique composite key `(event_id, passenger_id)` (`uq_event_passengers_event_passenger`); `ON DELETE CASCADE` on both FKs.  
**Columns:** `id` (PK), `event_id` (FK -> `events.id`), `passenger_id` (FK -> `passengers.id`), `created_at`.

---

## 4. `budgets`
**Purpose:** Stores allocated INR budget caps owned by either an Event (`budget_type='EVENT'`) or an individual Passenger (`budget_type='INDIVIDUAL'`).

| Column | SQL Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BigInteger` | `NO` | `AUTO_INCREMENT` | Formatted as `BDG{id:04d}` in API |
| `budget_name` | `String(200)` | `NO` | — | Descriptive cap title |
| `budget_type` | `String(20)` | `NO` | — | `EVENT` or `INDIVIDUAL` |
| `event_id` | `BigInteger` | `YES` | `NULL` | FK -> `events.id` (`SET NULL`) |
| `passenger_id` | `BigInteger` | `YES` | `NULL` | FK -> `passengers.id` (`SET NULL`) |
| `allocated_amount` | `Numeric(12,2)` | `NO` | — | `> 0` up to `999999999.99` |
| `currency` | `String(10)` | `NO` | `'INR'` | Strictly validated `'INR'` |
| `seed_tag`, `created_at`, `updated_at` | `String(64)` / `DateTime` | `YES`/`NO` | — | Audit columns |

**API Accessors:** `/api/budgets/*`, `/api/analytics/summary`, `/api/reports/summary`, `/api/notifications/sync`.

---

## 5. `expenses`
**Purpose:** Ledger of real travel expenditure rows in INR attributed to a Budget, Event, and/or Passenger.

| Column | SQL Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BigInteger` | `NO` | `AUTO_INCREMENT` | Formatted as `EXP{id:04d}` in API |
| `budget_id` | `BigInteger` | `YES` | `NULL` | FK -> `budgets.id` (`SET NULL`) |
| `event_id` | `BigInteger` | `YES` | `NULL` | FK -> `events.id` (`SET NULL`) |
| `passenger_id` | `BigInteger` | `YES` | `NULL` | FK -> `passengers.id` (`SET NULL`) |
| `category` | `String(80)` | `NO` | — | e.g., `Flight Tickets`, `Accommodation`, `Food`, `Local Transport`, etc. |
| `description` | `String(500)` | `NO` | — | Receipt/line-item summary |
| `amount` | `Numeric(12,2)` | `NO` | — | Strictly `> 0` |
| `expense_date` | `Date` | `NO` | — | Bounded `1900-01-01` to `2100-12-31` |
| `seed_tag`, `created_at` | `String(64)` / `DateTime` | `YES`/`NO` | — | Audit columns |

---

## 6. `notifications`
**Purpose:** Persistent inbox for operational reminders and automated budget alerts with duplicate suppression.  
**Columns:** `id` (PK), `notification_code` (`Unique`), `category` (`event_reminder`, `budget_alert`, etc.), `severity` (`info`/`warning`/`error`/`critical`), `title`, `message`, `entity_type`, `entity_id`, `dedupe_key` (`Unique`), `is_read` (`False`), `is_deleted` (`False`, soft-delete), `read_at`, `created_at`.  
**Composite Indexes:** `(is_deleted, is_read, created_at)` and `(category, is_deleted)`.

---

## 7. `app_settings`
**Purpose:** Flexible JSON key-value store persisting system preferences, CatBoost history, and Event Planner metadata snapshots.  
**Primary Key:** `setting_key` (`String(64)`), `settings_json` (`Text`), `updated_at`.  
**Known Keys Used by Backend:**
- `"app_settings_default"` — General, Travel Preferences (`defaultAirline`, `defaultTravelClass`, etc.), and Notification rules.
- `"catboost_prediction_history"` — Up to 150 persisted `PRED-xxxxxxxx` CatBoost predictions.
- `"event_plan_meta_<event_id>"` — Rich Event Planner metadata (`fare_summary`, `budget_overview`, `flight_schedule`, `prediction_context`, `payment_info`).
- `"event_quotations_<event_id>"` — Legacy initial quotation records when `generate_initial_quotation=true`.
