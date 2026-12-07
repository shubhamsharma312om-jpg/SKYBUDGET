# Complete Database Schema (All 10 TiDB Tables)

> **Verification Source:** Derived directly from SQLAlchemy ORM models (`backend/app/models/travel.py`, `backend/app/models/booking.py`) and Alembic migrations (`0001_initial_skybudget_schema.py`, `0002_notifications_settings_seed_tag.py`, `0003_flight_bookings_and_payments.py`).

## Complete SQL Schema Representation (MySQL / TiDB Dialect)

### 1. `passengers`
```sql
CREATE TABLE passengers (
  id BIGINT NOT NULL AUTO_INCREMENT,
  passenger_code VARCHAR(20) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(30) NULL,
  gender VARCHAR(30) NULL,
  date_of_birth DATE NULL,
  preferred_airline VARCHAR(80) NULL,
  preferred_class VARCHAR(40) NULL,
  seed_tag VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_passengers_passenger_code (passenger_code),
  KEY ix_passengers_seed_tag (seed_tag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 2. `events`
```sql
CREATE TABLE events (
  id BIGINT NOT NULL AUTO_INCREMENT,
  event_code VARCHAR(24) NOT NULL,
  event_name VARCHAR(200) NOT NULL,
  event_type VARCHAR(60) NOT NULL,
  travel_type VARCHAR(20) NOT NULL, -- 'INDIVIDUAL' | 'GROUP'
  organizer_name VARCHAR(150) NULL,
  source_city VARCHAR(100) NOT NULL,
  destination_city VARCHAR(100) NOT NULL,
  departure_date DATE NOT NULL,
  return_date DATE NULL,
  passenger_count INT NOT NULL DEFAULT 1,
  description TEXT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Planned',
  seed_tag VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_event_code (event_code),
  KEY ix_events_seed_tag (seed_tag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3. `event_passengers`
```sql
CREATE TABLE event_passengers (
  id BIGINT NOT NULL AUTO_INCREMENT,
  event_id BIGINT NOT NULL,
  passenger_id BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_passengers_event_passenger (event_id, passenger_id),
  KEY ix_event_passengers_event_id (event_id),
  KEY ix_event_passengers_passenger_id (passenger_id),
  CONSTRAINT fk_ep_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_ep_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 4. `budgets`
```sql
CREATE TABLE budgets (
  id BIGINT NOT NULL AUTO_INCREMENT,
  budget_name VARCHAR(200) NOT NULL,
  budget_type VARCHAR(20) NOT NULL, -- 'INDIVIDUAL' | 'EVENT'
  event_id BIGINT NULL,
  passenger_id BIGINT NULL,
  allocated_amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  seed_tag VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_budgets_event_id (event_id),
  KEY ix_budgets_passenger_id (passenger_id),
  KEY ix_budgets_seed_tag (seed_tag),
  CONSTRAINT fk_budgets_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  CONSTRAINT fk_budgets_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 5. `expenses`
```sql
CREATE TABLE expenses (
  id BIGINT NOT NULL AUTO_INCREMENT,
  budget_id BIGINT NULL,
  event_id BIGINT NULL,
  passenger_id BIGINT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(500) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  seed_tag VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_expenses_budget_id (budget_id),
  KEY ix_expenses_event_id (event_id),
  KEY ix_expenses_passenger_id (passenger_id),
  KEY ix_expenses_seed_tag (seed_tag),
  CONSTRAINT fk_expenses_budget FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE SET NULL,
  CONSTRAINT fk_expenses_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
  CONSTRAINT fk_expenses_passenger FOREIGN KEY (passenger_id) REFERENCES passengers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 6. `notifications`
```sql
CREATE TABLE notifications (
  id BIGINT NOT NULL AUTO_INCREMENT,
  notification_code VARCHAR(24) NOT NULL,
  category VARCHAR(40) NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'info',
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id BIGINT NULL,
  dedupe_key VARCHAR(160) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_notifications_notification_code (notification_code),
  UNIQUE KEY uq_notifications_dedupe_key (dedupe_key),
  KEY ix_notifications_deleted_read_created (is_deleted, is_read, created_at),
  KEY ix_notifications_category_deleted (category, is_deleted)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 7. `app_settings`
```sql
CREATE TABLE app_settings (
  setting_key VARCHAR(64) NOT NULL,
  settings_json TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 8. `event_proposals`
```sql
CREATE TABLE event_proposals (
  id BIGINT NOT NULL AUTO_INCREMENT,
  proposal_ref VARCHAR(48) NOT NULL,
  event_id BIGINT NOT NULL,
  booking_id BIGINT NULL,
  version INT NOT NULL DEFAULT 1,
  template_key VARCHAR(32) NOT NULL DEFAULT 'EXECUTIVE',
  customer_name VARCHAR(150) NOT NULL,
  customer_email VARCHAR(255) NULL,
  customer_phone VARCHAR(30) NULL,
  personal_message TEXT NULL,
  valid_until DATE NULL,
  terms_and_conditions TEXT NULL,
  proposal_status VARCHAR(48) NOT NULL DEFAULT 'Proposal Generated',
  quoted_total_inr DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  snapshot_json TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_proposals_proposal_ref (proposal_ref),
  KEY ix_event_proposals_event_id (event_id),
  KEY ix_event_proposals_status (proposal_status),
  KEY ix_event_proposals_booking_id (booking_id),
  CONSTRAINT fk_proposals_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 9. `flight_bookings`
```sql
CREATE TABLE flight_bookings (
  id BIGINT NOT NULL AUTO_INCREMENT,
  booking_ref VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(96) NULL,
  booking_status VARCHAR(32) NOT NULL DEFAULT 'Pending Payment',
  payment_status VARCHAR(32) NOT NULL DEFAULT 'Unpaid',
  travel_type VARCHAR(20) NOT NULL DEFAULT 'INDIVIDUAL',
  organizer_name VARCHAR(150) NULL,
  organizer_email VARCHAR(255) NULL,
  organizer_phone VARCHAR(30) NULL,
  event_id BIGINT NULL,
  source_city VARCHAR(100) NOT NULL,
  destination_city VARCHAR(100) NOT NULL,
  departure_date DATE NOT NULL,
  return_date DATE NULL,
  airline VARCHAR(80) NULL,
  flight_number VARCHAR(40) NULL,
  travel_class VARCHAR(40) NULL,
  departure_time VARCHAR(40) NULL,
  arrival_time VARCHAR(40) NULL,
  stops VARCHAR(40) NULL,
  duration_hours DECIMAL(6,2) NULL,
  ticket_count INT NOT NULL DEFAULT 1,
  seat_preferences_json TEXT NULL,
  passenger_details_json TEXT NULL,
  predicted_fare_per_ticket DECIMAL(12,2) NULL,
  unit_fare_inr DECIMAL(12,2) NOT NULL,
  fare_source_type VARCHAR(32) NOT NULL DEFAULT 'CATBOOST_PREDICTED',
  base_fare_total_inr DECIMAL(14,2) NOT NULL,
  discount_type VARCHAR(20) NOT NULL DEFAULT 'NONE',
  discount_scope VARCHAR(20) NOT NULL DEFAULT 'PER_PASSENGER',
  discount_input_value DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount_amount_inr DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  additional_charges_inr DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  additional_charges_note VARCHAR(255) NULL,
  final_amount_inr DECIMAL(14,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  payment_provider VARCHAR(40) NULL,
  payment_order_ref VARCHAR(100) NULL,
  payment_txn_ref VARCHAR(100) NULL,
  payment_verified_at DATETIME NULL,
  qr_payload_hash VARCHAR(128) NOT NULL,
  prediction_snapshot_json TEXT NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_flight_bookings_booking_ref (booking_ref),
  UNIQUE KEY uq_flight_bookings_idempotency_key (idempotency_key),
  KEY ix_flight_bookings_status (booking_status),
  KEY ix_flight_bookings_payment_status (payment_status),
  KEY ix_flight_bookings_departure_date (departure_date),
  KEY ix_flight_bookings_created_at (created_at),
  CONSTRAINT fk_bookings_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 10. `booking_payments`
```sql
CREATE TABLE booking_payments (
  id BIGINT NOT NULL AUTO_INCREMENT,
  booking_id BIGINT NOT NULL,
  idempotency_key VARCHAR(96) NULL,
  provider VARCHAR(40) NOT NULL,
  status VARCHAR(32) NOT NULL,
  amount_inr DECIMAL(14,2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  provider_order_id VARCHAR(100) NULL,
  provider_payment_id VARCHAR(100) NULL,
  failure_reason VARCHAR(500) NULL,
  verification_metadata_json TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_booking_payments_idempotency_key (idempotency_key),
  KEY ix_booking_payments_booking_id (booking_id),
  KEY ix_booking_payments_status (status),
  CONSTRAINT fk_bp_booking FOREIGN KEY (booking_id) REFERENCES flight_bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```
