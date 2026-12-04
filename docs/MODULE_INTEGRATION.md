# SKYBUDGET: Module Integration Contracts

## Integration Guidelines

### 1. Public Index Exports
Each module must export its public pages through its own `index.js`:
- Pranay: `export { default as EventsPage } from './events/EventsPage';`
- Sai: `export { default as TravellersPage } from './travellers/TravellersPage';`
- Vishwa: `export { default as BudgetPage } from './budget-management/BudgetPage';`

### 2. Main Router Integration
The master router (`src/core/AppRouter.jsx`) imports module pages exclusively through each member's `index.js`. Direct imports of internal component files from another module are strictly prohibited.

### 3. Layout Compliance
All module pages must render inside the shared `MainLayout` shell and must not create custom sidebars or headers.
