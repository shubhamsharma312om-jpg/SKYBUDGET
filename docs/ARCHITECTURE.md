# SKYBUDGET: System Architecture

## Architectural Blueprint

### 1. Frontend Architecture (React SPA + Vite)
- **Framework:** React with JavaScript (.jsx) modules.
- **Styling:** Tailwind CSS with a strict corporate aviation design system (`#0B1F3A` Navy, `#2675F5` Electric Blue, `#F4F7FB` Page Background).
- **Routing:** React Router (`react-router-dom`) with a unified `MainLayout` shell (250px fixed sidebar, 64px header).
- **Module Isolation:** Four strictly segregated developer folders (`src/modules/shubham`, `src/modules/pranay`, `src/modules/sai`, `src/modules/vishwa`).

### 2. Backend Architecture (Python FastAPI)
- **Framework:** FastAPI with async endpoint routing.
- **ML Services:** CatBoost & H2O regression models for domestic airfare predictions.
- **CORS & Middleware:** Configured for seamless communication with the Vite frontend.

### 3. State & Persistence
- Local storage persistence layer for development and offline resilience, designed to seamlessly transition to PostgreSQL/FastAPI endpoints.
