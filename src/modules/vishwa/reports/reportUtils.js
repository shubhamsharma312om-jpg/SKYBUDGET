/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  calculateBudgetMetrics,
  formatBudgetCode,
  formatINRCurrency,
} from '../budget-management/budgetUtils';
import {
  EXPENSE_CATEGORY_OPTIONS,
  formatExpenseCode,
  getLocalTodayIso,
} from '../expenditure-analysis/expenseUtils';
import {
  BUDGET_TYPE_FILTER_OPTIONS,
  MONTH_OPTIONS,
  computeFinancialAnalyticsSnapshot,
  describeActiveFilters,
  extractAvailableYears,
} from '../analytics/financialAnalyticsUtils';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  addDaysToIso,
  formatCatBoostLabel,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';
import { normalizeDisplayStatus } from '../../pranay/events/components/eventStatusUtils';

export {
  BUDGET_TYPE_FILTER_OPTIONS,
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  EXPENSE_CATEGORY_OPTIONS,
  MONTH_OPTIONS,
  extractAvailableYears,
  formatINRCurrency,
};

export const AI_FARE_DISCLAIMER = 'AI Predicted Fare – Not a Live Ticket Price';

export const EXPORT_FORMAT_OPTIONS = [
  { value: 'PDF', label: 'PDF Report (.pdf)' },
  { value: 'XLSX', label: 'Excel Workbook (.xlsx)' },
  { value: 'CSV', label: 'CSV Spreadsheet (.csv)' },
];

export const REPORT_CATEGORIES = [
  {
    id: 'executive',
    label: 'Executive Summary',
    description: 'Platform-wide operations, financial posture, and saved AI fare insights',
  },
  {
    id: 'events',
    label: 'Event Reports',
    description: 'Trip directories, passenger manifests, status cohorts, and event budgets',
  },
  {
    id: 'passengers',
    label: 'Passenger Reports',
    description: 'Deduplicated traveller profiles, participation history, and individual spend',
  },
  {
    id: 'budgets',
    label: 'Budget Reports',
    description: 'Budget register, utilization thresholds, overspent caps, and remaining funds',
  },
  {
    id: 'expenses',
    label: 'Expense Reports',
    description: 'Ledger register and breakdowns across category, month, event, passenger, and budget',
  },
  {
    id: 'financial',
    label: 'Financial Reports',
    description: 'Phase 10 budget vs. actual, monthly performance, and category variance reports',
  },
  {
    id: 'predictions',
    label: 'AI Fare Prediction Reports',
    description: 'Saved CatBoost estimates by route, airline, and travel class',
  },
];

