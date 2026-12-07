# System Architecture Diagrams (Verified Mermaid Reference)

All diagrams below accurately represent the implemented SKYBUDGET source code across `server.ts`, `src/`, `backend/app/`, **TiDB Cloud**, **CatBoost 7000**, and external Google / OSRM / Wikimedia APIs.

---

## 1. Overall System Architecture

```mermaid
flowchart TB
    User["User / Event Manager Browser"]

    subgraph FE["Frontend Layer (React 19 + Vite SPA - JS/JSX)"]
        Core["AppRouter & MainLayout\n(src/core/)"]
        OpsUI["Operational Workflows\n(Dashboard, Events, Travellers, Bookings,\nProposals, Financial Mgmt, Reports)"]
        FareUI["Airfare Intelligence\n(AI Fare Estimator, Fare Calendar)"]
        ExpUI["Smart India Explorer &\nMulti-City Journey Planner"]
        Cache["SWR Cache & Services\n(apiClient.js, dataCacheService.js)"]
    end

    subgraph Proxy["Runtime & Reverse Proxy (Node Express - server.ts)"]
        Express["Express Server :3000\n(/api/* Proxy & Static dist/)"]
    end

    subgraph BE["FastAPI Backend (Python 3 - :8001)"]
        Routers["11 API Routers\n(/api/fare, /api/events, /api/passengers,\n/api/budgets, /api/expenses, /api/bookings,\n/api/events/.../proposals, /api/analytics,\n/api/reports, /api/notifications, /api/settings)"]
        Services["Service & Security Layer\n(catboost_service, travel_service,\nproposal_service, booking_service,\nsettings_notifications_service)"]
        ORM["SQLAlchemy 2.0 + PyMySQL\n(SSL CERT_REQUIRED Pool)"]
    end

    subgraph Cloud["Cloud Databases & ML Services"]
        TiDB[("TiDB Cloud Starter\nMySQL-Compatible DB\n(10 Tables)")]
        CatBoost["Deployed CatBoost 7000 ML API\n(Render Microservice)"]
        Razorpay["Razorpay Orders & Verify API\n(Optional if Keys Configured)"]
    end

    subgraph Geo["Client Geospatial & Media APIs"]
        GMaps["Google Maps JS & Routes API v2"]
        Places["Google Places API (New)\n+ 15m Quota Circuit Breaker"]
        OSRM["OSRM Public Routing Table/Route"]
        Wiki["Wikimedia Commons MediaWiki API"]
    end

    User --> Core
    Core --> OpsUI & FareUI & ExpUI
    OpsUI & FareUI --> Cache
    ExpUI -->|"Leg Airfare Only"| Cache
    ExpUI --> GMaps & Places & OSRM & Wiki
    Cache -->|"HTTPS/HTTP Same-Origin /api/*"| Express
    Express -->|"127.0.0.1:8001 or FASTAPI_BACKEND_URL"| Routers
    Routers --> Services
    Services --> ORM -->|"TLS Port 4000"| TiDB
    Services -->|"HTTPX 45s"| CatBoost
    Services -.->|"HMAC-SHA256"| Razorpay
```

**Explanation:** Browser operations are served by Express on port `3000`. All `/api/*` traffic reaches FastAPI, which protects credentials for TiDB Cloud, CatBoost 7000, and Razorpay server-side. Smart India Explorer and Multi-City Journey Planner consume CatBoost fares cleanly through `/api/fare/predict` while talking directly to Google Maps/Places/Routes, OSRM, and Wikimedia Commons for maps, attractions, road polylines, and attributed photos.

---

## 2. Frontend–Backend Communication & Proxy Flow

