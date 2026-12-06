/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  Download,
  FileText,
  Calendar,
  Users,
} from 'lucide-react';
import {
  Button,
  Notification,
  ErrorState,
  SkeletonCard,
  SkeletonTable,
} from '../../../design-system';
import {
  checkDatabaseHealth,
  fetchBudgets,
  fetchExpenses,
  fetchEvents,
  fetchPassengers,
  getCachedBudgets,
  getCachedDatabaseHealth,
  getCachedEvents,
  getCachedExpenses,
  getCachedPassengers,
} from '../../../services/travelApiService';
import { getUiState, setUiState } from '../../../services/dataCacheService';
import EventDetailsModal from '../../pranay/events/components/EventDetailsModal';
import {
  extractAvailableYears,
  describeActiveFilters,
  computeFinancialAnalyticsSnapshot,
  downloadFilteredAnalyticsCsv,
  downloadFinancialSummaryPdf,
  downloadEventFinancialsCsv,
  downloadPassengerFinancialsCsv,
} from './financialAnalyticsUtils';
import FinancialFiltersPanel from './components/FinancialFiltersPanel';
import FinancialOverviewCards from './components/FinancialOverviewCards';
import BudgetVsActualSection from './components/BudgetVsActualSection';
import ExpenseDeepDiveSection from './components/ExpenseDeepDiveSection';
import MonthlyTrendsSection from './components/MonthlyTrendsSection';
import EventPerformanceTable from './components/EventPerformanceTable';
import PassengerPerformanceTable from './components/PassengerPerformanceTable';
import FinancialInsightsSection from './components/FinancialInsightsSection';