export const REPORT_CATALOG = [
  // 1. Executive Summary
  {
    id: 'exec_summary',
    categoryId: 'executive',
    title: 'Executive Summary Report',
    description: 'Consolidated snapshot of events, passengers, budgets, expenditure, utilization, and saved AI predictions.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  // 2. Event Reports
  {
    id: 'evt_directory',
    categoryId: 'events',
    title: 'Complete Event Directory',
    description: 'Full register of travel events with routes, dates, status, passengers, and budgets.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'evt_individual',
    categoryId: 'events',
    title: 'Individual Event Details',
    description: 'Detailed itinerary, organizer, route, assigned passengers, and financial summary per event.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'evt_passenger_lists',
    categoryId: 'events',
    title: 'Event Passenger Lists',
    description: 'Event-by-event manifest listing each assigned passenger and travel preferences.',
    relevantFilters: ['dateRange', 'event', 'passenger'],
  },
  {
    id: 'evt_financial_summary',
    categoryId: 'events',
    title: 'Event Financial Summary',
    description: 'Event-level allocated budgets, actual expenses, remaining balances, and utilization %.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'evt_upcoming',
    categoryId: 'events',
    title: 'Upcoming Events Report',
    description: 'Active planned, confirmed, or ongoing future departures sorted chronologically.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'evt_completed',
    categoryId: 'events',
    title: 'Completed Events Report',
    description: 'Concluded travel events with final passenger counts and reconciled spend.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'evt_cancelled',
    categoryId: 'events',
    title: 'Cancelled Events Report',
    description: 'Cancelled itineraries with recorded budget caps and any logged expenses.',
    relevantFilters: ['dateRange', 'event'],
  },
  // 3. Passenger Reports
  {
    id: 'pax_directory',
    categoryId: 'passengers',
    title: 'Complete Passenger Directory',
    description: 'Deduplicated roster of registered passengers with contact info, airline/class preferences, and event counts.',
    relevantFilters: ['passenger', 'airline', 'travelClass'],
  },
  {
    id: 'pax_individual_profiles',
    categoryId: 'passengers',
    title: 'Individual Passenger Profiles',
    description: 'Comprehensive profile view per passenger including demographics, preferences, and personal financial posture.',
    relevantFilters: ['passenger', 'airline', 'travelClass'],
  },
  {
    id: 'pax_event_history',
    categoryId: 'passengers',
    title: 'Passenger Event History',
    description: 'Chronological passenger participation across assigned events without duplicating passenger totals.',
    relevantFilters: ['dateRange', 'event', 'passenger'],
  },
  {
    id: 'pax_financial_summary',
    categoryId: 'passengers',
    title: 'Passenger Financial Summary',
    description: 'Individual passenger budgets, directly attributed expenses, and remaining balance without double-counting event caps.',
    relevantFilters: ['dateRange', 'passenger'],
  },
  {
    id: 'pax_travel_history',
    categoryId: 'passengers',
    title: 'Passenger Travel History',
    description: 'Unique trip itineraries per passenger detailing routes, dates, trip type, and airline/class preferences.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'airline', 'travelClass'],
  },
  // 4. Budget Reports
  {
    id: 'bdg_register',
    categoryId: 'budgets',
    title: 'Complete Budget Register',
    description: 'All active Event and Individual budgets with allocated amounts, spend, balance, and alert status.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'bdg_individual_details',
    categoryId: 'budgets',
    title: 'Individual Budget Details',
    description: 'Granular budget audit including creation dates, linked entities, expense counts, and alert thresholds.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'bdg_event',
    categoryId: 'budgets',
    title: 'Event Budget Reports',
    description: 'Budgets allocated specifically to travel events with event code, route status, and utilization.',
    relevantFilters: ['dateRange', 'event'],
  },
  {
    id: 'bdg_passenger',
    categoryId: 'budgets',
    title: 'Individual Passenger Budget Reports',
    description: 'Personal traveller budgets isolated per passenger with spend, remaining cap, and alert state.',
    relevantFilters: ['dateRange', 'passenger'],
  },
  {
    id: 'bdg_utilization',
    categoryId: 'budgets',
    title: 'Budget Utilization Report',
    description: 'All budgets ranked by highest utilization percentage to highlight critical (>=90%) and warning (>=75%) caps.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'bdg_overspent',
    categoryId: 'budgets',
    title: 'Overspent Budgets Report',
    description: 'Budgets where actual recorded expenses exceed the allocated INR cap.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'bdg_remaining',
    categoryId: 'budgets',
    title: 'Remaining Balance Report',
    description: 'Remaining INR funds and deficit posture across all scoped budgets.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  // 5. Expense Reports
  {
    id: 'exp_register',
    categoryId: 'expenses',
    title: 'Complete Expense Register',
    description: 'Line-item expense ledger linked to budgets, events, and passengers.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType', 'category'],
  },
  {
    id: 'exp_category',
    categoryId: 'expenses',
    title: 'Category-wise Expenses',
    description: 'Actual spend, record counts, and percentage share by expense category.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType', 'category'],
  },
  {
    id: 'exp_monthly',
    categoryId: 'expenses',
    title: 'Monthly Expenses',
    description: 'Month-by-month expenditure summary with transaction counts and percentage of total spend.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType', 'category'],
  },
  {
    id: 'exp_event',
    categoryId: 'expenses',
    title: 'Event-wise Expenses',
    description: 'Expenses aggregated per event with share of filtered expenditure.',
    relevantFilters: ['dateRange', 'event', 'budgetType', 'category'],
  },
  {
    id: 'exp_passenger',
    categoryId: 'expenses',
    title: 'Passenger-wise Expenses',
    description: 'Directly attributed passenger expenses aggregated per individual without shared event double-counting.',
    relevantFilters: ['dateRange', 'passenger', 'budgetType', 'category'],
  },
  {
    id: 'exp_budget',
    categoryId: 'expenses',
    title: 'Budget-wise Expenses',
    description: 'Filtered spend linked to each budget alongside allocated cap comparison.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType', 'category'],
  },
  // 6. Financial Reports (Phase 10 parity)
  {
    id: 'fin_overall',
    categoryId: 'financial',
    title: 'Overall Financial Summary',
    description: 'Unified financial ledger combining Phase 10 budget allocations, filtered expenses, remaining balance, and utilization.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'fin_budget_vs_actual',
    categoryId: 'financial',
    title: 'Budget vs Actual Report',
    description: 'Per-budget comparison of Allocated Budget, Actual Expenses, Remaining Balance, and Utilization %.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'fin_monthly',
    categoryId: 'financial',
    title: 'Monthly Financial Performance',
    description: 'Monthly new budget allocations, monthly expenses, cumulative remaining balance, and MoM changes.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  {
    id: 'fin_event',
    categoryId: 'financial',
    title: 'Event Financial Performance',
    description: 'Consistent Phase 10 event financial metrics with allocated cap, actual spend, balance, and passenger count.',
    relevantFilters: ['dateRange', 'event', 'budgetType'],
  },
  {
    id: 'fin_passenger',
    categoryId: 'financial',
    title: 'Passenger Financial Performance',
    description: 'Consistent Phase 10 passenger metrics separating individual budgets from shared group event funds.',
    relevantFilters: ['dateRange', 'passenger', 'budgetType'],
  },
  {
    id: 'fin_category',
    categoryId: 'financial',
    title: 'Expense Category Analysis',
    description: 'Consistent Phase 10 category spending breakdown with exact transaction counts and percentage shares.',
    relevantFilters: ['dateRange', 'event', 'passenger', 'budgetType'],
  },
  // 7. AI Fare Prediction Reports
  {
    id: 'pred_history',
    categoryId: 'predictions',
    title: 'Saved Prediction History',
    description: 'Saved CatBoost airfare estimates with routes, airlines, travel classes, dates, and INR amounts.',
    relevantFilters: ['dateRange', 'airline', 'travelClass'],
  },
  {
    id: 'pred_route',
    categoryId: 'predictions',
    title: 'Route-wise Predictions',
    description: 'Saved AI fare estimates grouped by Source → Destination city pairs (min, average, and max).',
    relevantFilters: ['dateRange', 'airline', 'travelClass'],
  },
  {
    id: 'pred_airline',
    categoryId: 'predictions',
    title: 'Airline-wise Predictions',
    description: 'Saved AI fare estimates grouped by carrier showing average, lowest, and highest predicted INR fares.',
    relevantFilters: ['dateRange', 'airline', 'travelClass'],
  },
  {
    id: 'pred_class',
    categoryId: 'predictions',
    title: 'Travel Class-wise Predictions',
    description: 'Saved AI fare estimates grouped by Economy and Business cabin classes.',
    relevantFilters: ['dateRange', 'airline', 'travelClass'],
  },
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function formatDateText(val) {
  if (!val) return '—';
  const iso = String(val).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(val);
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function matchesTimeFilters(isoRaw, filters = {}) {
  const hasTime = Boolean(filters.dateFrom || filters.dateTo || filters.month || filters.year);
  const iso = String(isoRaw || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return !hasTime;
  if (filters.dateFrom && iso < filters.dateFrom) return false;
  if (filters.dateTo && iso > filters.dateTo) return false;
  if (filters.year && iso.slice(0, 4) !== String(filters.year)) return false;
  if (filters.month && iso.slice(5, 7) !== String(filters.month)) return false;
  return true;
}

function normalizeAirlineKey(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function matchesAirlineFilter(value, filterAirline) {
  if (!filterAirline) return true;
  return normalizeAirlineKey(value) === normalizeAirlineKey(filterAirline);
}

function matchesClassFilter(value, filterClass) {
  if (!filterClass) return true;
  return String(value || '').trim().toLowerCase() === String(filterClass).trim().toLowerCase();
}

/**
 * Merges real saved predictions from `/api/fare/history` and local saved calendar estimates
 * without generating any synthetic or automatic predictions.
 */
export function normalizeSavedPredictions(serverPredictions = [], localSavedPredictions = []) {
  const merged = [];
  const seenIds = new Set();

  (Array.isArray(localSavedPredictions) ? localSavedPredictions : []).forEach((item, idx) => {
    const price = Number(item?.predictedPrice ?? item?.predicted_price);
    if (!Number.isFinite(price)) return;
    const id = String(item?.id || `LOCAL-${idx}`);
    if (seenIds.has(id)) return;
    seenIds.add(id);

    const predDate = String(item?.savedAt || item?.createdAt || '').slice(0, 10);
    const depDate =
      String(item?.departureDate || '').slice(0, 10) ||
      (predDate && Number.isFinite(Number(item?.days_left))
        ? addDaysToIso(predDate, Number(item.days_left))
        : '');

    merged.push({
      id,
      source_city: item.source_city || '—',
      destination_city: item.destination_city || '—',
      airline: item.airline || '—',
      travel_class: item.class || item.travel_class || 'Economy',
      stops: item.stops || 'one',
      duration: Number(item.duration || 0),
      days_left: Number(item.days_left || 0),
      prediction_date: predDate || getLocalTodayIso(),
      departure_date: depDate,
      predicted_price: round2(price),
      source_label: 'Saved Calendar Estimate',
    });
  });

  (Array.isArray(serverPredictions) ? serverPredictions : []).forEach((item, idx) => {
    const price = Number(item?.predicted_price ?? item?.predictedPrice);
    if (!Number.isFinite(price)) return;
    const id = String(item?.id || `HIST-${idx}`);
    if (seenIds.has(id)) return;
    seenIds.add(id);

    const predDate = String(item?.createdAt || item?.savedAt || '').slice(0, 10);
    const depDate =
      String(item?.departureDate || '').slice(0, 10) ||
      (predDate && Number.isFinite(Number(item?.days_left))
        ? addDaysToIso(predDate, Number(item.days_left))
        : '');

    merged.push({
      id,
      source_city: item.source_city || '—',
      destination_city: item.destination_city || '—',
      airline: item.airline || '—',
      travel_class: item.class || item.travel_class || 'Economy',
      stops: item.stops || 'one',
      duration: Number(item.duration || 0),
      days_left: Number(item.days_left || 0),
      prediction_date: predDate || getLocalTodayIso(),
      departure_date: depDate,
      predicted_price: round2(price),
      source_label: 'Saved Estimator History',
    });
  });

  return merged.sort((a, b) =>
    String(b.prediction_date || '').localeCompare(String(a.prediction_date || ''))
  );
}

/**
 * Computes live report availability strictly from actual loaded records.
 */
export function computeCategoryAvailability({
  events = [],
  passengers = [],
  budgets = [],
  expenses = [],
  predictions = [],
}) {
  const hasAnyExec =
    events.length > 0 ||
    passengers.length > 0 ||
    budgets.length > 0 ||
    expenses.length > 0 ||
    predictions.length > 0;

  return {
    executive: {
      count: events.length + passengers.length + budgets.length + expenses.length + predictions.length,
      available: hasAnyExec,
      label: hasAnyExec
        ? `${events.length} events · ${passengers.length} pax · ${budgets.length} budgets`
        : 'No operational data yet',
    },
    events: {
      count: events.length,
      available: events.length > 0,
      label: events.length > 0 ? `${events.length} event${events.length === 1 ? '' : 's'}` : 'No events',
    },
    passengers: {
      count: passengers.length,
      available: passengers.length > 0,
      label:
        passengers.length > 0
          ? `${passengers.length} passenger${passengers.length === 1 ? '' : 's'}`
          : 'No passengers',
    },
    budgets: {
      count: budgets.length,
      available: budgets.length > 0,
      label:
        budgets.length > 0
          ? `${budgets.length} budget${budgets.length === 1 ? '' : 's'}`
          : 'No budgets',
    },
    expenses: {
      count: expenses.length,
      available: expenses.length > 0,
      label:
        expenses.length > 0
          ? `${expenses.length} expense${expenses.length === 1 ? '' : 's'}`
          : 'No expenses',
    },
    financial: {
      count: budgets.length + expenses.length,
      available: budgets.length > 0 || expenses.length > 0,
      label:
        budgets.length > 0 || expenses.length > 0
          ? `${budgets.length} budgets · ${expenses.length} expenses`
          : 'No financial records',
    },
    predictions: {
      count: predictions.length,
      available: predictions.length > 0,
      label:
        predictions.length > 0
          ? `${predictions.length} saved prediction${predictions.length === 1 ? '' : 's'}`
          : 'No saved predictions',
    },
  };
}

export function describeReportFilters(filters = {}, { events = [], passengers = [] } = {}) {
  const base = describeActiveFilters(filters, { events, passengers });
  const parts =
    base === 'All Recorded Data (No Active Filters)' ? [] : [base];

  if (filters.category) parts.push(`Category: ${filters.category}`);
  if (filters.airline) parts.push(`Airline: ${formatCatBoostLabel(filters.airline)}`);
  if (filters.travelClass) parts.push(`Class: ${filters.travelClass}`);

  return parts.length > 0 ? parts.join(' | ') : 'All Recorded Data (No Active Filters)';
}

function buildFilterPairs(filters = {}, { events = [], passengers = [] } = {}) {
  const pairs = [];
  if (filters.dateFrom || filters.dateTo) {
    pairs.push({
      label: 'Date Range',
      value: `${filters.dateFrom || 'Start'} to ${filters.dateTo || 'Latest'}`,
    });
  }
  if (filters.year) pairs.push({ label: 'Year', value: String(filters.year) });
  if (filters.month) {
    const m = MONTH_OPTIONS.find((opt) => opt.value === filters.month);
    pairs.push({ label: 'Month', value: m ? m.label : filters.month });
  }
  if (filters.eventId) {
    const evt = events.find((e) => Number(e.id) === Number(filters.eventId));
    pairs.push({
      label: 'Event',
      value: evt ? `${evt.event_code} - ${evt.event_name}` : `#${filters.eventId}`,
    });
  }
  if (filters.passengerId) {
    const pax = passengers.find((p) => Number(p.id) === Number(filters.passengerId));
    pairs.push({
      label: 'Passenger',
      value: pax ? `${pax.passenger_code} - ${pax.full_name}` : `#${filters.passengerId}`,
    });
  }
  if (filters.budgetType) {
    pairs.push({
      label: 'Budget Type',
      value: filters.budgetType === 'EVENT' ? 'Event Budgets' : 'Individual Budgets',
    });
  }
  if (filters.category) pairs.push({ label: 'Expense Category', value: filters.category });
  if (filters.airline) {
    pairs.push({ label: 'Airline', value: formatCatBoostLabel(filters.airline) });
  }
  if (filters.travelClass) pairs.push({ label: 'Travel Class', value: filters.travelClass });

  if (pairs.length === 0) {
    pairs.push({ label: 'Scope', value: 'All Recorded Data (No Filters Applied)' });
  }
  return pairs;
}

function getFilteredEvents(events = [], filters = {}) {
  return events.filter((evt) => {
    if (filters.eventId && Number(evt.id) !== Number(filters.eventId)) return false;
    if (!matchesTimeFilters(evt.departure_date, filters)) return false;
    if (filters.passengerId) {
      const targetPax = Number(filters.passengerId);
      const assignedList = Array.isArray(evt.passengers) ? evt.passengers : [];
      if (!assignedList.some((p) => Number(p.id) === targetPax)) return false;
    }
    return true;
  });
}

function getFilteredPassengers(passengers = [], filters = {}) {
  return passengers.filter((pax) => {
    if (filters.passengerId && Number(pax.id) !== Number(filters.passengerId)) return false;
    if (filters.airline && !matchesAirlineFilter(pax.preferred_airline, filters.airline)) {
      return false;
    }
    if (filters.travelClass && !matchesClassFilter(pax.preferred_class, filters.travelClass)) {
      return false;
    }
    if (filters.eventId) {
      const targetEvt = Number(filters.eventId);
      const assignedEvts = Array.isArray(pax.assigned_events) ? pax.assigned_events : [];
      if (!assignedEvts.some((ev) => Number(ev.id) === targetEvt)) return false;
    }
    return true;
  });
}

function getFilteredBudgets(budgets = [], filters = {}) {
  return budgets.filter((b) => {
    if (filters.budgetType && b.budget_type !== filters.budgetType) return false;
    if (filters.eventId && Number(b.event_id) !== Number(filters.eventId)) return false;
    if (filters.passengerId) {
      if (b.budget_type !== 'INDIVIDUAL' || Number(b.passenger_id) !== Number(filters.passengerId)) {
        return false;
      }
    }
    if (!matchesTimeFilters(b.created_at, filters)) return false;
    return true;
  });
}

function getFilteredExpenses(expenses = [], budgets = [], filters = {}) {
  const budgetById = new Map();
  budgets.forEach((b) => budgetById.set(Number(b.id), b));

  return expenses.filter((exp) => {
    const linkedBudget = exp.budget_id ? budgetById.get(Number(exp.budget_id)) : null;
    if (filters.budgetType && (!linkedBudget || linkedBudget.budget_type !== filters.budgetType)) {
      return false;
    }
    if (filters.eventId) {
      const targetEvt = Number(filters.eventId);
      const directMatch = Number(exp.event_id) === targetEvt;
      const budgetMatch = linkedBudget && Number(linkedBudget.event_id) === targetEvt;
      if (!directMatch && !budgetMatch) return false;
    }
    if (filters.passengerId) {
      const targetPax = Number(filters.passengerId);
      const directMatch = Number(exp.passenger_id) === targetPax;
      const indivMatch =
        linkedBudget &&
        linkedBudget.budget_type === 'INDIVIDUAL' &&
        Number(linkedBudget.passenger_id) === targetPax;
      if (!directMatch && !indivMatch) return false;
    }
    if (filters.category && String(exp.category || '') !== filters.category) return false;
    if (!matchesTimeFilters(exp.expense_date, filters)) return false;
    return true;
  });
}

function getFilteredPredictions(predictions = [], filters = {}) {
  return predictions.filter((pred) => {
    if (!matchesAirlineFilter(pred.airline, filters.airline)) return false;
    if (!matchesClassFilter(pred.travel_class, filters.travelClass)) return false;
    const dateBasis = pred.departure_date || pred.prediction_date;
    if (!matchesTimeFilters(dateBasis, filters)) return false;
    return true;
  });
}

function isUpcomingEvent(evt, todayIso) {
  const status = normalizeDisplayStatus(evt.status);
  if (status === 'Completed' || status === 'Cancelled') return false;
  const depIso = String(evt.departure_date || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(depIso)) {
    return depIso >= todayIso || status === 'Ongoing' || status === 'Planned' || status === 'Confirmed';
  }
  return true;
}

/**
 * Generates a structured, previewable, export-ready report dataset strictly from real data.
 */
export function buildReportDocument(reportId, rawData = {}, filters = {}) {
  const {
    events = [],
    passengers = [],
    budgets = [],
    expenses = [],
    predictions = [],
  } = rawData;

  const meta = REPORT_CATALOG.find((r) => r.id === reportId) || REPORT_CATALOG[0];
  const todayIso = getLocalTodayIso();
  const generatedAtIso = new Date().toISOString();
  const appliedFilterSummary = describeReportFilters(filters, { events, passengers });
  const appliedFilterPairs = buildFilterPairs(filters, { events, passengers });

  // Phase 10 consistent financial analytics snapshot
  const phase10Snapshot = computeFinancialAnalyticsSnapshot(
    { budgets, expenses, events, passengers },
    filters
  );

  const filteredEvents = getFilteredEvents(events, filters);
  const filteredPassengers = getFilteredPassengers(passengers, filters);
  const filteredBudgets = getFilteredBudgets(budgets, filters);
  const filteredExpenses = getFilteredExpenses(expenses, budgets, filters);
  const filteredPredictions = getFilteredPredictions(predictions, filters);

  let columns = [];
  let rows = [];
  let summaryMetrics = [];
  let disclaimer = '';

  const finalize = () => ({
    reportId: meta.id,
    categoryId: meta.categoryId,
    title: meta.title,
    subtitle: meta.description,
    disclaimer,
    generatedAtIso,
    generatedAtDisplay: `${generatedAtIso.replace('T', ' ').slice(0, 19)} UTC`,
    appliedFilterSummary,
    appliedFilterPairs,
    summaryMetrics,
    columns,
    rows,
    recordCount: rows.length,
    isEmpty: rows.length === 0,
  });

  // 1. EXECUTIVE SUMMARY REPORT
  if (meta.id === 'exec_summary') {
    const upcomingCount = filteredEvents.filter((ev) => isUpcomingEvent(ev, todayIso)).length;
    const utilLabel =
      phase10Snapshot.overview.overallUtilizationPct === null
        ? 'Zero Cap'
        : `${phase10Snapshot.overview.overallUtilizationPct}%`;

    const hasAnyExecRecords =
      filteredEvents.length > 0 ||
      filteredPassengers.length > 0 ||
      phase10Snapshot.overview.totalBudgetsCount > 0 ||
      phase10Snapshot.overview.totalExpenseRecordsCount > 0 ||
      filteredPredictions.length > 0;

    if (filteredPredictions.length > 0) {
      disclaimer = AI_FARE_DISCLAIMER;
    }

    summaryMetrics = [
      { label: 'Total Events', value: String(filteredEvents.length) },
      { label: 'Total Passengers', value: String(filteredPassengers.length) },
      { label: 'Upcoming Events', value: String(upcomingCount) },
      {
        label: 'Total Allocated Budget',
        value: formatINRCurrency(phase10Snapshot.overview.totalAllocatedBudget),
      },
      {
        label: 'Total Actual Expenses',
        value: formatINRCurrency(phase10Snapshot.overview.totalActualExpenses),
      },
      {
        label: 'Remaining Budget',
        value: formatINRCurrency(phase10Snapshot.overview.totalRemainingBudget),
      },
      { label: 'Budget Utilization', value: utilLabel },
      { label: 'Saved AI Predictions', value: String(filteredPredictions.length) },
    ];

    columns = [
      { key: 'metric_group', label: 'Section', align: 'left', excelWidth: 20 },
      { key: 'metric_name', label: 'Key Metric', align: 'left', excelWidth: 32 },
      { key: 'metric_value', label: 'Verified Value', align: 'right', excelWidth: 22 },
      { key: 'notes', label: 'Context', align: 'left', excelWidth: 44 },
    ];

    rows = hasAnyExecRecords
      ? [
          {
            metric_group: 'Operations',
            metric_name: 'Total Events',
            metric_value: filteredEvents.length,
            notes: `${upcomingCount} upcoming active itinerary(s)`,
          },
          {
            metric_group: 'Operations',
            metric_name: 'Total Passengers',
            metric_value: filteredPassengers.length,
            notes: 'Unique registered travellers matching filters',
          },
          {
            metric_group: 'Financials',
            metric_name: 'Total Allocated Budget (INR)',
            metric_value: formatINRCurrency(phase10Snapshot.overview.totalAllocatedBudget),
            notes: `${phase10Snapshot.overview.totalBudgetsCount} scoped budget record(s)`,
          },
          {
            metric_group: 'Financials',
            metric_name: 'Total Expenses (INR)',
            metric_value: formatINRCurrency(phase10Snapshot.overview.totalActualExpenses),
            notes: `${phase10Snapshot.overview.totalExpenseRecordsCount} filtered expense record(s)`,
          },
          {
            metric_group: 'Financials',
            metric_name: 'Remaining Budget (INR)',
            metric_value: formatINRCurrency(phase10Snapshot.overview.totalRemainingBudget),
            notes:
              phase10Snapshot.overview.totalRemainingBudget < 0
                ? 'Allocated cap exceeded'
                : 'Available allocation balance',
          },
          {
            metric_group: 'Financials',
            metric_name: 'Overall Budget Utilization',
            metric_value: utilLabel,
            notes: 'Ratio of filtered expenses to allocated budgets',
          },
          {
            metric_group: 'Fare Intelligence',
            metric_name: 'Saved AI Fare Predictions',
            metric_value: filteredPredictions.length,
            notes:
              filteredPredictions.length > 0
                ? AI_FARE_DISCLAIMER
                : 'No saved fare estimates matching filters',
          },
        ]
      : [];

    return finalize();
  }

  // 2. EVENT REPORTS
  if (meta.categoryId === 'events') {
    if (meta.id === 'evt_passenger_lists') {
      columns = [
        { key: 'event_code', label: 'Event ID', align: 'left', excelWidth: 14 },
        { key: 'event_name', label: 'Event Name', align: 'left', excelWidth: 26 },
        { key: 'route', label: 'Travel Route', align: 'left', excelWidth: 24 },
        { key: 'departure_date', label: 'Departure', align: 'left', excelWidth: 14 },
        { key: 'passenger_code', label: 'Passenger ID', align: 'left', excelWidth: 14 },
        { key: 'passenger_name', label: 'Passenger Name', align: 'left', excelWidth: 24 },
        { key: 'email', label: 'Email', align: 'left', excelWidth: 26 },
        { key: 'preferences', label: 'Preferences', align: 'left', excelWidth: 22 },
      ];

      const manifestRows = [];
      const uniquePassengerIds = new Set();

      filteredEvents.forEach((evt) => {
        const assigned = Array.isArray(evt.passengers) ? evt.passengers : [];
        assigned.forEach((pax) => {
          if (filters.passengerId && Number(pax.id) !== Number(filters.passengerId)) return;
          uniquePassengerIds.add(Number(pax.id));
          manifestRows.push({
            event_code: evt.event_code,
            event_name: evt.event_name,
            route: `${evt.source_city} → ${evt.destination_city}`,
            departure_date: formatDateText(evt.departure_date),
            passenger_code: pax.passenger_code,
            passenger_name: pax.full_name,
            email: pax.email || '—',
            preferences:
              [
                pax.preferred_airline ? formatCatBoostLabel(pax.preferred_airline) : null,
                pax.preferred_class,
              ]
                .filter(Boolean)
                .join(' · ') || '—',
          });
        });
      });

      rows = manifestRows;
      summaryMetrics = [
        { label: 'Events Listed', value: String(new Set(rows.map((r) => r.event_code)).size) },
        { label: 'Manifest Assignments', value: String(rows.length) },
        { label: 'Unique Passengers', value: String(uniquePassengerIds.size) },
      ];
      return finalize();
    }

    if (meta.id === 'evt_financial_summary') {
      const perfRows = phase10Snapshot.eventPerformance;
      const totalAlloc = round2(perfRows.reduce((s, r) => s + r.allocatedBudget, 0));
      const totalExp = round2(perfRows.reduce((s, r) => s + r.actualExpenses, 0));
      const totalRem = round2(totalAlloc - totalExp);

      columns = [
        { key: 'event_code', label: 'Event ID', align: 'left', excelWidth: 14 },
        { key: 'event_name', label: 'Event Name', align: 'left', excelWidth: 26 },
        { key: 'travel_type', label: 'Travel Type', align: 'left', excelWidth: 14 },
        { key: 'passengers', label: 'Passengers', align: 'right', excelWidth: 12 },
        { key: 'allocated_budget', label: 'Allocated Budget (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'actual_expenses', label: 'Actual Expenses (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'remaining_balance', label: 'Remaining Balance (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
        { key: 'status', label: 'Budget Status', align: 'left', excelWidth: 16 },
      ];

      rows = perfRows.map((r) => ({
        event_code: r.eventCode,
        event_name: r.eventName,
        travel_type: r.travelType,
        passengers: r.passengerCount,
        allocated_budget: r.allocatedBudget,
        actual_expenses: r.actualExpenses,
        remaining_balance: r.remainingBalance,
        utilization: r.utilizationPct === null ? 'Zero Cap' : `${r.utilizationPct}%`,
        status: r.status,
      }));

      summaryMetrics = [
        { label: 'Events Covered', value: String(rows.length) },
        { label: 'Total Allocated', value: formatINRCurrency(totalAlloc) },
        { label: 'Total Actual Spend', value: formatINRCurrency(totalExp) },
        { label: 'Net Remaining', value: formatINRCurrency(totalRem) },
      ];
      return finalize();
    }

    let cohortEvents = filteredEvents;
    if (meta.id === 'evt_individual') {
      cohortEvents = filters.eventId
        ? filteredEvents
        : filteredEvents.filter((e) => e.travel_type === 'INDIVIDUAL');
    } else if (meta.id === 'evt_upcoming') {
      cohortEvents = filteredEvents.filter((e) => isUpcomingEvent(e, todayIso));
    } else if (meta.id === 'evt_completed') {
      cohortEvents = filteredEvents.filter(
        (e) => normalizeDisplayStatus(e.status) === 'Completed'
      );
    } else if (meta.id === 'evt_cancelled') {
      cohortEvents = filteredEvents.filter(
        (e) => normalizeDisplayStatus(e.status) === 'Cancelled'
      );
    }

    const evtPerfById = new Map(phase10Snapshot.eventPerformance.map((p) => [p.id, p]));
    let totalAlloc = 0;
    let totalExp = 0;

    rows = cohortEvents.map((evt) => {
      const perf = evtPerfById.get(Number(evt.id));
      const alloc = perf ? perf.allocatedBudget : Number(evt.financial_summary?.allocated_budget || 0);
      const exp = perf ? perf.actualExpenses : Number(evt.financial_summary?.total_expenses || 0);
      const rem = round2(alloc - exp);
      const paxCount =
        Number(evt.assigned_passengers_count) > 0
          ? Number(evt.assigned_passengers_count)
          : Number(evt.passenger_count || 0);
      totalAlloc = round2(totalAlloc + alloc);
      totalExp = round2(totalExp + exp);

      return {
        event_code: evt.event_code,
        event_name: evt.event_name,
        event_type: evt.event_type,
        travel_type: evt.travel_type,
        route: `${evt.source_city} → ${evt.destination_city}`,
        departure_date: formatDateText(evt.departure_date),
        return_date: evt.return_date ? formatDateText(evt.return_date) : 'One-way',
        status: normalizeDisplayStatus(evt.status),
        passenger_count: paxCount,
        organizer: evt.organizer_name || (evt.travel_type === 'INDIVIDUAL' ? 'Self' : '—'),
        allocated_budget: alloc,
        actual_expenses: exp,
        remaining_balance: rem,
      };
    });

    columns = [
      { key: 'event_code', label: 'Event ID', align: 'left', excelWidth: 14 },
      { key: 'event_name', label: 'Event Name', align: 'left', excelWidth: 26 },
      { key: 'event_type', label: 'Type', align: 'left', excelWidth: 14 },
      { key: 'travel_type', label: 'Travel Mode', align: 'left', excelWidth: 13 },
      { key: 'route', label: 'Travel Route', align: 'left', excelWidth: 24 },
      { key: 'departure_date', label: 'Departure', align: 'left', excelWidth: 14 },
      { key: 'return_date', label: 'Return', align: 'left', excelWidth: 14 },
      { key: 'status', label: 'Status', align: 'left', excelWidth: 13 },
      { key: 'passenger_count', label: 'Passengers', align: 'right', excelWidth: 12 },
      { key: 'allocated_budget', label: 'Allocated (INR)', align: 'right', format: 'currency', excelWidth: 18 },
      { key: 'actual_expenses', label: 'Expenses (INR)', align: 'right', format: 'currency', excelWidth: 18 },
      { key: 'remaining_balance', label: 'Remaining (INR)', align: 'right', format: 'currency', excelWidth: 18 },
    ];

    summaryMetrics = [
      { label: 'Total Events', value: String(rows.length) },
      { label: 'Total Allocated', value: formatINRCurrency(totalAlloc) },
      { label: 'Total Expenses', value: formatINRCurrency(totalExp) },
      { label: 'Net Remaining', value: formatINRCurrency(round2(totalAlloc - totalExp)) },
    ];
    return finalize();
  }

  // 3. PASSENGER REPORTS (strictly deduplicated passengers across multi-event participation)
  if (meta.categoryId === 'passengers') {
    if (meta.id === 'pax_financial_summary') {
      const paxPerf = phase10Snapshot.passengerPerformance;
      const totalIndivCap = round2(paxPerf.reduce((s, r) => s + r.individualBudget, 0));
      const totalPaxExp = round2(paxPerf.reduce((s, r) => s + r.actualExpenses, 0));

      columns = [
        { key: 'passenger_code', label: 'Passenger ID', align: 'left', excelWidth: 14 },
        { key: 'passenger_name', label: 'Passenger Name', align: 'left', excelWidth: 24 },
        { key: 'email', label: 'Email', align: 'left', excelWidth: 26 },
        { key: 'associated_events', label: 'Associated Events', align: 'right', excelWidth: 16 },
        { key: 'individual_budget', label: 'Individual Budget (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'actual_expenses', label: 'Actual Expenses (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'remaining_balance', label: 'Remaining Balance (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
      ];

      rows = paxPerf.map((p) => ({
        passenger_code: p.passengerCode,
        passenger_name: p.passengerName,
        email: p.email || '—',
        associated_events: p.associatedEventsCount,
        individual_budget: p.individualBudget,
        actual_expenses: p.actualExpenses,
        remaining_balance: p.remainingBalance,
        utilization: p.utilizationPct === null ? 'Zero Cap' : `${p.utilizationPct}%`,
      }));

      summaryMetrics = [
        { label: 'Unique Passengers', value: String(rows.length) },
        { label: 'Total Individual Caps', value: formatINRCurrency(totalIndivCap) },
        { label: 'Passenger-Attributed Spend', value: formatINRCurrency(totalPaxExp) },
        {
          label: 'Net Individual Balance',
          value: formatINRCurrency(round2(totalIndivCap - totalPaxExp)),
        },
      ];
      return finalize();
    }

    if (meta.id === 'pax_event_history' || meta.id === 'pax_travel_history') {
      const historyRows = [];
      const seenPairs = new Set();
      const uniquePax = new Set();

      filteredPassengers.forEach((pax) => {
        const assignedEvts = Array.isArray(pax.assigned_events) ? pax.assigned_events : [];
        assignedEvts.forEach((ev) => {
          if (filters.eventId && Number(ev.id) !== Number(filters.eventId)) return;
          if (!matchesTimeFilters(ev.departure_date, filters)) return;
          const pairKey = `${pax.id}-${ev.id}`;
          if (seenPairs.has(pairKey)) return;
          seenPairs.add(pairKey);
          uniquePax.add(Number(pax.id));

          historyRows.push({
            passenger_code: pax.passenger_code,
            passenger_name: pax.full_name,
            event_code: ev.event_code,
            event_name: ev.event_name,
            travel_type: ev.travel_type,
            route: `${ev.source_city} → ${ev.destination_city}`,
            departure_date: formatDateText(ev.departure_date),
            return_date: ev.return_date ? formatDateText(ev.return_date) : 'One-way',
            status: normalizeDisplayStatus(ev.status),
            preferences:
              [
                pax.preferred_airline ? formatCatBoostLabel(pax.preferred_airline) : null,
                pax.preferred_class,
              ]
                .filter(Boolean)
                .join(' · ') || '—',
          });
        });
      });

      columns = [
        { key: 'passenger_code', label: 'Passenger ID', align: 'left', excelWidth: 14 },
        { key: 'passenger_name', label: 'Passenger Name', align: 'left', excelWidth: 24 },
        { key: 'event_code', label: 'Event ID', align: 'left', excelWidth: 14 },
        { key: 'event_name', label: 'Event Name', align: 'left', excelWidth: 24 },
        { key: 'travel_type', label: 'Travel Mode', align: 'left', excelWidth: 14 },
        { key: 'route', label: 'Route', align: 'left', excelWidth: 24 },
        { key: 'departure_date', label: 'Departure', align: 'left', excelWidth: 14 },
        { key: 'return_date', label: 'Return', align: 'left', excelWidth: 14 },
        { key: 'status', label: 'Event Status', align: 'left', excelWidth: 13 },
        ...(meta.id === 'pax_travel_history'
          ? [{ key: 'preferences', label: 'Airline / Class Pref', align: 'left', excelWidth: 22 }]
          : []),
      ];

      rows = historyRows;
      summaryMetrics = [
        { label: 'Unique Passengers', value: String(uniquePax.size) },
        { label: 'Trip / Event Records', value: String(rows.length) },
        {
          label: 'Distinct Events',
          value: String(new Set(rows.map((r) => r.event_code)).size),
        },
      ];
      return finalize();
    }

    // pax_directory or pax_individual_profiles (guaranteed 1 row per unique passenger)
    const uniquePaxMap = new Map();
    filteredPassengers.forEach((p) => {
      if (!uniquePaxMap.has(Number(p.id))) uniquePaxMap.set(Number(p.id), p);
    });
    const dedupedPax = Array.from(uniquePaxMap.values());

    columns = [
      { key: 'passenger_code', label: 'Passenger ID', align: 'left', excelWidth: 14 },
      { key: 'full_name', label: 'Full Name', align: 'left', excelWidth: 24 },
      { key: 'email', label: 'Email', align: 'left', excelWidth: 26 },
      { key: 'phone', label: 'Phone', align: 'left', excelWidth: 16 },
      { key: 'gender', label: 'Gender', align: 'left', excelWidth: 12 },
      ...(meta.id === 'pax_individual_profiles'
        ? [{ key: 'dob', label: 'Date of Birth', align: 'left', excelWidth: 14 }]
        : []),
      { key: 'preferred_airline', label: 'Preferred Airline', align: 'left', excelWidth: 18 },
      { key: 'preferred_class', label: 'Preferred Class', align: 'left', excelWidth: 16 },
      { key: 'assigned_events_count', label: 'Assigned Events', align: 'right', excelWidth: 15 },
      { key: 'individual_budget', label: 'Indiv. Budget (INR)', align: 'right', format: 'currency', excelWidth: 20 },
      { key: 'total_expenses', label: 'Recorded Spend (INR)', align: 'right', format: 'currency', excelWidth: 20 },
    ];

    rows = dedupedPax.map((p) => ({
      passenger_code: p.passenger_code,
      full_name: p.full_name,
      email: p.email || '—',
      phone: p.phone || '—',
      gender: p.gender || '—',
      dob: p.date_of_birth ? formatDateText(p.date_of_birth) : '—',
      preferred_airline: p.preferred_airline ? formatCatBoostLabel(p.preferred_airline) : '—',
      preferred_class: p.preferred_class || '—',
      assigned_events_count: Number(p.assigned_events_count || 0),
      individual_budget: round2(p.financial_summary?.individual_budget || 0),
      total_expenses: round2(p.financial_summary?.total_expenses || 0),
    }));

    const assignedTotal = dedupedPax.filter((p) => Number(p.assigned_events_count || 0) > 0).length;
    summaryMetrics = [
      { label: 'Unique Passengers', value: String(rows.length) },
      { label: 'Assigned to Events', value: String(assignedTotal) },
      { label: 'Unassigned', value: String(rows.length - assignedTotal) },
    ];
    return finalize();
  }

  // 4. BUDGET REPORTS
  if (meta.categoryId === 'budgets') {
    let scoped = filteredBudgets.map((b) => {
      const m = calculateBudgetMetrics(b);
      const owner =
        b.budget_type === 'EVENT'
          ? b.event_name
            ? `${b.event_code} · ${b.event_name}`
            : 'Event'
          : b.passenger_name
          ? `${b.passenger_code} · ${b.passenger_name}`
          : 'Passenger';
      return { raw: b, metrics: m, owner };
    });

    if (meta.id === 'bdg_event') {
      scoped = scoped.filter((item) => item.raw.budget_type === 'EVENT');
    } else if (meta.id === 'bdg_passenger') {
      scoped = scoped.filter((item) => item.raw.budget_type === 'INDIVIDUAL');
    } else if (meta.id === 'bdg_overspent') {
      scoped = scoped.filter((item) => item.metrics.isOverspent);
    } else if (meta.id === 'bdg_utilization') {
      scoped = [...scoped].sort(
        (a, b) => (b.metrics.utilizationPct ?? -1) - (a.metrics.utilizationPct ?? -1)
      );
    }

    const totalAlloc = round2(scoped.reduce((s, r) => s + r.metrics.allocated, 0));
    const totalSpent = round2(scoped.reduce((s, r) => s + r.metrics.actualExpenses, 0));
    const totalRem = round2(totalAlloc - totalSpent);
    const overspentCount = scoped.filter((r) => r.metrics.isOverspent).length;

    columns = [
      { key: 'budget_code', label: 'Budget ID', align: 'left', excelWidth: 14 },
      { key: 'budget_name', label: 'Budget Name', align: 'left', excelWidth: 26 },
      { key: 'budget_type', label: 'Type', align: 'left', excelWidth: 14 },
      { key: 'owner', label: 'Associated Entity', align: 'left', excelWidth: 28 },
      ...(meta.id === 'bdg_individual_details'
        ? [{ key: 'created_at', label: 'Created Date', align: 'left', excelWidth: 14 }]
        : []),
      { key: 'allocated', label: 'Allocated (INR)', align: 'right', format: 'currency', excelWidth: 18 },
      { key: 'actual_expenses', label: 'Actual Expenses (INR)', align: 'right', format: 'currency', excelWidth: 20 },
      { key: 'remaining_balance', label: 'Remaining Balance (INR)', align: 'right', format: 'currency', excelWidth: 22 },
      { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
      { key: 'status', label: 'Status', align: 'left', excelWidth: 16 },
    ];

    rows = scoped.map(({ raw, metrics, owner }) => ({
      budget_code: raw.budget_code || formatBudgetCode(raw.id),
      budget_name: raw.budget_name,
      budget_type: raw.budget_type === 'EVENT' ? 'Event' : 'Individual',
      owner,
      created_at: formatDateText(raw.created_at),
      allocated: metrics.allocated,
      actual_expenses: metrics.actualExpenses,
      remaining_balance: metrics.remainingBalance,
      utilization: metrics.utilizationPct === null ? 'Zero Cap' : `${metrics.utilizationPct}%`,
      status: metrics.status,
    }));

    summaryMetrics = [
      { label: 'Budgets Included', value: String(rows.length) },
      { label: 'Total Allocated', value: formatINRCurrency(totalAlloc) },
      { label: 'Total Expenses', value: formatINRCurrency(totalSpent) },
      { label: 'Remaining Balance', value: formatINRCurrency(totalRem) },
      { label: 'Overspent Budgets', value: String(overspentCount) },
    ];
    return finalize();
  }

  // 5. EXPENSE REPORTS
  if (meta.categoryId === 'expenses') {
    const totalSpend = round2(filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0));

    if (meta.id === 'exp_register') {
      columns = [
        { key: 'expense_code', label: 'Expense ID', align: 'left', excelWidth: 14 },
        { key: 'expense_date', label: 'Date', align: 'left', excelWidth: 14 },
        { key: 'category', label: 'Category', align: 'left', excelWidth: 18 },
        { key: 'description', label: 'Description', align: 'left', excelWidth: 32 },
        { key: 'amount', label: 'Amount (INR)', align: 'right', format: 'currency', excelWidth: 18 },
        { key: 'budget', label: 'Budget', align: 'left', excelWidth: 24 },
        { key: 'event', label: 'Event', align: 'left', excelWidth: 24 },
        { key: 'passenger', label: 'Passenger', align: 'left', excelWidth: 24 },
      ];

      rows = filteredExpenses.map((e) => ({
        expense_code: e.expense_code || formatExpenseCode(e.id),
        expense_date: formatDateText(e.expense_date),
        category: e.category,
        description: e.description,
        amount: round2(e.amount),
        budget: e.budget_name || 'Unlinked',
        event: e.event_name ? `${e.event_code ? `${e.event_code} · ` : ''}${e.event_name}` : 'Unlinked',
        passenger: e.passenger_name
          ? `${e.passenger_code ? `${e.passenger_code} · ` : ''}${e.passenger_name}`
          : 'Unlinked',
      }));

      summaryMetrics = [
        { label: 'Expense Records', value: String(rows.length) },
        { label: 'Total Expenditure', value: formatINRCurrency(totalSpend) },
        {
          label: 'Average Expense',
          value: formatINRCurrency(rows.length > 0 ? round2(totalSpend / rows.length) : 0),
        },
      ];
      return finalize();
    }

    if (meta.id === 'exp_category') {
      const catMap = new Map();
      filteredExpenses.forEach((e) => {
        const key = String(e.category || 'Other');
        const prev = catMap.get(key) || { category: key, count: 0, total: 0 };
        prev.count += 1;
        prev.total += Number(e.amount) || 0;
        catMap.set(key, prev);
      });

      columns = [
        { key: 'category', label: 'Expense Category', align: 'left', excelWidth: 24 },
        { key: 'records', label: 'Transactions', align: 'right', excelWidth: 14 },
        { key: 'total', label: 'Total Spend (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'share_pct', label: 'Share %', align: 'right', excelWidth: 14 },
      ];

      rows = Array.from(catMap.values())
        .map((c) => {
          const total = round2(c.total);
          return {
            category: c.category,
            records: c.count,
            total,
            share_pct: totalSpend > 0 ? `${round1((total / totalSpend) * 100)}%` : '0%',
          };
        })
        .sort((a, b) => b.total - a.total);

      summaryMetrics = [
        { label: 'Categories Active', value: String(rows.length) },
        { label: 'Total Transactions', value: String(filteredExpenses.length) },
        { label: 'Total Spend', value: formatINRCurrency(totalSpend) },
      ];
      return finalize();
    }

    if (meta.id === 'exp_monthly') {
      const mMap = new Map();
      filteredExpenses.forEach((e) => {
        const key = String(e.expense_date || '').slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(key)) return;
        const prev = mMap.get(key) || { month: key, count: 0, total: 0 };
        prev.count += 1;
        prev.total += Number(e.amount) || 0;
        mMap.set(key, prev);
      });

      columns = [
        { key: 'month_label', label: 'Month', align: 'left', excelWidth: 16 },
        { key: 'records', label: 'Transactions', align: 'right', excelWidth: 14 },
        { key: 'total', label: 'Monthly Expenses (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'share_pct', label: 'Share %', align: 'right', excelWidth: 14 },
      ];

      rows = Array.from(mMap.values())
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((m) => {
          const [y, mm] = m.month.split('-').map(Number);
          const total = round2(m.total);
          return {
            month_label: new Date(Date.UTC(y, mm - 1, 1)).toLocaleDateString('en-IN', {
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            }),
            records: m.count,
            total,
            share_pct: totalSpend > 0 ? `${round1((total / totalSpend) * 100)}%` : '0%',
          };
        });

      summaryMetrics = [
        { label: 'Active Months', value: String(rows.length) },
        { label: 'Total Spend', value: formatINRCurrency(totalSpend) },
      ];
      return finalize();
    }

    if (meta.id === 'exp_event') {
      const budgetById = new Map(budgets.map((b) => [Number(b.id), b]));
      const evMap = new Map();
      filteredExpenses.forEach((e) => {
        const linkedBdg = e.budget_id ? budgetById.get(Number(e.budget_id)) : null;
        const evId = e.event_id ? Number(e.event_id) : linkedBdg?.event_id ? Number(linkedBdg.event_id) : null;
        if (!evId) return;
        const evtObj = events.find((ev) => Number(ev.id) === evId);
        const label = evtObj ? `${evtObj.event_code} · ${evtObj.event_name}` : e.event_name || `Event #${evId}`;
        const prev = evMap.get(evId) || { entity: label, count: 0, total: 0 };
        prev.count += 1;
        prev.total += Number(e.amount) || 0;
        evMap.set(evId, prev);
      });

      columns = [
        { key: 'entity', label: 'Event', align: 'left', excelWidth: 32 },
        { key: 'records', label: 'Transactions', align: 'right', excelWidth: 14 },
        { key: 'total', label: 'Total Expenses (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'share_pct', label: 'Share of Filtered Spend', align: 'right', excelWidth: 20 },
      ];

      rows = Array.from(evMap.values())
        .map((r) => {
          const total = round2(r.total);
          return {
            entity: r.entity,
            records: r.count,
            total,
            share_pct: totalSpend > 0 ? `${round1((total / totalSpend) * 100)}%` : '0%',
          };
        })
        .sort((a, b) => b.total - a.total);

      summaryMetrics = [
        { label: 'Events with Expenses', value: String(rows.length) },
        { label: 'Event-Linked Spend', value: formatINRCurrency(round2(rows.reduce((s, r) => s + r.total, 0))) },
      ];
      return finalize();
    }

    if (meta.id === 'exp_passenger') {
      const budgetById = new Map(budgets.map((b) => [Number(b.id), b]));
      const paxMap = new Map();
      filteredExpenses.forEach((e) => {
        const linkedBdg = e.budget_id ? budgetById.get(Number(e.budget_id)) : null;
        const paxId = e.passenger_id
          ? Number(e.passenger_id)
          : linkedBdg?.budget_type === 'INDIVIDUAL' && linkedBdg.passenger_id
          ? Number(linkedBdg.passenger_id)
          : null;
        if (!paxId) return;
        const paxObj = passengers.find((p) => Number(p.id) === paxId);
        const label = paxObj ? `${paxObj.passenger_code} · ${paxObj.full_name}` : e.passenger_name || `Passenger #${paxId}`;
        const prev = paxMap.get(paxId) || { entity: label, count: 0, total: 0 };
        prev.count += 1;
        prev.total += Number(e.amount) || 0;
        paxMap.set(paxId, prev);
      });

      columns = [
        { key: 'entity', label: 'Passenger', align: 'left', excelWidth: 32 },
        { key: 'records', label: 'Transactions', align: 'right', excelWidth: 14 },
        { key: 'total', label: 'Total Expenses (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'share_pct', label: 'Share of Filtered Spend', align: 'right', excelWidth: 20 },
      ];

      rows = Array.from(paxMap.values())
        .map((r) => {
          const total = round2(r.total);
          return {
            entity: r.entity,
            records: r.count,
            total,
            share_pct: totalSpend > 0 ? `${round1((total / totalSpend) * 100)}%` : '0%',
          };
        })
        .sort((a, b) => b.total - a.total);

      summaryMetrics = [
        { label: 'Passengers with Direct Spend', value: String(rows.length) },
        {
          label: 'Passenger-Attributed Total',
          value: formatINRCurrency(round2(rows.reduce((s, r) => s + r.total, 0))),
        },
      ];
      return finalize();
    }

    // exp_budget
    const bdgMap = new Map();
    filteredExpenses.forEach((e) => {
      if (!e.budget_id) return;
      const bid = Number(e.budget_id);
      const bdgObj = budgets.find((b) => Number(b.id) === bid);
      const label = bdgObj ? `${formatBudgetCode(bdgObj.id)} · ${bdgObj.budget_name}` : e.budget_name || `Budget #${bid}`;
      const cap = Number(bdgObj?.allocated_amount || 0);
      const btype = bdgObj?.budget_type === 'EVENT' ? 'Event' : 'Individual';
      const prev = bdgMap.get(bid) || { entity: label, budget_type: btype, allocated: cap, count: 0, total: 0 };
      prev.count += 1;
      prev.total += Number(e.amount) || 0;
      bdgMap.set(bid, prev);
    });

    columns = [
      { key: 'entity', label: 'Budget', align: 'left', excelWidth: 30 },
      { key: 'budget_type', label: 'Type', align: 'left', excelWidth: 14 },
      { key: 'allocated', label: 'Allocated Cap (INR)', align: 'right', format: 'currency', excelWidth: 20 },
      { key: 'records', label: 'Transactions', align: 'right', excelWidth: 14 },
      { key: 'total', label: 'Filtered Spend (INR)', align: 'right', format: 'currency', excelWidth: 20 },
      { key: 'share_pct', label: 'Share of Spend', align: 'right', excelWidth: 16 },
    ];

    rows = Array.from(bdgMap.values())
      .map((r) => {
        const total = round2(r.total);
        return {
          entity: r.entity,
          budget_type: r.budget_type,
          allocated: round2(r.allocated),
          records: r.count,
          total,
          share_pct: totalSpend > 0 ? `${round1((total / totalSpend) * 100)}%` : '0%',
        };
      })
      .sort((a, b) => b.total - a.total);

    summaryMetrics = [
      { label: 'Budgets with Spend', value: String(rows.length) },
      {
        label: 'Budget-Linked Spend',
        value: formatINRCurrency(round2(rows.reduce((s, r) => s + r.total, 0))),
      },
    ];
    return finalize();
  }

  // 6. FINANCIAL REPORTS (strictly reusing Phase 10 computeFinancialAnalyticsSnapshot)
  if (meta.categoryId === 'financial') {
    const ov = phase10Snapshot.overview;

    if (meta.id === 'fin_overall') {
      const hasData = ov.totalBudgetsCount > 0 || ov.totalExpenseRecordsCount > 0;
      columns = [
        { key: 'item', label: 'Financial Metric', align: 'left', excelWidth: 32 },
        { key: 'amount_or_value', label: 'Verified Figure', align: 'right', excelWidth: 22 },
        { key: 'notes', label: 'Analytical Notes', align: 'left', excelWidth: 44 },
      ];
      rows = hasData
        ? [
            {
              item: 'Total Allocated Budget (INR)',
              amount_or_value: formatINRCurrency(ov.totalAllocatedBudget),
              notes: `${ov.totalBudgetsCount} active budget cap(s) in scope`,
            },
            {
              item: 'Total Actual Expenses (INR)',
              amount_or_value: formatINRCurrency(ov.totalActualExpenses),
              notes: `${ov.totalExpenseRecordsCount} expense record(s) matching period filters`,
            },
            {
              item: 'Total Remaining Budget (INR)',
              amount_or_value: formatINRCurrency(ov.totalRemainingBudget),
              notes:
                ov.totalRemainingBudget < 0
                  ? 'Spending exceeds scoped budget cap'
                  : 'Available balance in scope',
            },
            {
              item: 'Overall Budget Utilization',
              amount_or_value:
                ov.overallUtilizationPct === null ? 'Zero Cap' : `${ov.overallUtilizationPct}%`,
              notes: ov.timeFilterActive
                ? `Lifetime scope expenses: ${formatINRCurrency(ov.lifetimeExpensesForScope)}`
                : 'Lifetime utilization ratio',
            },
          ]
        : [];
      summaryMetrics = [
        { label: 'Total Allocated', value: formatINRCurrency(ov.totalAllocatedBudget) },
        { label: 'Total Actual Spend', value: formatINRCurrency(ov.totalActualExpenses) },
        { label: 'Remaining Budget', value: formatINRCurrency(ov.totalRemainingBudget) },
        {
          label: 'Utilization',
          value: ov.overallUtilizationPct === null ? 'Zero Cap' : `${ov.overallUtilizationPct}%`,
        },
      ];
      return finalize();
    }

    if (meta.id === 'fin_budget_vs_actual') {
      columns = [
        { key: 'budget_code', label: 'Budget ID', align: 'left', excelWidth: 14 },
        { key: 'budget_name', label: 'Budget Name', align: 'left', excelWidth: 26 },
        { key: 'budget_type', label: 'Type', align: 'left', excelWidth: 14 },
        { key: 'allocated', label: 'Allocated (INR)', align: 'right', format: 'currency', excelWidth: 18 },
        { key: 'actual', label: 'Actual (INR)', align: 'right', format: 'currency', excelWidth: 18 },
        { key: 'remaining', label: 'Remaining (INR)', align: 'right', format: 'currency', excelWidth: 18 },
        { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
        { key: 'status', label: 'Status', align: 'left', excelWidth: 16 },
      ];
      rows = phase10Snapshot.budgetComparisons.map((b) => ({
        budget_code: b.budget_code,
        budget_name: b.budget_name,
        budget_type: b.budget_type === 'EVENT' ? 'Event' : 'Individual',
        allocated: b.allocated,
        actual: b.actual,
        remaining: b.remaining,
        utilization: b.utilizationPct === null ? 'Zero Cap' : `${b.utilizationPct}%`,
        status: b.status,
      }));
      summaryMetrics = [
        { label: 'Budgets Analyzed', value: String(rows.length) },
        { label: 'Total Allocated', value: formatINRCurrency(ov.totalAllocatedBudget) },
        { label: 'Total Actual', value: formatINRCurrency(ov.totalActualExpenses) },
        { label: 'Remaining', value: formatINRCurrency(ov.totalRemainingBudget) },
      ];
      return finalize();
    }

    if (meta.id === 'fin_monthly') {
      columns = [
        { key: 'label', label: 'Month', align: 'left', excelWidth: 16 },
        { key: 'monthly_allocations', label: 'New Allocations (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'monthly_expenses', label: 'Monthly Expenses (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'expenses_count', label: 'Transactions', align: 'right', excelWidth: 14 },
        { key: 'cumulative_remaining', label: 'Cumulative Remaining', align: 'right', excelWidth: 22 },
        { key: 'mom_change', label: 'MoM Spend Change', align: 'right', excelWidth: 24 },
      ];
      rows = phase10Snapshot.monthlyTrends.map((m) => ({
        label: m.label,
        monthly_allocations: m.monthlyAllocations,
        monthly_expenses: m.monthlyExpenses,
        expenses_count: m.expensesCount,
        cumulative_remaining:
          m.cumulativeRemaining === null ? '—' : formatINRCurrency(m.cumulativeRemaining),
        mom_change:
          m.momChangeAmt === null
            ? 'Baseline'
            : `${m.momChangeAmt > 0 ? '+' : ''}${formatINRCurrency(m.momChangeAmt)} (${
                m.momChangePct > 0 ? `+${m.momChangePct}%` : `${m.momChangePct}%`
              })`,
      }));
      summaryMetrics = [
        { label: 'Months Tracked', value: String(rows.length) },
        { label: 'Period Spend', value: formatINRCurrency(ov.totalActualExpenses) },
        { label: 'Scoped Allocations', value: formatINRCurrency(ov.totalAllocatedBudget) },
      ];
      return finalize();
    }

    if (meta.id === 'fin_event') {
      columns = [
        { key: 'event_code', label: 'Event ID', align: 'left', excelWidth: 14 },
        { key: 'event_name', label: 'Event Name', align: 'left', excelWidth: 26 },
        { key: 'passenger_count', label: 'Passengers', align: 'right', excelWidth: 12 },
        { key: 'allocated', label: 'Allocated Budget (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'actual', label: 'Actual Expenses (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'remaining', label: 'Remaining Balance (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
        { key: 'status', label: 'Status', align: 'left', excelWidth: 16 },
      ];
      rows = phase10Snapshot.eventPerformance.map((e) => ({
        event_code: e.eventCode,
        event_name: e.eventName,
        passenger_count: e.passengerCount,
        allocated: e.allocatedBudget,
        actual: e.actualExpenses,
        remaining: e.remainingBalance,
        utilization: e.utilizationPct === null ? 'Zero Cap' : `${e.utilizationPct}%`,
        status: e.status,
      }));
      summaryMetrics = [
        { label: 'Events Evaluated', value: String(rows.length) },
        { label: 'Total Allocated', value: formatINRCurrency(ov.totalAllocatedBudget) },
        { label: 'Total Spend', value: formatINRCurrency(ov.totalActualExpenses) },
      ];
      return finalize();
    }

    if (meta.id === 'fin_passenger') {
      columns = [
        { key: 'passenger_code', label: 'Passenger ID', align: 'left', excelWidth: 14 },
        { key: 'passenger_name', label: 'Passenger Name', align: 'left', excelWidth: 24 },
        { key: 'associated_events', label: 'Events', align: 'right', excelWidth: 10 },
        { key: 'individual_budget', label: 'Individual Budget (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'actual_expenses', label: 'Actual Expenses (INR)', align: 'right', format: 'currency', excelWidth: 20 },
        { key: 'remaining_balance', label: 'Remaining Balance (INR)', align: 'right', format: 'currency', excelWidth: 22 },
        { key: 'utilization', label: 'Utilization', align: 'right', excelWidth: 14 },
      ];
      rows = phase10Snapshot.passengerPerformance.map((p) => ({
        passenger_code: p.passengerCode,
        passenger_name: p.passengerName,
        associated_events: p.associatedEventsCount,
        individual_budget: p.individualBudget,
        actual_expenses: p.actualExpenses,
        remaining_balance: p.remainingBalance,
        utilization: p.utilizationPct === null ? 'Zero Cap' : `${p.utilizationPct}%`,
      }));
      summaryMetrics = [
        { label: 'Passengers Evaluated', value: String(rows.length) },
        {
          label: 'Total Individual Caps',
          value: formatINRCurrency(
            round2(phase10Snapshot.passengerPerformance.reduce((s, r) => s + r.individualBudget, 0))
          ),
        },
        {
          label: 'Direct Spend',
          value: formatINRCurrency(
            round2(phase10Snapshot.passengerPerformance.reduce((s, r) => s + r.actualExpenses, 0))
          ),
        },
      ];
      return finalize();
    }

    // fin_category
    columns = [
      { key: 'category', label: 'Expense Category', align: 'left', excelWidth: 24 },
      { key: 'count', label: 'Transactions', align: 'right', excelWidth: 14 },
      { key: 'total', label: 'Actual Total (INR)', align: 'right', format: 'currency', excelWidth: 20 },
      { key: 'share_pct', label: 'Share %', align: 'right', excelWidth: 14 },
    ];
    rows = phase10Snapshot.byCategory.map((c) => ({
      category: c.category,
      count: c.count,
      total: c.total,
      share_pct: `${c.sharePct}%`,
    }));
    summaryMetrics = [
      { label: 'Categories', value: String(rows.length) },
      { label: 'Total Expenses', value: formatINRCurrency(ov.totalActualExpenses) },
      { label: 'Expense Records', value: String(ov.totalExpenseRecordsCount) },
    ];
    return finalize();
  }

  // 7. AI FARE PREDICTION REPORTS (strictly saved estimates, explicitly disclaimed)
  disclaimer = AI_FARE_DISCLAIMER;

  if (meta.id === 'pred_history') {
    columns = [
      { key: 'route', label: 'Route', align: 'left', excelWidth: 24 },
      { key: 'airline', label: 'Airline', align: 'left', excelWidth: 16 },
      { key: 'travel_class', label: 'Travel Class', align: 'left', excelWidth: 14 },
      { key: 'prediction_date', label: 'Prediction Date', align: 'left', excelWidth: 16 },
      { key: 'departure_date', label: 'Departure Date', align: 'left', excelWidth: 16 },
      { key: 'days_left', label: 'Days Ahead', align: 'right', excelWidth: 12 },
      { key: 'predicted_price', label: 'AI Predicted Fare (INR)', align: 'right', format: 'currency', excelWidth: 24 },
      { key: 'disclaimer', label: 'Price Notice', align: 'left', excelWidth: 38 },
    ];
    rows = filteredPredictions.map((p) => ({
      route: `${p.source_city} → ${p.destination_city}`,
      airline: formatCatBoostLabel(p.airline),
      travel_class: p.travel_class,
      prediction_date: formatDateText(p.prediction_date),
      departure_date: p.departure_date ? formatDateText(p.departure_date) : '—',
      days_left: p.days_left,
      predicted_price: p.predicted_price,
      disclaimer: AI_FARE_DISCLAIMER,
    }));
  } else {
    const groupKeyFn =
      meta.id === 'pred_route'
        ? (p) => `${p.source_city} → ${p.destination_city}`
        : meta.id === 'pred_airline'
        ? (p) => formatCatBoostLabel(p.airline)
        : (p) => p.travel_class || 'Economy';

    const groupHeader =
      meta.id === 'pred_route'
        ? 'Route'
        : meta.id === 'pred_airline'
        ? 'Airline'
        : 'Travel Class';

    const groupMap = new Map();
    filteredPredictions.forEach((p) => {
      const k = groupKeyFn(p);
      const prev = groupMap.get(k) || {
        group_name: k,
        prices: [],
        latest_pred: p.prediction_date,
      };
      prev.prices.push(p.predicted_price);
      if (String(p.prediction_date) > String(prev.latest_pred)) {
        prev.latest_pred = p.prediction_date;
      }
      groupMap.set(k, prev);
    });

    columns = [
      { key: 'group_name', label: groupHeader, align: 'left', excelWidth: 24 },
      { key: 'count', label: 'Saved Predictions', align: 'right', excelWidth: 18 },
      { key: 'min_fare', label: 'Lowest Estimate (INR)', align: 'right', format: 'currency', excelWidth: 22 },
      { key: 'avg_fare', label: 'Average Estimate (INR)', align: 'right', format: 'currency', excelWidth: 22 },
      { key: 'max_fare', label: 'Highest Estimate (INR)', align: 'right', format: 'currency', excelWidth: 22 },
      { key: 'latest_prediction_date', label: 'Latest Saved', align: 'left', excelWidth: 16 },
      { key: 'disclaimer', label: 'Price Notice', align: 'left', excelWidth: 38 },
    ];

    rows = Array.from(groupMap.values())
      .map((g) => {
        const sum = g.prices.reduce((s, n) => s + n, 0);
        return {
          group_name: g.group_name,
          count: g.prices.length,
          min_fare: round2(Math.min(...g.prices)),
          avg_fare: round2(sum / g.prices.length),
          max_fare: round2(Math.max(...g.prices)),
          latest_prediction_date: formatDateText(g.latest_pred),
          disclaimer: AI_FARE_DISCLAIMER,
        };
      })
      .sort((a, b) => b.count - a.count);
  }

  const pricesAll = filteredPredictions.map((p) => p.predicted_price);
  const avgPred =
    pricesAll.length > 0
      ? round2(pricesAll.reduce((s, n) => s + n, 0) / pricesAll.length)
      : 0;
  summaryMetrics = [
    { label: 'Saved Predictions', value: String(filteredPredictions.length) },
    { label: 'Avg AI Predicted Fare', value: formatINRCurrency(avgPred) },
    {
      label: 'Lowest Saved Estimate',
      value: formatINRCurrency(pricesAll.length > 0 ? Math.min(...pricesAll) : 0),
    },
    {
      label: 'Highest Saved Estimate',
      value: formatINRCurrency(pricesAll.length > 0 ? Math.max(...pricesAll) : 0),
    },
  ];

  return finalize();
}
