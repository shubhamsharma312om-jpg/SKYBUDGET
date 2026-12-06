/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiClient } from './apiClient';
import { checkCatBoostHealth, getCachedCatBoostHealth } from './predictionService';
import { CACHE_TTL, fetchWithCache, getCacheEntry } from './dataCacheService';

const DASHBOARD_CACHE_KEY = 'dashboard:summary';

export const DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All Dates' },
  { value: 'next_7', label: 'Next 7 Days' },
  { value: 'next_30', label: 'Next 30 Days' },
  { value: 'next_90', label: 'Next 90 Days' },
  { value: 'last_30', label: 'Last 30 Days' },
];

function isWithinDateRange(dateValue, rangeKey, now = new Date()) {
  if (rangeKey === 'all' || !dateValue) return true;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return false;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetTime = parsed.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  switch (rangeKey) {
    case 'next_7':
      return targetTime >= startOfToday && targetTime <= startOfToday + 7 * dayMs;
    case 'next_30':
      return targetTime >= startOfToday && targetTime <= startOfToday + 30 * dayMs;
    case 'next_90':
      return targetTime >= startOfToday && targetTime <= startOfToday + 90 * dayMs;
    case 'last_30':
      return targetTime >= startOfToday - 30 * dayMs && targetTime <= startOfToday + dayMs;
    default:
      return true;
  }
}

function normalizeDashboardPayload(summary, modelHealth) {
  return {
    generatedAt: summary.generatedAt || new Date().toISOString(),
    databaseConnected: Boolean(summary.databaseConnected),
    databaseMessage:
      summary.databaseMessage ||
      'Operational database is not yet connected. Showing verified backend records only.',
    events: Array.isArray(summary.events) ? summary.events : [],
    travellers: Array.isArray(summary.travellers) ? summary.travellers : [],
    budgets: Array.isArray(summary.budgets) ? summary.budgets : [],
    expenses: Array.isArray(summary.expenses) ? summary.expenses : [],
    predictions: Array.isArray(summary.predictions) ? summary.predictions : [],
    activities: Array.isArray(summary.activities) ? summary.activities : [],
    modelHealth,
  };
}

export function getCachedDashboardData() {
  const entry = getCacheEntry(DASHBOARD_CACHE_KEY);
  if (!entry.hasData) return null;
  const cachedHealth = getCachedCatBoostHealth();
  return {
    ...normalizeDashboardPayload(
      entry.data,
      cachedHealth || {
        status: 'connecting',
        connected: false,
        model_loaded: false,
      }
    ),
    lastFetchedAt: entry.lastFetchedAt,
    isStale: entry.isStale,
  };
}

export async function fetchDashboardData({
  forceHealthCheck = false,
  forceRefresh = false,
  onBackgroundUpdate = null,
} = {}) {
  const cachedHealth = !forceHealthCheck ? getCachedCatBoostHealth() : null;
  const healthPromise = cachedHealth
    ? Promise.resolve(cachedHealth)
    : checkCatBoostHealth({ force: forceHealthCheck });

  const [summaryResult, healthResult] = await Promise.allSettled([
    fetchWithCache(
      DASHBOARD_CACHE_KEY,
      () => apiClient('/api/dashboard/summary', { method: 'GET' }),
      {
        ttlMs: CACHE_TTL.DASHBOARD_SUMMARY,
        forceRefresh,
        validate: (s) => Boolean(s && typeof s === 'object' && Array.isArray(s.events)),
        onBackgroundUpdate: onBackgroundUpdate
          ? (freshSummary, fetchedAt) => {
              const latestHealth = getCachedCatBoostHealth() || {
                status: 'unavailable',
                connected: false,
                model_loaded: false,
              };
              onBackgroundUpdate({
                ...normalizeDashboardPayload(freshSummary, latestHealth),
                lastFetchedAt: fetchedAt,
              });
            }
          : null,
      }
    ),
    healthPromise,
  ]);

  if (summaryResult.status === 'rejected') {
    throw summaryResult.reason;
  }

  const summary = summaryResult.value?.data || {};
  const modelHealth =
    healthResult.status === 'fulfilled'
      ? healthResult.value
      : {
          status: 'unavailable',
          connected: false,
          model_loaded: false,
          error: healthResult.reason?.message || 'Unable to check CatBoost model status.',
        };

  return {
    ...normalizeDashboardPayload(summary, modelHealth),
    fromCache: Boolean(summaryResult.value?.fromCache),
    stale: Boolean(summaryResult.value?.stale),
    refreshing: Boolean(summaryResult.value?.refreshing),
    lastFetchedAt: summaryResult.value?.lastFetchedAt || Date.now(),
  };
}

