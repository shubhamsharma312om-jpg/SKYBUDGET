# Operational Budget & Expense Calculations (Events, Budgets, Analytics)

Sources: `backend/app/services/settings_notifications_service.py` (`compute_budget_financials`), `backend/app/api/analytics.py`, and `src/modules/vishwa/budget-management/budgetUtils.js` (`calculateBudgetMetrics`).

---

## 1. Per-Budget Utilization & Threshold Classification

For each `Budget` record in TiDB (`allocated_amount = A > 0`):
- **Actual Expenses (`S`):**
  ```text
  S = round2(SUM(e.amount for every row e in expenses where e.budget_id == budget.id))
  ```
- **Remaining Balance (`R`):**
  ```text
  R = round2(A - S)   -- negative when overspent
  ```
- **Utilization Percentage (`U%`):**
  ```text
  If A > 0:    U% = round((S / A) * 1000) / 10   (one decimal place, e.g. 81.2%)
  If A == 0:   U% = 0.0 (if S == 0) or null (if S > 0, preventing division by zero)
  ```
- **Overspent Flag & Status Tier:**
  ```text
  is_overspent = (S > A)
  status_tier:
    - S > A              -> "Overspent"      (alertLevel: 'overspent')
    - 90.0 <= U% <= 100  -> "Critical (90%+)" (alertLevel: 'critical_90')
    - 75.0 <= U% < 90.0  -> "Warning (75%+)"  (alertLevel: 'warning_75')
    - U% < 75.0          -> "On Track"       (alertLevel: 'none')
  ```

---

## 2. Portfolio Analytics & Reports Aggregations (`/api/analytics/summary` & `/api/reports/summary`)

1. **Overall Portfolio Utilization:**
   ```text
   total_allocated       = round2(SUM(all budgets.allocated_amount))
   total_actual_expenses = round2(SUM(all expenses.amount))
   total_remaining       = round2(total_allocated - total_actual_expenses)
   overall_utilization   = round((total_actual_expenses / total_allocated) * 1000) / 10
   ```
2. **Category Share Percentage:**
   ```text
   category_share_pct = round((category_total / total_actual_expenses) * 1000) / 10   (if total_actual_expenses > 0 else 0.0)
   ```
3. **Monthly Trend Grouping:** Groups `expenses` cleanly by `YYYY-MM` prefix (`expense_date[:7]`), summing INR totals and record counts chronologically.

---

## 3. Worked Budget Example

Suppose Event Budget `BDG0004` (`Mumbai Sales Kickoff`) has `A = ₹1,20,000.00`, and linked expenses total `S = ₹1,09,800.00`:
- `R = 1,20,000.00 - 1,09,800.00 = ₹10,200.00`
- `U% = round((109800 / 120000) * 1000) / 10 = round(915.0) / 10 = 91.5%`
- Tier = **`Critical (90%+)`** -> Next `sync_rule_notifications()` automatically raises a deduplicated `budget_alert` notification in TiDB.
