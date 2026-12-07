# Project Introduction — SKYBUDGET

**Simple Explanation:**  
SKYBUDGET is an all-in-one software platform built to help corporate event managers and travel coordinators plan air travel, predict Indian domestic flight ticket prices with AI, track real expenses against budgets in Indian Rupees (INR / ₹), generate client-ready proposals and payment receipts, explore India's six largest metro destinations, and build costed multi-city travel itineraries.

**Technical Explanation:**  
SKYBUDGET is a multi-tier web application combining a **React 19 + Vite** Single Page Application (strictly JavaScript/JSX inside `src/`), an **Express + Uvicorn** reverse-proxy runtime (`server.ts`), a **Python FastAPI** backend (`backend/app/main.py`) backed by **TiDB Cloud Serverless** (MySQL 8 / SQLAlchemy 2.0 + PyMySQL over TLS), an independently hosted **CatBoost Regressor** microservice for domestic flight fare inference, and client-side geospatial integrations (**Google Maps JavaScript API**, **Places API (New)**, **Routes API v2**, **OSRM**, and **Wikimedia Commons**).

---

## Dual-Workflow Architecture of SKYBUDGET

A crucial design principle visible in the codebase (`src/core/AppRouter.jsx` and `src/core/navigation.js`) is that SKYBUDGET serves **two distinct, deliberately decoupled workflows**:

### 1. Primary Operational Workflow (Event & Financial Management)
- **Target User:** Corporate Event Managers, Travel Desk Coordinators, Finance Reviewers.
- **Purpose:** Manage actual travellers, corporate/individual events, event passenger manifests, CatBoost fare quotes, customer proposals, flight bookings, INR budgets, recorded expenses, rule-driven threshold alerts, analytics, and audit-ready financial reports.
- **Persistence:** Persisted in **TiDB Cloud** across 10 relational tables (`passengers`, `events`, `event_passengers`, `budgets`, `expenses`, `notifications`, `app_settings`, `event_proposals`, `flight_bookings`, `booking_payments`).

### 2. Advanced Travel-Planning Workflow (`Smart India Explorer` & `Multi-City Journey Planner`)
- **Target User:** Travel planners, families, or event coordinators designing multi-city exploratory itineraries across Delhi, Mumbai, Bangalore, Kolkata, Hyderabad, and Chennai.
- **Purpose:** Interactive airport exploration, live Google Places attraction discovery across 6 categories, Wikimedia Commons photo enrichment with CC attribution, road-distance sightseeing route optimization (Google Routes v2 / OSRM), continuous multi-city flight-leg + ground-sightseeing planning, hospitality/transport/ticket/miscellaneous/contingency estimation, intelligent day-wise timeline scheduling, and multi-page A4 PDF journey export.
- **Persistence:** Runs dynamically in the browser session using live CatBoost predictions (`/api/fare/predict` with `record_history=false`) and in-memory Google Places / OSRM session caches, without writing temporary itineraries into operational Event, Booking, Proposal, Budget, or Expense database tables.

---

## Core Platform Scope Snapshot

| Dimension | Implemented Standard |
|---|---|
| **Platform Name** | SKYBUDGET (`Plan Events. Predict Airfare. Control Travel Budgets.`) |
| **Aviation Markets** | 6 Indian hubs: Delhi (`DEL`), Mumbai (`BOM`), Bangalore (`BLR`), Kolkata (`CCU`), Hyderabad (`HYD`), Chennai (`MAA`) |
| **Airlines Supported by ML Model** | `Air_India`, `Vistara`, `Indigo`, `SpiceJet`, `AirAsia`, `GO_FIRST` |
| **Cabin Classes** | `Economy`, `Business` |
| **Currency Standard** | Indian Rupee (`INR` / `₹`), formatted with `en-IN` lakh/crore grouping |
| **Database Engine** | TiDB Cloud Serverless (MySQL-compatible, TLS verified, SQLAlchemy 2.0 + Alembic) |
| **ML Prediction Engine** | Independently deployed `CatBoost Regressor` (10-feature aviation fare contract) |
| **Visual Design System** | Enterprise aviation palette (`#142B4A` Deep Navy, `#2563EB` Electric Blue, Tailwind CSS v4) |
