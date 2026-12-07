# Frontend Overview, Entry Points & Design System

## 1. React + Vite Application Entry Pipeline

Verified from `index.html`, `vite.config.ts`, `src/main.jsx`, `src/core/App.jsx`, and `src/core/MainLayout.jsx`:

1. **`index.html`:** Loads Google Fonts / document metadata and mounts `#root` -> `<script type="module" src="/src/main.jsx">`.
2. **`vite.config.ts`:**
   - Enables `@vitejs/plugin-react` and `@tailwindcss/vite` (Tailwind CSS v4).
   - Registers `copy-unbundled-src-assets` plugin on build (`closeBundle`) to copy `src/assets` into `dist/src/assets` safely.
   - Respects `DISABLE_HMR === 'true'` to prevent reload flicker during automated edits.
3. **`src/main.jsx`:** Mounts `<App />` inside `React.StrictMode` and imports global Tailwind stylesheet `src/index.css`.
4. **`src/core/App.jsx`:** Renders `<AppRouter />`. On initial app mount, also hydrates cached settings/notifications smoothly.
5. **`src/core/MainLayout.jsx`:** Provides the persistent enterprise application shell:
   - Collapsible / responsive left **`Sidebar.jsx`** driven by `NAVIGATION_SECTIONS` (`src/core/navigation.js`).
   - Top header **`TopNav.jsx`** rendering active section breadcrumbs (`getRouteMetadata(pathname)`), quick notification badge (`NotificationsService`), and mobile drawer trigger.
   - Main scrollable content outlet (`<Outlet />`) wrapped in responsive horizontal/vertical padding (`bg-[#F4F7FB]` surface).

---

## 2. Enterprise Aviation Design System (`src/design-system/`)

Every SKYBUDGET page consumes standardized tokens and UI components rather than ad-hoc HTML elements:

- **Color Palette (`tokens.js` / `theme.js`):**
  - Deep Navy Brand / Headers: `#142B4A` / `#0F2342`
  - Primary Electric Blue Action: `#2563EB`
  - Aviation Teal Accent: `#0F766E` / `#0D9488`
  - Light Surface Background: `#F4F7FB` / `#F8FAFC`
  - Crisp Card Surface & Subtle Borders: `#FFFFFF` + `#E2E8F0` / `#CBD5E1`
  - Semantic Status Colors: Emerald (`#059669`), Amber (`#D97706`), Crimson (`#DC2626`), Violet (`#7C3AED`).
- **Component Primitives (`src/design-system/index.js`):**
  `Badge`, `Button`, `Card`, `Dropdown`/`Select`, `EmptyState`, `ErrorState`, `Icon`, `Input`, `Textarea`, `Modal`, `Notification`, `SkeletonCard`, `SkeletonTable`, `Table` (`DataTable`), `MetricCard`, `Tooltip`.
- **Language Standard:** 100% plain JavaScript/JSX (`TS_COUNT=0` across all `src/` files).
