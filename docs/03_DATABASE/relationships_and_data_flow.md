# Database Relationships, Foreign Keys & Transaction Flow

## 1. Foreign Key & Cascade Integrity Summary

Every foreign key in `backend/app/models/travel.py` and `backend/app/models/booking.py` uses intentional deletion semantics:

| Child Table | FK Column | Parent Table | `ON DELETE` Policy | Engineering Rationale |
|---|---|---|---|---|
| `event_passengers` | `event_id` | `events.id` | **`CASCADE`** | Deleting an event automatically removes junction links without leaving orphaned manifest mappings. |
| `event_passengers` | `passenger_id` | `passengers.id` | **`CASCADE`** | Deleting a passenger cleanly clears their event memberships. |
| `budgets` | `event_id` | `events.id` | **`SET NULL`** | Preserves financial budget history for audit even if an event is removed. |
| `budgets` | `passenger_id` | `passengers.id` | **`SET NULL`** | Preserves individual budget history cleanly. |
| `expenses` | `budget_id` | `budgets.id` | **`SET NULL`** | Expense rows survive budget deletions for financial compliance. |
| `expenses` | `event_id` | `events.id` | **`SET NULL`** | Expense audit records survive event cleanup. |
| `expenses` | `passenger_id` | `passengers.id` | **`SET NULL`** | Expense audit records survive traveller removal. |
| `event_proposals` | `event_id` | `events.id` | **`CASCADE`** | Client quotation snapshots belong strictly to their parent event lifecycle. |
| `flight_bookings` | `event_id` | `events.id` | **`SET NULL`** | Confirmed flight booking financial records are preserved if an event wrapper is cleared. |
| `booking_payments` | `booking_id` | `flight_bookings.id` | **`CASCADE`** | Payment gateway attempt logs cascade cleanly with their parent booking (and deleting Verified Paid Confirmed bookings is blocked with `HTTP 409`). |

---

## 2. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    PASSENGERS ||--o{ EVENT_PASSENGERS : "assigned to"
    EVENTS ||--o{ EVENT_PASSENGERS : "manifest includes"
    EVENTS ||--o{ BUDGETS : "owns EVENT budget"
    PASSENGERS ||--o{ BUDGETS : "owns INDIVIDUAL budget"
    BUDGETS ||--o{ EXPENSES : "deducts from"
    EVENTS ||--o{ EXPENSES : "tagged to"
    PASSENGERS ||--o{ EXPENSES : "spent by"
    EVENTS ||--o{ EVENT_PROPOSALS : "generates versioned quotes"
    EVENTS ||--o{ FLIGHT_BOOKINGS : "links reservation"
    FLIGHT_BOOKINGS ||--o{ BOOKING_PAYMENTS : "logs payment attempts"
```

---

## 3. End-to-End Database Walkthrough (Verified Actual Implementation)

Below is the actual transactional database progression when an Event Manager runs the operational lifecycle:

```text
1. Event Manager predicts fare on /fare-estimator
      └─► AppSetting('catboost_prediction_history') stores signed PRED-xxxxxxxx record

2. Event Manager saves plan in 5-Step Event Planner (POST /api/events)
      ├─► INSERT INTO events (generates EVTxxxx)
      ├─► INSERT new rows INTO passengers (Pxxxx) if inline passengers added
      ├─► INSERT INTO event_passengers linking (event_id, passenger_id)
      ├─► INSERT INTO budgets (budget_type='EVENT', event_id=event.id)
      └─► UPSERT AppSetting('event_plan_meta_<event_id>') storing fare & category breakdown

3. Event Manager generates Client Proposal (POST /api/events/{event_id}/proposals)
      └─► INSERT INTO event_proposals (SKY-PRP-YYYYMMDD-EVTxxxx-V1, status='Proposal Generated', payment='Not Paid')

4. Client confirms & settles OR Book a Flight creates unpaid proposal + confirms later:
   4A (Unpaid Book a Flight): POST /api/bookings/unpaid-with-event
      └─► Atomic transaction inserts ONE row in events + ONE row in flight_bookings (payment_status='Not Paid')
   4B (Payment Confirmed): PUT /api/events/{id} (payment_status='Paid') OR POST /api/bookings/{id}/payments/verify
      ├─► Updates flight_bookings (payment_status='Paid'/'Verified Paid', booking_status='Confirmed', qr_payload_hash)
      ├─► Updates event_proposals -> proposal_status='Confirmed / Paid'
      └─► Promotes Event.status from 'Planned' -> 'Confirmed'

5. Event Manager records actual invoices (POST /api/expenses)
      └─► INSERT INTO expenses (budget_id, event_id, passenger_id, amount, category)

6. Analytics, Notifications & Dashboard Read Real Aggregates:
      ├─► list_budgets() sums expenses.amount per budget_id -> computes utilization_pct & threshold alerts
      ├─► sync_rule_notifications() upserts deduplicated alerts INTO notifications
      └─► GET /api/dashboard/summary & GET /api/analytics/summary read live joined SQL rows
```