```mermaid
sequenceDiagram
    autonumber
    participant UI as React Component
    participant Svc as Frontend Service + dataCacheService
    participant API as apiClient.js (48s timeout)
    participant Ex as Express Proxy (server.ts, 52s)
    participant FA as FastAPI + Pydantic (backend/app)
    participant DB as TiDB / CatBoost Service

    UI->>Svc: Request action / data
    alt Cached & Fresh in SWR Store
        Svc-->>UI: Instant cached response (0 network ms)
    else Stale or Cache Miss
        Svc->>API: apiClient('/api/...', options)
        API->>Ex: fetch('/api/...', JSON headers)
        Ex->>FA: Forward HTTP method + raw body + query
        FA->>FA: Pydantic v2 validation (HTTP 422 on error)
        FA->>DB: Execute SQL transaction or ML HTTPX call
        DB-->>FA: Rows or Predicted INR price
        FA-->>Ex: JSON response (200/201 or 4xx/5xx error envelope)
        Ex-->>API: Relayed HTTP status + JSON body
        API-->>Svc: Parsed JSON or structured Error(.status, .message)
        Svc->>Svc: Invalidate related cache keys on mutation
        Svc-->>UI: Updated React state + re-render
    end
```

**Explanation:** Express transparently handles both Vite HMR in development and static `dist/` serving in production while guaranteeing `apiClient.js` never waits blindly for dead upstream sockets thanks to aligned timeout bounds (`45s` FastAPI -> `48s` browser -> `52s` Express).

---

## 3. Database Entity-Relationship Diagram (All 10 TiDB Tables)

```mermaid
erDiagram
    PASSENGERS ||--o{ EVENT_PASSENGERS : "assigned_via"
    EVENTS ||--o{ EVENT_PASSENGERS : "has_manifest"
    EVENTS ||--o{ BUDGETS : "allocated_to (SET NULL)"
    PASSENGERS ||--o{ BUDGETS : "allocated_to (SET NULL)"
    BUDGETS ||--o{ EXPENSES : "funded_by (SET NULL)"
    EVENTS ||--o{ EXPENSES : "incurred_for (SET NULL)"
    PASSENGERS ||--o{ EXPENSES : "incurred_by (SET NULL)"
    EVENTS ||--o{ EVENT_PROPOSALS : "quoted_via (CASCADE)"
    EVENTS ||--o{ FLIGHT_BOOKINGS : "booked_for (SET NULL)"
    FLIGHT_BOOKINGS ||--o{ BOOKING_PAYMENTS : "audited_by (CASCADE)"

    PASSENGERS {
        bigint id PK
        varchar passenger_code UK
        varchar full_name
        varchar email
        varchar phone
        varchar preferred_airline
        varchar preferred_class
    }
    EVENTS {
        bigint id PK
        varchar event_code UK
        varchar event_name
        varchar event_type
        varchar travel_type
        varchar source_city
        varchar destination_city
        date departure_date
        int passenger_count
        varchar status
    }
    EVENT_PASSENGERS {
        bigint id PK
        bigint event_id FK
        bigint passenger_id FK
    }
    BUDGETS {
        bigint id PK
        varchar budget_name
        varchar budget_type
        bigint event_id FK
        bigint passenger_id FK
        decimal allocated_amount
        varchar currency
    }
    EXPENSES {
        bigint id PK
        bigint budget_id FK
        bigint event_id FK
        bigint passenger_id FK
        varchar category
        decimal amount
        date expense_date
    }
    EVENT_PROPOSALS {
        bigint id PK
        varchar proposal_ref UK
        bigint event_id FK
        bigint booking_id
        int version
        varchar template_key
        varchar proposal_status
        decimal quoted_total_inr
    }
    FLIGHT_BOOKINGS {
        bigint id PK
        varchar booking_ref UK
        varchar idempotency_key UK
        varchar booking_status
        varchar payment_status
        bigint event_id FK
        int ticket_count
        decimal unit_fare_inr
        decimal final_amount_inr
        varchar qr_payload_hash
    }
    BOOKING_PAYMENTS {
        bigint id PK
        bigint booking_id FK
        varchar idempotency_key UK
        varchar provider
        varchar status
        decimal amount_inr
        varchar provider_order_id
    }
    NOTIFICATIONS {
        bigint id PK
        varchar notification_code UK
        varchar category
        varchar severity
        varchar dedupe_key UK
        boolean is_read
        boolean is_deleted
    }
    APP_SETTINGS {
        varchar setting_key PK
        text settings_json
    }
```

