# SKYBUDGET — Complete Technical & Functional Documentation

**SKYBUDGET** (*Plan Events. Predict Airfare. Control Travel Budgets.*) is a full-stack enterprise airfare prediction, event travel operations, financial control, and multi-city travel planning platform built around **React + Vite**, **Python FastAPI**, **TiDB Cloud (MySQL-compatible serverless SQL)**, and an independently deployed **CatBoost Regressor** machine learning microservice, alongside client-side **Google Maps Platform (JS / Places v1 / Routes v2)**, **OSRM**, and **Wikimedia Commons** integrations.

> **Source of Truth Notice:** Every technical claim, API path, database table/column, machine learning feature contract, calculation formula, and file path in this encyclopedia was verified directly against the actual SKYBUDGET repository source code. Legacy early-phase reference notes (`PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `TEAM_RESPONSIBILITIES.md`, `MODULE_INTEGRATION.md`, `API_CONTRACTS.md`) remain preserved alongside this complete documentation suite; wherever the final system evolved beyond initial drafts (for example, adding TiDB Cloud persistence, Bookings/Payments, Customer Proposals, Smart India Explorer, and Multi-City Journey Planner), this documentation reflects the exact implemented codebase.

---

## Quick Navigation Index

| Section | Focus Area | Documents |
|---|---|---|
| **01** | **Project Overview** | Purpose, event-manager problem statement, objectives, dual workflows, stakeholders, scope & boundaries |
| **02** | **System Architecture** | End-to-end architecture, SPA + FastAPI + Express proxy + TiDB + CatBoost topology & Mermaid diagrams |
| **03** | **Database (TiDB Cloud)** | SQLAlchemy 2.0 + PyMySQL SSL setup, Alembic migrations, complete 10-table schema, FKs & data flow |
| **04** | **FastAPI Backend** | Startup, CORS, Pydantic schemas, 11 API routers, endpoint reference, service layer & error handling |
| **05** | **Machine Learning Model** | CatBoost Regressor microservice, exact 10-feature contract, prediction integrity, cold starts & caching |
| **06** | **Frontend Application** | React 19 + Vite entry points, routes, navigation, design system, SWR `dataCacheService`, validation |
| **07** | **Feature Documentation** | Detailed A–N walkthroughs for every operational, proposal, booking, explorer & journey-planner feature |
| **08** | **Business Logic & Calculations** | Exact INR formulas, thresholds, discounts, hospitality, transport, extras, contingency & Grand Total |
| **09** | **External Integrations** | Google Maps, Places v1 circuit breaker, Routes v2 + OSRM fallback, Wikimedia Commons scoring & attribution |
| **10** | **Deployment & Configuration** | Reverse proxy (`server.ts`), Python auto-bootstrap (`ensure-backend.mjs`), env vars (`<SECRET>`), CORS |
| **11** | **Developer Reference** | Complete folder & file responsibility encyclopedia, exports/imports, data contracts & coding rules |
| **12** | **Judge Presentation Guide** | Live dashboard-to-PDF demonstration script, presentation sequence & 27+ technical Q&As |
| **13** | **Security & Limitations** | Credential isolation, anti-tamper pricing checks, HMAC verification, honest system limitations |

---

## Complete Folder & File Links

### `01_PROJECT_OVERVIEW/` — Purpose, Stakeholders & Scope
- [Project Introduction](./01_PROJECT_OVERVIEW/project_introduction.md) — What SKYBUDGET is, core tagline, dual-workflow model, and system summary.
- [Problem Statement & Objectives](./01_PROJECT_OVERVIEW/problem_statement_and_objectives.md) — Real-world pain points faced by corporate event managers and platform objectives.
- [Proposed Solution & Capabilities](./01_PROJECT_OVERVIEW/proposed_solution_and_capabilities.md) — Unified solution spanning AI prediction, event manifests, financial governance, and itinerary planning.
- [Stakeholders & Roles](./01_PROJECT_OVERVIEW/stakeholders_and_roles.md) — Target user personas, responsibilities, and modular development ownership.
- [Project Scope & Limitations](./01_PROJECT_OVERVIEW/project_scope_and_limitations.md) — Domestic 6-hub scope, INR currency rules, planning-estimate boundaries, and explicit non-goals.

### `02_SYSTEM_ARCHITECTURE/` — End-to-End Engineering Design
- [Overall System Architecture](./02_SYSTEM_ARCHITECTURE/overall_architecture.md) — High-level four-tier distributed topology.
- [Frontend & Backend Architecture](./02_SYSTEM_ARCHITECTURE/frontend_and_backend_architecture.md) — React/Vite SPA layers paired with FastAPI modular router-schema-service-model layers.
- [Frontend–Backend Communication](./02_SYSTEM_ARCHITECTURE/frontend_backend_communication.md) — How `apiClient.js`, Express `/api` reverse proxy (`server.ts`), and CORS operate.
- [Request–Response Lifecycle](./02_SYSTEM_ARCHITECTURE/request_response_lifecycle.md) — Step-by-step runtime execution trace from UI click to TiDB/CatBoost and back.
- [Module Relationships](./02_SYSTEM_ARCHITECTURE/module_relationships.md) — Cross-module contracts between `core`, `services`, `shared`, `shubham`, `pranay`, `sai`, `vishwa`, `proposals`, `india-explorer`, and `journey-planner`.
- [System Architecture Diagrams](./02_SYSTEM_ARCHITECTURE/system_architecture_diagrams.md) — Verified Mermaid diagrams covering system architecture, DB ER, ML pipeline, Event Manager flow, Journey Planner flow, Budgets, and Deployment.

### `03_DATABASE/` — TiDB Cloud MySQL-Compatible Persistence
- [Database Overview & Connection](./03_DATABASE/database_overview_and_connection.md) — TiDB Cloud connection string builder, TLS/CA verification, SQLAlchemy pool tuning, and health diagnostics.
- [Complete Database Schema](./03_DATABASE/complete_database_schema.md) — Authoritative SQL-style DDL definitions for all **10** implemented tables (`passengers`, `events`, `event_passengers`, `budgets`, `expenses`, `notifications`, `app_settings`, `event_proposals`, `flight_bookings`, `booking_payments`).
- [Core Operational Tables Reference](./03_DATABASE/tables_core_operations.md) — Column-by-column analysis of the 7 core operational tables, constraints, indexes, and API accessors.
- [Proposals & Bookings Tables Reference](./03_DATABASE/tables_proposals_and_bookings.md) — Column-by-column analysis of `event_proposals`, `flight_bookings`, and `booking_payments`.
- [Relationships, Foreign Keys & Data Flow](./03_DATABASE/relationships_and_data_flow.md) — Mermaid ER diagram, cascade rules (`CASCADE` vs `SET NULL`), and end-to-end event-to-receipt transaction flow.

### `04_FASTAPI_BACKEND/` — Python API Layer
- [Backend Overview & Startup](./04_FASTAPI_BACKEND/backend_overview_and_startup.md) — `backend/app/main.py`, CORS middleware, Uvicorn worker supervision, and global HTTP/422 exception handlers.
- [API Router & Endpoint Reference](./04_FASTAPI_BACKEND/api_router_and_endpoint_reference.md) — Complete specification of every HTTP route across all 11 routers + root endpoints.
- [Request Validation & Error Handling](./04_FASTAPI_BACKEND/request_validation_and_error_handling.md) — Pydantic v2 schemas, email/phone/seat/city validators, and deterministic HTTP error envelopes.
- [Business Logic Services & Data Flow](./04_FASTAPI_BACKEND/business_logic_services_and_data_flow.md) — Deep dive into `travel_service.py`, `proposal_service.py`, `booking_service.py`, `catboost_service.py`, and `settings_notifications_service.py`.

### `05_MACHINE_LEARNING_MODEL/` — CatBoost Airfare Prediction Service
- [Model Overview & Architecture](./05_MACHINE_LEARNING_MODEL/model_overview_and_architecture.md) — Separate Render ML service, why CatBoostRegressor is used, `/health`, `/model-info`, `/predict`, and `/history`.
- [Model Features & Input Preprocessing](./05_MACHINE_LEARNING_MODEL/model_features_and_preprocessing.md) — Exact 10-feature contract (`airline`, `flight`, `source_city`, `departure_time`, `stops`, `arrival_time`, `destination_city`, `class`, `duration`, `days_left`) and bounds.
- [Prediction Workflow & Service Connectivity](./05_MACHINE_LEARNING_MODEL/prediction_workflow_and_connectivity.md) — Browser -> FastAPI proxy -> CatBoost Render API, SWR/canonical caching, `MAX_CONCURRENT_PREDICTIONS=2`, TiDB history hydration, and integrity verification.
- [Model Output, Interpretation & Limitations](./05_MACHINE_LEARNING_MODEL/model_output_interpretation_and_limitations.md) — INR price formatting, multi-leg & comparison analytics, Render cold starts, and evaluation-metric transparency.

### `06_FRONTEND_APPLICATION/` — React + Vite Single Page Application
- [Frontend Overview & Entry Points](./06_FRONTEND_APPLICATION/frontend_overview_and_entry_points.md) — Vite configuration, `index.html`, `main.jsx`, `App.jsx`, `MainLayout`, and Navy/Electric-Blue Design System.
- [Component Architecture & Routing](./06_FRONTEND_APPLICATION/component_architecture_and_routes.md) — Full route table (`AppRouter.jsx`, `navigation.js`) and page/component ownership across modules.
- [API Client, State & Caching](./06_FRONTEND_APPLICATION/api_client_state_and_caching.md) — `apiClient.js`, `dataCacheService.js` SWR cache with TTLs, session/local storage usage, and notification event bus.
- [Forms, Validation & Error Handling](./06_FRONTEND_APPLICATION/forms_validation_and_error_handling.md) — Client validation functions, optimistic/skeleton states, error banners, and offline-resilient fallbacks.

### `07_FEATURE_DOCUMENTATION/` — Complete Feature Encyclopedias (A–N Format)
- [Dashboard, Financial Analytics & Reports](./07_FEATURE_DOCUMENTATION/dashboard_analytics_and_reports.md) — `/`, `/financial-management`, `/budget`, `/analytics`, `/analytics/expenditure`, `/reports`.
- [Airfare Prediction & Fare Calendar](./07_FEATURE_DOCUMENTATION/airfare_prediction_and_fare_calendar.md) — `/fare-estimator` (with Airline Comparison, Alternative Dates/Routes, Explainability, Outlook) & `/price-calendar`.
- [Passenger & Event Management](./07_FEATURE_DOCUMENTATION/passenger_and_event_management.md) — `/travellers`, `/travellers/manifest`, `/travellers/assignments`, `/events`, `/events/workspace`, `/events/planning`.
- [Booking Management & Customer Proposals](./07_FEATURE_DOCUMENTATION/booking_management_and_customer_proposals.md) — `/booking`, `/my-bookings`, Customer Proposal templates & versioning, Razorpay/Demo checkout, QR receipts.
- [Budgets, Expenses, Notifications & Settings](./07_FEATURE_DOCUMENTATION/budget_expense_notifications_and_settings.md) — Budget caps, Expense tracking, Automated threshold alerts, Notifications sync, System Settings & Diagnostics.
- [Smart India Explorer & Sightseeing Route Optimizer](./07_FEATURE_DOCUMENTATION/smart_india_explorer_and_route_optimizer.md) — `/india-explorer`, `/india-explorer/:citySlug`, 6-city hubs, 6 attraction categories, Wikimedia photos & Route Optimizer.
- [Multi-City Journey Planner](./07_FEATURE_DOCUMENTATION/multi_city_journey_planner.md) — `/india-explorer/journey-planner` builder, date/sequence validation, flight arcs + road map & CatBoost multi-leg estimator.
- [Multi-City Budget Estimators](./07_FEATURE_DOCUMENTATION/journey_budget_estimators.md) — Accommodation, Food, Local Transport, Attraction Tickets, Misc, Contingency, Complete Budget Dashboard & Budget Scenarios.
- [Intelligent Day-Wise Itinerary & PDF Reports](./07_FEATURE_DOCUMENTATION/day_wise_itinerary_and_pdf_reports.md) — Phase 10 chronological daily timeline with interactive controls & pure-JS vector PDF 1.4 exporters across the platform.

### `08_BUSINESS_LOGIC_AND_CALCULATIONS/` — Exact Formulas & Examples
- [Airfare & Booking Pricing Calculations](./08_BUSINESS_LOGIC_AND_CALCULATIONS/airfare_and_booking_calculations.md) — Per-passenger/group fare, percentage/fixed discounts, per-pax vs entire-group scope, add-on fees & verification tolerance.
- [Operational Budget & Expense Calculations](./08_BUSINESS_LOGIC_AND_CALCULATIONS/operational_budget_and_expense_calculations.md) — SQL/JS utilization percentages, remaining balances, `75%`/`90%`/`100%` alerts & analytical cohorts.
- [Hospitality & Local Transportation Calculations](./08_BUSINESS_LOGIC_AND_CALCULATIONS/hospitality_and_transport_calculations.md) — Recommended rooms (`ceil(pax / occupancy)`), calendar nights derivation, meal scaling & road fare formulas.
- [Extras, Contingency, Grand Total & Worked Examples](./08_BUSINESS_LOGIC_AND_CALCULATIONS/extras_contingency_and_grand_total.md) — Ticket dedupe, misc billing modes, contingency percentage base, exact Grand Total equation & numerical examples.

### `09_EXTERNAL_INTEGRATIONS/` — Third-Party APIs & Fallbacks
- [Google Maps & Places API Integration](./09_EXTERNAL_INTEGRATIONS/google_maps_and_places_integration.md) — `@vis.gl/react-google-maps`, Places API v1 field masks, primary/backup key slot design & `RESOURCE_EXHAUSTED` circuit breaker.
- [Google Routes v2 & OSRM Routing Integration](./09_EXTERNAL_INTEGRATIONS/google_routes_and_osrm_integration.md) — Traffic-aware `computeRoutes`, OSRM Table/Route fallback, nearest-neighbor + 2-opt loop & Precision-5 decoding.
- [Wikimedia Commons Integration](./09_EXTERNAL_INTEGRATIONS/wikimedia_commons_integration.md) — MediaWiki search/imageinfo/extmetadata queries, confidence scoring (`>= 62`), alias matching & photographer attribution.

### `10_DEPLOYMENT_AND_CONFIGURATION/` — Infrastructure & Runtime Topology
- [Deployment Architecture](./10_DEPLOYMENT_AND_CONFIGURATION/deployment_architecture.md) — Managed Express+FastAPI vs external FastAPI, Render ML microservice & TiDB Cloud Serverless.
- [Environment Variables & CORS Configuration](./10_DEPLOYMENT_AND_CONFIGURATION/environment_variables_and_cors.md) — Complete env var reference (using `<SECRET>` placeholders), CORS origin handling & TLS CA lookup.
- [Build, Startup & Migration Pipeline](./10_DEPLOYMENT_AND_CONFIGURATION/production_build_and_startup_scripts.md) — `ensure-backend.mjs`, `server.ts`, `vite.config.ts`, `esbuild` bundle & Alembic migrations (`0001`–`0003`).

### `11_DEVELOPER_REFERENCE/` — Codebase Map & Contracts
- [Complete Project Folder & File Reference](./11_DEVELOPER_REFERENCE/complete_project_folder_structure.md) — Purpose, imports, exports, consumers & API/DB role of all key folders and files across frontend & backend.
- [Important Functions, Classes & Data Contracts](./11_DEVELOPER_REFERENCE/important_functions_classes_and_contracts.md) — Inventory of key Python classes/functions, JS services & JSON API payloads.
- [Development & Architectural Guidelines](./11_DEVELOPER_REFERENCE/development_guidelines.md) — Strict JS/JSX conventions, module isolation, UI tokens & zero-fabrication financial rules.

### `12_JUDGE_PRESENTATION_GUIDE/` — Live Demo & Viva Defense
- [Complete Project Walkthrough (Dashboard to Final PDF)](./12_JUDGE_PRESENTATION_GUIDE/complete_project_walkthrough.md) — Parts 1–10 practical click-by-click script with spoken judge narrative and expected UI outputs.
- [Presentation Sequence & Key Talking Points](./12_JUDGE_PRESENTATION_GUIDE/technical_explanation_and_sequence.md) — Structured timing plan & core architectural talking points.
- [Important Judge Questions & Answers](./12_JUDGE_PRESENTATION_GUIDE/important_questions_and_answers.md) — 28 detailed, code-grounded Q&As covering React, FastAPI, TiDB Cloud, CatBoost, financial integrity, Maps quotas & deployment.

### `13_SECURITY_AND_LIMITATIONS/` — Safeguards & Honest Boundaries
- [Security & Credential Management](./13_SECURITY_AND_LIMITATIONS/security_and_credential_management.md) — Secret redaction, backend-only DB/ML secrets, Razorpay HMAC-SHA256 verification, idempotency & tamper protection.
- [Data Integrity & Known Limitations](./13_SECURITY_AND_LIMITATIONS/data_integrity_and_known_limitations.md) — Absence of user login/RBAC, planning-estimate disclaimers, Render cold-start latency & public OSRM/Google quota limits.

---

## Legacy Early-Phase Reference Documents (Preserved)
- [Original Project Overview](./PROJECT_OVERVIEW.md)
- [Original Architecture Note](./ARCHITECTURE.md)
- [Team Responsibilities](./TEAM_RESPONSIBILITIES.md)
- [Module Integration Rules](./MODULE_INTEGRATION.md)
- [Initial API Contracts Draft](./API_CONTRACTS.md)
