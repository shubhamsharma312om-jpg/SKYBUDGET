# Features: Budgets, Expenses, Notifications & Settings

Covers `/financial-management`, `/analytics/expenditure`, `/notifications`, `/settings`, and `/analysis`.

---

## Feature 1: Operational Budgets & Expense Tracking (TiDB Persistence)

*(See also `dashboard_analytics_and_reports.md` for combined Analytics UI and `08_BUSINESS_LOGIC_AND_CALCULATIONS/operational_budget_and_expense_calculations.md` for exact formulas.)*

- **Budgets (`BudgetPage.jsx` integrated into `FinancialManagementPage.jsx`):** Tracks `EVENT` and `INDIVIDUAL` allocations in INR (`BDG0001`), dynamically joins summed `expenses` on every read (`list_budgets`), flags `75%` Warning, `90%` Critical, and `>100%` Overspent caps, and preserves historical rows (`ON DELETE SET NULL`) if parent events/passengers are removed.
- **Expenses (`ExpenditureAnalysisPage.jsx`):** Full CRUD for actual expenses (`EXP0001`), filtering by date range, category, budget, event, or passenger, displaying live `ExpenseBudgetImpactBanner` feedback before committing writes to TiDB (`POST /api/expenses`).

---

## Feature 2: Automated Notifications Centre (`/notifications`)

### A–C. Overview, Need & User
Real-time alert inbox (`NotificationsPage.jsx`) alerting Event Managers and Finance Controllers automatically when travel deadlines or budget spending thresholds cross critical bounds.

### D–F. Workflow, Inputs & Validation
1. Open **Notifications** (`/notifications`) or click the notification bell in `TopNav.jsx`.
2. Filter by category (`all`, `event_reminder`, `budget_alert`, etc.), read status (`all`, `unread`, `read`), or sort order.
3. Click **Sync Notifications** (`POST /api/notifications/sync`), mark individual alerts read (`PATCH /api/notifications/{id}/read`), click **Mark All Read** (`POST /api/notifications/mark-all-read`), or delete dismissed alerts (`DELETE /api/notifications/{id}` -> soft-delete `is_deleted=1` so rules never re-spam deleted notifications).

### G–N. Backend Rule Engine (`settings_notifications_service.py`)
- Evaluates TiDB `events`, `budgets`, `expenses`, and user preferences (`AppSetting` notification toggles: `eventReminders`, `departureReminders`, `budgetAlerts`, `expenseAlerts`) with a `20.0s` cooldown cache (invalidated immediately upon any Event, Budget, or Expense mutation).
- **Triggers:**
  - `eventReminders`: Events departing in `4–14` days (`info` / `warning`).
  - `departureReminders`: Imminent departures in `0–3` days (`warning` / `critical`).
  - `budgetAlerts`: Budgets reaching `75%` Warning, `90%` Critical, or `>100%` Overspent (`warning` / `error`).
- **Deduplication:** Inserts using deterministic `dedupe_key` + `ON DUPLICATE KEY UPDATE` (`mysql_insert`), ensuring repeat syncs update existing message details cleanly without resetting `is_read` or `is_deleted`.

---

## Feature 3: System Settings & Diagnostics (`/settings` & `/analysis`)

### A–C. Overview, Need & User
Central configuration & health console (`SettingsPage.jsx`; plus `/analysis` alias) allowing administrators to set platform defaults and verify live connectivity across Express, FastAPI, TiDB Cloud, and CatBoost 7000.

### D–N. Preferences, Validation & Live Telemetry
1. **General Settings:** Application Name (`min 2 chars`), Currency (locked `'INR'`), Date Format (`DD/MM/YYYY`, `YYYY-MM-DD`, `MM/DD/YYYY`), Time Zone (`Asia/Kolkata`, `UTC`), Default Dashboard Date Range, Default Calendar View.
2. **Travel Preferences (CatBoost Defaults):** Default Airline, Travel Class, Departure Time Slot, Arrival Time Slot, Duration (`0 < dur <= 48`), Stops. Immediately inherited by `getAuthoritativeDefaultFlightPreferences()` in Fare Estimator, Event Planner, and Booking Flow!
3. **Notification Toggles:** `eventReminders`, `departureReminders`, `budgetAlerts`, `expenseAlerts`.
4. **Actions:** Save (`PUT /api/settings`), Reset Defaults (`POST /api/settings/reset`), plus live diagnostics panel executing `GET /api/health`, `GET /api/database/health`, `GET /api/fare/health`, `GET /api/fare/model-info`, and safe row counts (`get_safe_data_management_overview`).