**Explanation:** Events and Passengers connect many-to-many through `event_passengers`. Budgets and Expenses link cleanly via nullable `SET NULL` foreign keys so deleting an event or budget never silently destroys historical financial audit rows. `event_proposals` and `flight_bookings` link back to `events` to synchronize proposals, payment status (`Not Paid` -> `Paid`), and receipts without duplicate events. `notifications` and `app_settings` store rule-driven alerts and JSON blobs (`app_settings_default`, `catboost_prediction_history`, `event_plan_meta_<id>`).

---

## 4. CatBoost Airfare Prediction Workflow

```mermaid
flowchart LR
    U["User Selects Flight Inputs\n(Cities, Dates, Carrier, Slot, Stops, Class, Duration)"]
    --> V["Client Validation\n(1 <= days_left <= 49,\n0 < duration <= 48, src != dst)"]
    --> Q["predictionService.js\n(Canonical Cache Check +\n2-Slot Concurrency Queue)"]
    --> P["POST /api/fare/predict\n(FastAPI Pydantic CatBoostFlightInput)"]
    --> ML["External CatBoost 7000 API\n(https://...onrender.com/predict)"]
    --> H{"record_history\n== true?"}
    H -->|Yes| TiDB["Insert PRED-xxxxxxxx\n-> _prediction_history\n+ TiDB app_settings"]
    H -->|No| Resp["Return INR Prediction JSON\nDirectly"]
    TiDB --> Resp
    Resp --> UI["Render in UI\n(FareResultCard / Event Planner /\nBooking / Journey Leg)"]
```

**Explanation:** When `record_history=true` (primary Fare Estimator queries), FastAPI logs a signed `PRED-xxxxxxxx` record in TiDB (`app_settings`), which `verify_prediction_integrity()` later inspects before allowing a Flight Booking to persist with that predicted fare. Multi-city and comparison queries pass `record_history=false` to keep the saved history clean.

---

## 5. Complete Event Manager Operational Workflow

```mermaid
flowchart TD
    Start["Event Manager Logs Into Dashboard (/)"]
    --> Check["Review KPIs, Alerts & CatBoost Status"]
    --> Est["Predict Route Fares (/fare-estimator) -> Build Context"]
    --> Plan["Launch 5-Step Event Planner (/events/planning)\n1. Details -> 2. Passengers -> 3. Fare -> 4. Budget -> 5. Review"]
    --> Save["POST /api/events\n(Atomic Event + Passengers + EventPassengers + Budget + Plan Meta)"]
    --> Prop["Generate Versioned Proposal PDF\n(EXECUTIVE / PREMIUM_TRAVEL / VIBRANT_JOURNEY)\nStatus: Not Paid"]
    --> Confirm{"Customer Confirms\n& Payment Settles?"}
    Confirm -->|Yes| Paid["Update Payment Status = Paid\n(Sync Event + Linked Booking + Proposal -> Confirmed/Paid)"]
    Paid --> Rcp["Issue Official Payment Receipt + QR\n(GET /api/events/{id}/receipt)"]
    Confirm -->|Pending| Wait["Status Remains Planned / Not Paid\n(Receipts Strictly Blocked HTTP 409)"]
    Paid & Wait --> Exp["Track Real Expenses (/analytics/expenditure)\n& Review 75%/90%/100% Alerts (/notifications)"]
    Exp --> Rep["Export PDF / XLSX / CSV Audit Reports (/reports)"]
```

---

## 6. Smart India Explorer & Multi-City Journey Workflow