const INITIAL_FILTERS = {
  dateFrom: '',
  dateTo: '',
  month: '',
  year: '',
  budgetType: '',
  eventId: '',
  passengerId: '',
};

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const savedUi = useMemo(() => getUiState('analytics', {}), []);
  const initBudgets = useMemo(() => getCachedBudgets(), []);
  const initExpenses = useMemo(() => getCachedExpenses(), []);
  const initEvents = useMemo(() => getCachedEvents(), []);
  const initPassengers = useMemo(() => getCachedPassengers(), []);
  const hasWarmCache = initBudgets.hasData && initExpenses.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [budgets, setBudgets] = useState(() => (initBudgets.hasData ? initBudgets.data : []));
  const [expenses, setExpenses] = useState(() => (initExpenses.hasData ? initExpenses.data : []));
  const [events, setEvents] = useState(() => (initEvents.hasData ? initEvents.data : []));
  const [passengers, setPassengers] = useState(() =>
    initPassengers.hasData ? initPassengers.data : []
  );

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState(() => savedUi.filters || INITIAL_FILTERS);
  const [selectedEvent, setSelectedEvent] = useState(null);

  useEffect(() => {
    setUiState('analytics', { filters });
  }, [filters]);

  const loadData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const [health, budgetRows, expenseRows, eventRows, passengerRows] = await Promise.all([
        checkDatabaseHealth({ forceRefresh }),
        fetchBudgets({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setBudgets(fresh),
        }),
        fetchExpenses({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setExpenses(fresh),
        }),
        fetchEvents({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setEvents(fresh),
        }),
        fetchPassengers({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setPassengers(fresh),
        }),
      ]);
      setDbHealth(health);
      if (!health.connected) {
        setBudgets([]);
        setExpenses([]);
        setEvents([]);
        setPassengers([]);
        return;
      }
      setBudgets(Array.isArray(budgetRows) ? budgetRows : []);
      setExpenses(Array.isArray(expenseRows) ? expenseRows : []);
      setEvents(Array.isArray(eventRows) ? eventRows : []);
      setPassengers(Array.isArray(passengerRows) ? passengerRows : []);
    } catch (err) {
      setError(err?.message || 'Unable to load financial analytics data from TiDB.');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData({ forceRefresh: false });
  }, [loadData]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await loadData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleChangeFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const hasActiveFilters = useMemo(
    () => Object.values(filters).some((v) => String(v || '').trim() !== ''),
    [filters]
  );

  const availableYears = useMemo(
    () => extractAvailableYears(budgets, expenses, events),
    [budgets, expenses, events]
  );

  const filterLabel = useMemo(
    () => describeActiveFilters(filters, { events, passengers }),
    [filters, events, passengers]
  );

  const snapshot = useMemo(
    () => computeFinancialAnalyticsSnapshot({ budgets, expenses, events, passengers }, filters),
    [budgets, expenses, events, passengers, filters]
  );

  const hasAnyFinancialRecords =
    snapshot.overview.totalBudgetsCount > 0 ||
    snapshot.overview.totalExpenseRecordsCount > 0;

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Advanced Financial Analytics</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Comprehensive budget vs. actual performance, category and monthly trends, event and passenger accountability in INR (₹).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            disabled={!hasAnyFinancialRecords}
            onClick={() => downloadFilteredAnalyticsCsv(snapshot, filterLabel)}
          >
            Export Analytics CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileText}
            disabled={!hasAnyFinancialRecords}
            onClick={() => downloadFinancialSummaryPdf(snapshot, filterLabel)}
          >
            Export Summary PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Calendar}
            disabled={snapshot.eventPerformance.length === 0}
            onClick={() => downloadEventFinancialsCsv(snapshot.eventPerformance, filterLabel)}
          >
            Event CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Users}
            disabled={snapshot.passengerPerformance.length === 0}
            onClick={() =>
              downloadPassengerFinancialsCsv(snapshot.passengerPerformance, filterLabel)
            }
          >
            Passenger CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh
          </Button>
        </div>
      </div>

      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database connection required for financial analytics"
          message={
            dbHealth.error ||
            'Configure private TiDB credentials on the backend server to analyze live financial records.'
          }
        />
      )}

      {error ? (
        <ErrorState
          title="Unable to load Financial Analytics"
          message={error}
          retryLabel="Retry"
          onRetry={handleManualRefresh}
        />
      ) : initialLoading ? (
        <div className="space-y-6">
          <SkeletonCard />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <SkeletonTable rows={5} columns={5} />
        </div>
      ) : (
        <>
          {/* 1. Global Financial Filters */}
          <FinancialFiltersPanel
            filters={filters}
            onChangeFilter={handleChangeFilter}
            onResetFilters={handleResetFilters}
            years={availableYears}
            events={events}
            passengers={passengers}
            hasActiveFilters={hasActiveFilters}
          />

          {/* 2. Financial Overview KPIs */}
          <FinancialOverviewCards overview={snapshot.overview} />

          {/* 3. Rule-Based Financial Insights */}
          <FinancialInsightsSection insights={snapshot.insights} />

          {/* 4. Interactive Budget vs Actual Analysis */}
          <BudgetVsActualSection snapshot={snapshot} />

          {/* 5. Monthly Financial Trends */}
          <MonthlyTrendsSection monthlyTrends={snapshot.monthlyTrends} />

          {/* 6. Expense Analysis (Category + Event/Passenger/Budget/Monthly) */}
          <ExpenseDeepDiveSection snapshot={snapshot} />

          {/* 7. Event Financial Performance + Event Details Modal Trigger */}
          <EventPerformanceTable
            eventPerformance={snapshot.eventPerformance}
            onViewEvent={(evt) => setSelectedEvent(evt)}
          />

          {/* 8. Passenger Financial Performance */}
          <PassengerPerformanceTable passengerPerformance={snapshot.passengerPerformance} />
        </>
      )}

      {/* Event Details Modal reused from Event Management */}
      <EventDetailsModal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        event={selectedEvent}
        onEdit={() => navigate('/events')}
        onDelete={() => navigate('/events')}
        onStatusUpdated={loadData}
      />
    </div>
  );
}