export function buildDashboardViewModel(rawData, dateRange = 'all') {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const events = rawData.events.filter((evt) =>
    isWithinDateRange(evt.departureDate || evt.date, dateRange, now)
  );
  const travellers = rawData.travellers;
  const budgets = rawData.budgets.filter((b) =>
    isWithinDateRange(b.date || b.createdAt, dateRange, now)
  );
  const expenses = rawData.expenses.filter((exp) =>
    isWithinDateRange(exp.date || exp.createdAt, dateRange, now)
  );
  const predictions = rawData.predictions.filter((pred) =>
    isWithinDateRange(pred.createdAt, dateRange, now)
  );
  const activities = rawData.activities.filter((act) =>
    isWithinDateRange(act.timestamp, dateRange, now)
  );

  // Events metrics
  const totalEvents = events.length;
  const upcomingEventsList = events
    .filter((evt) => {
      const status = String(evt.status || '').toLowerCase();
      if (status === 'completed' || status === 'cancelled') return false;
      const d = new Date(evt.departureDate || evt.date).getTime();
      return Number.isNaN(d) ? status === 'upcoming' || status === 'planning' : d >= startOfToday;
    })
    .sort((a, b) => {
      const da = new Date(a.departureDate || a.date).getTime() || 0;
      const db = new Date(b.departureDate || b.date).getTime() || 0;
      return da - db;
    });

  const completedEventsCount = events.filter(
    (evt) => String(evt.status || '').toLowerCase() === 'completed'
  ).length;

  // Traveller metrics
  const totalTravellers = travellers.length;
  const activeTravellersCount = travellers.filter((t) => {
    const status = String(t.status || '').toLowerCase();
    return status === 'active' || status === 'assigned' || status === 'confirmed';
  }).length;

  // Accounting metrics (strictly summed from real budget & expense records)
  const totalBudget = budgets.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const totalExpenditure = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const remainingBudget = totalBudget - totalExpenditure;
  const utilizationPct =
    totalBudget > 0 ? Math.round((totalExpenditure / totalBudget) * 1000) / 10 : 0;

  // Financial chart data built strictly from actual budget/expense records
  const financialChartData =
    totalBudget > 0 || totalExpenditure > 0
      ? [
          { name: 'Allocated Budget', amount: totalBudget, fill: '#142B4A' },
          { name: 'Actual Expenditure', amount: totalExpenditure, fill: '#2563EB' },
          {
            name: remainingBudget >= 0 ? 'Remaining Balance' : 'Overspend',
            amount: Math.abs(remainingBudget),
            fill: remainingBudget >= 0 ? '#16A34A' : '#DC2626',
          },
        ]
      : [];

  // Fare predictions summary
  const totalPredictions = predictions.length;
  const latestPrediction = predictions[0] || null;
  const averagePredictedFare =
    totalPredictions > 0
      ? Math.round(
          (predictions.reduce((sum, item) => sum + (Number(item.predicted_price) || 0), 0) /
            totalPredictions) *
            100
        ) / 100
      : null;

  // Real rule-based alerts only
  const alerts = [];
  if (!rawData.databaseConnected) {
    alerts.push({
      id: 'db-pending',
      variant: 'info',
      title: 'Operational database awaiting connection',
      message: rawData.databaseMessage,
    });
  }
  if (!rawData.modelHealth?.connected || !rawData.modelHealth?.model_loaded) {
    alerts.push({
      id: 'catboost-unavailable',
      variant: 'warning',
      title: 'CatBoost prediction service unavailable',
      message:
        rawData.modelHealth?.error ||
        'Unable to verify CatBoost health. Visit AI Fare Estimator or Settings to retry.',
    });
  }
  if (totalBudget > 0 && totalExpenditure > totalBudget) {
    alerts.push({
      id: 'budget-overspend',
      variant: 'error',
      title: 'Travel budget exceeded',
      message: `Actual expenditure exceeds allocated budget by ₹${(
        totalExpenditure - totalBudget
      ).toLocaleString('en-IN')}.`,
    });
  } else if (totalBudget > 0 && utilizationPct >= 80) {
    alerts.push({
      id: 'budget-threshold',
      variant: 'warning',
      title: 'Budget threshold warning',
      message: `${utilizationPct}% of your allocated travel budget has been utilized.`,
    });
  }

  const next7DaysEvents = upcomingEventsList.filter((evt) => {
    const d = new Date(evt.departureDate || evt.date).getTime();
    return !Number.isNaN(d) && d <= startOfToday + 7 * 24 * 60 * 60 * 1000;
  });
  if (next7DaysEvents.length > 0) {
    alerts.push({
      id: 'upcoming-events-soon',
      variant: 'info',
      title: `${next7DaysEvents.length} upcoming event${next7DaysEvents.length > 1 ? 's' : ''} within 7 days`,
      message: next7DaysEvents.map((e) => e.name).join(', '),
    });
  }

  return {
    metrics: {
      totalEvents,
      upcomingEventsCount: upcomingEventsList.length,
      completedEventsCount,
      totalTravellers,
      activeTravellersCount,
      totalBudget,
      totalExpenditure,
      remainingBudget,
      utilizationPct,
      totalPredictions,
      averagePredictedFare,
    },
    financialChartData,
    upcomingEvents: upcomingEventsList,
    activities,
    latestPrediction,
    predictions,
    modelHealth: rawData.modelHealth,
    alerts,
    databaseConnected: rawData.databaseConnected,
  };
}
