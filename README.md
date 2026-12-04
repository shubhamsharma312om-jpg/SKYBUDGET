# SKYBUDGET
## Intelligent Airfare Estimation & Event Travel Management Platform

**Tagline:** Plan Events. Predict Airfare. Control Travel Budgets.

---

## 1. Project Overview
SKYBUDGET is an enterprise-grade platform built for corporate event planners, travel coordinators, and event management organizations. It integrates corporate event management with machine learning-powered airfare estimation for domestic Indian aviation sectors, providing precise cost predictions and comprehensive budget control in INR.

## 2. Project Objectives
- Streamline corporate event creation and multi-city traveller manifest coordination.
- Provide AI-driven domestic airfare predictions using CatBoost and H2O machine learning models.
- Track event budgets, analyze spending efficiency, and generate financial expenditure reports.

## 3. Technology Stack
- **Frontend:** React, JavaScript (.jsx), Vite, Tailwind CSS, React Router, Lucide React, Recharts.
- **Backend:** Python, FastAPI.
- **Design System:** Enterprise aviation and financial-management interface with professional Navy and Electric Blue styling.

## 4. Complete Folder Structure
```
SKYBUDGET/
│
├── public/
│
├── src/
│   ├── core/
│   │   ├── App.jsx
│   │   ├── AppRouter.jsx
│   │   ├── MainLayout.jsx
│   │   └── navigation.js
│   │
│   ├── design-system/
│   │   ├── theme.js
│   │   └── components/
│   │
│   ├── shared/
│   │   ├── constants/
│   │   │   ├── airports.js
│   │   │   └── application.js
│   │   ├── components/
│   │   ├── utilities/
│   │   └── contracts/
│   │
│   ├── modules/
│   │   ├── shubham/
│   │   ├── pranay/
│   │   ├── sai/
│   │   └── vishwa/
│   │
│   ├── services/
│   ├── hooks/
│   ├── assets/
│   ├── main.jsx
│   └── index.css
│
├── backend/
│   └── app/
│       ├── main.py
│       └── ...
│
├── docs/
│   ├── PROJECT_OVERVIEW.md
│   ├── ARCHITECTURE.md
│   ├── TEAM_RESPONSIBILITIES.md
│   ├── MODULE_INTEGRATION.md
│   └── API_CONTRACTS.md
│
├── .env.example
├── .gitignore
├── README.md
└── package.json
```

## 5. Four-Member Team Structure & Assigned Modules
- **Member 1 (Shubham - Master Owner):** Dashboard, AI Fare Estimator, Price Calendar, System Analysis, Shared Foundation, Layout, Routing.
- **Member 2 (Pranay):** Events Directory, Create & Edit Events, Event Workspace, Event Planning, Event Activity.
- **Member 3 (Sai):** Traveller Directory, Add & Edit Travellers, Traveller Manifest, Travel Assignments, Event-wise Traveller Management.
- **Member 4 (Vishwa):** Budget Management, Financial Analytics, Expenditure Analysis, Reports, PDF & CSV Export.

## 6. Strict Folder Ownership & Modification Rules
- **Each developer must develop exclusively inside their assigned `src/modules/<member>/` folder.**
- **Never modify another member's folder or the shared application foundation (`src/core/`, `src/design-system/`, `src/shared/`, `src/services/`).**
- If a shared component or service is required, document the request for Shubham rather than creating duplicate implementations.

## 7. Google AI Studio Remix Development & Module Integration
1. Each developer works in their separate Google AI Studio Remix repository.
2. Completed module changes are exported through each module's `index.js`.
3. Integration into the master repository happens via pull requests containing only the assigned module folder changes and `index.js` exports.

## 8. Module Index Export Conventions
Every module must export its public pages via its own `index.js`:
```javascript
export { default as EventsPage } from './events/EventsPage';
export { default as EventWorkspacePage } from './event-workspace/EventWorkspacePage';
```

## 9. Route Naming Conventions & Shared Components
- Routes must follow kebab-case (`/events`, `/fare-estimator`, `/price-calendar`, `/budget`, `/analytics`, `/reports`, `/analysis`).
- Module pages must render inside the shared `MainLayout` shell and must not create custom application sidebars or headers.

## 10. Domestic Aviation Restrictions
- **Strictly Domestic Indian Flights Only:** Delhi (DEL), Mumbai (BOM), Bangalore (BLR), Kolkata (CCU), Hyderabad (HYD), Chennai (MAA).
- **Currency:** INR (₹). No international flights, hotels, or ground transport.

## 11. Build and Validation Instructions
- Run `npm install` to install dependencies.
- Run `npm run dev` to start the frontend development server.
- Run `compile_applet` to verify build success.