```mermaid
flowchart TB
    IE["Smart India Explorer (/india-explorer)\n6 Airport Hubs Map"] --> City["Select City -> /india-explorer/:citySlug\nDiscover 6 Attraction Categories"]
    City --> Places["Google Places API (New)\n(15m Quota Circuit Breaker + Curated Fallback)"]
    City --> Wiki["Wikimedia Commons API\n(Async Confidence Scoring + CC Attribution)"]
    Places & Wiki --> Opt["Phase 4 Sightseeing Route Optimizer\n(OSRM Table Matrix -> Nearest Neighbor + 2-Opt -> Google Routes v2 / OSRM)"]

    Opt --> MJP["Multi-City Journey Planner\n(/india-explorer/journey-planner)"]
    MJP --> Seq["Build City Sequence, Dates & Travellers\n(validateAndAnalyzeJourney)"]
    Seq --> Legs["Generate Flight Legs -> CatBoost Multi-Leg Fares"]
    Seq --> CityPlan["Per-City Sightseeing Stop Selection & Route Optimization"]
    Legs & CityPlan --> Estimators["Hospitality (Hotel/Food) + Transport + Tickets + Misc + Contingency"]
    Estimators --> Dash["Complete Financial Dashboard\n(Allocation Chart, City Comparison, Budget Target, 3 Scenarios)"]
    Estimators --> Itin["Phase 10 Intelligent Day-Wise Itinerary\n(Interactive Pace / Start Time / Day-Mover Controls + Warnings)"]
    Dash & Itin --> PDF["Vector A4 Multi-Page PDF 1.4 Export\n(journeyBudgetReportPdf.js)"]
```

---

## 7. Complete Journey Budget Calculation Flow

```mermaid
flowchart LR
    Air["CatBoost Airfare\n(Estimated legs only;\nnull if unavailable)"] --> Base
    Acc["Accommodation\nSUM(nights * rooms * roomRate)"] --> Base
    Food["Food & Dining\nSUM(foodDays * pax * rate * meals/3)"] --> Base
    Trans["Local Ground Transport\nSUM(max(minFare, base + km*rate) + airportSurcharge) * units\n(LIVE_ROAD_ROUTE only)"] --> Base
    Tkt["Attraction Tickets\nVerified Fees / Free (₹0) / Overrides\n(Unique stops; Not Available excluded)"] --> Base
    Misc["Miscellaneous Expenses\n(PER_PERSON * pax or FIXED_GROUP)"] --> Base

    Base["applicableExpensesBase\n(Available Non-Null Costs Sum)"] --> Cont["Contingency Buffer\nround(Base * contingencyPct / 100)"]
    Base --> Grand
    Cont --> Grand["Grand Total Estimate\n= applicableExpensesBase + Contingency"]
    Grand --> PerPax["Cost Per Traveller\n= round(Grand Total / travellers)"]
    Grand --> Target["Budget Target Comparison\nUtilization % = (Grand Total / Max Budget) * 100"]
```

---

## 8. Production Deployment Architecture

```mermaid
flowchart LR
    Browser["End-User Browser"]
    subgraph Hosting["Web Server / Cloud Container (Port 3000)"]
        Express["Node Express (server.js)\nServes dist/ SPA + /api Proxy"]
        LocalPy["Optional Local FastAPI\n(uvicorn :8001 bootstrapped by\nensure-backend.mjs)"]
    end
    ExtPy["Optional External FastAPI\n(FASTAPI_BACKEND_URL)"]
    TiDB[("TiDB Cloud Starter\ngateway01.ap-northeast-1.prod.aws.tidbcloud.com:4000\nTLS CERT_REQUIRED")]
    Render["Render ML Microservice\nair-fare-predictor-catboost-7000.onrender.com"]
    ExtGeo["Google Maps / Places / Routes\n+ OSRM + Wikimedia"]

    Browser -->|"HTTPS :443 -> :3000"| Express
    Browser -->|"HTTPS"| ExtGeo
    Express -->|"Local loopback"| LocalPy
    Express -.->|"If configured"| ExtPy
    LocalPy & ExtPy -->|"PyMySQL SSL/TLS"| TiDB
    LocalPy & ExtPy -->|"HTTPX 45s"| Render
```
