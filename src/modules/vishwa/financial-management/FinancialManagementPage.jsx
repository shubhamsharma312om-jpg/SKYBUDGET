/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Receipt,
  PiggyBank,
  Gauge,
  Layers,
  AlertTriangle,
  Plus,
  RefreshCw,
  Download,
  FileText,
  SlidersHorizontal,
  Search,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  Calendar,
  User,
  Users,
  TrendingUp,
  BellRing,
  CheckCircle2,
  PieChart,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  Button,
  Badge,
  Input,
  Select,
  DataTable,
  Modal,
  Notification,
  EmptyState,
  ErrorState,
  SkeletonCard,
  SkeletonTable,
} from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import {
  checkDatabaseHealth,
  fetchBudgets,
  fetchEvents,
  fetchExpenses,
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
  BUDGET_SORT_OPTIONS,
  BUDGET_STATUS_FILTER_OPTIONS,
  buildBudgetAlerts,
  formatBudgetCode,
  formatINRCurrency,
  getBudgetStatusVariant,
  getUtilizationBarColor,
} from '../budget-management/budgetUtils';
import BudgetFormModal from '../budget-management/components/BudgetFormModal';
import BudgetDetailsModal from '../budget-management/components/BudgetDetailsModal';
import BudgetDeleteModal from '../budget-management/components/BudgetDeleteModal';
import {
  BUDGET_TYPE_FILTER_OPTIONS,
  MONTH_OPTIONS,
  computeFinancialAnalyticsSnapshot,
  describeActiveFilters,
  downloadEventFinancialsCsv,
  downloadFilteredAnalyticsCsv,
  downloadFinancialSummaryPdf,
  downloadPassengerFinancialsCsv,
  extractAvailableYears,
} from '../analytics/financialAnalyticsUtils';
import MonthlyTrendsSection from '../analytics/components/MonthlyTrendsSection';
import EventPerformanceTable from '../analytics/components/EventPerformanceTable';
import PassengerPerformanceTable from '../analytics/components/PassengerPerformanceTable';
import CollapsibleSection from './components/CollapsibleSection';
import UnifiedBudgetInsights from './components/UnifiedBudgetInsights';

const PAGE_SIZE = 8;

const INITIAL_GLOBAL_FILTERS = {
  dateFrom: '',
  dateTo: '',
  month: '',
  year: '',
  budgetType: '',
  eventId: '',
  passengerId: '',
};

const SORT_ACCESSOR_MAP = {
  created_at: (b) => b.created_at || '',
  allocated_amount: (b) => Number(b.allocated) || 0,
  actual_expenses: (b) => Number(b.actual) || 0,
  remaining_balance: (b) => Number(b.remaining) || 0,
  utilization_pct: (b) => (b.utilizationPct === null ? 999999 : Number(b.utilizationPct) || 0),
  budget_name: (b) => String(b.budget_name || '').toLowerCase(),
  id: (b) => Number(b.id) || 0,
};

export default function FinancialManagementPage() {
  const navigate = useNavigate();
  const savedUi = useMemo(() => getUiState('financialManagement', {}), []);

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
  const [feedback, setFeedback] = useState(null);

  // Global Filters (Collapsed by default; collapsing never resets filter state)
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [globalFilters, setGlobalFilters] = useState(
    () => savedUi.globalFilters || INITIAL_GLOBAL_FILTERS
  );

  // Budget Directory local controls (Search, Utilization Status, Sort, Pagination)
  const [searchTerm, setSearchTerm] = useState(savedUi.searchTerm || '');
  const [statusFilter, setStatusFilter] = useState(savedUi.statusFilter || '');
  const [sortBy, setSortBy] = useState(savedUi.sortBy || 'created_at');
  const [sortDir, setSortDir] = useState(savedUi.sortDir || 'DESC');
  const [currentPage, setCurrentPage] = useState(1);

  const [showAdvancedAnalytics, setShowAdvancedAnalytics] = useState(false);

  // Collapsible Sections (smooth state persistence)
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [monthlyExpanded, setMonthlyExpanded] = useState(false);
  const [eventPerfExpanded, setEventPerfExpanded] = useState(true);
  const [passengerPerfExpanded, setPassengerPerfExpanded] = useState(false);
  const [categoryPerfExpanded, setCategoryPerfExpanded] = useState(false);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [detailsBudget, setDetailsBudget] = useState(null);
  const [deleteTargetBudget, setDeleteTargetBudget] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);

  useEffect(() => {
    setUiState('financialManagement', {
      globalFilters,
      searchTerm,
      statusFilter,
      sortBy,
      sortDir,
    });
  }, [globalFilters, searchTerm, statusFilter, sortBy, sortDir]);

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
      setError(err?.message || 'Unable to load financial data.');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData({ forceRefresh: false });
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortBy, sortDir, globalFilters]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await loadData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleGlobalFilterChange = (key, value) => {
    setGlobalFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetGlobalFilters = () => {
    setGlobalFilters(INITIAL_GLOBAL_FILTERS);
  };

  const activeGlobalFilterCount = useMemo(
    () => Object.values(globalFilters).filter((v) => String(v || '').trim() !== '').length,
    [globalFilters]
  );

  const availableYears = useMemo(
    () => extractAvailableYears(budgets, expenses, events),
    [budgets, expenses, events]
  );

  const filterLabel = useMemo(
    () => describeActiveFilters(globalFilters, { events, passengers }),
    [globalFilters, events, passengers]
  );

  // Unified verified snapshot driving Overview, Insights, Alerts, Directory, and Performance consistently
  const snapshot = useMemo(
    () => computeFinancialAnalyticsSnapshot({ budgets, expenses, events, passengers }, globalFilters),
    [budgets, expenses, events, passengers, globalFilters]
  );

  const budgetAlerts = useMemo(
    () => buildBudgetAlerts(snapshot.budgetComparisons),
    [snapshot.budgetComparisons]
  );

  // Financial Overview KPI derivations (100% consistent with Global Filters)
  const overviewMetrics = useMemo(() => {
    const ov = snapshot.overview;
    const comps = snapshot.budgetComparisons;
    const overspentCount = comps.filter((b) => b.isOverspent).length;
    const atRiskCount = comps.filter(
      (b) => b.alertLevel === 'warning_75' || b.alertLevel === 'critical_90'
    ).length;
    const eventCount = comps.filter((b) => b.budget_type === 'EVENT').length;
    const indivCount = comps.filter((b) => b.budget_type === 'INDIVIDUAL').length;

    return {
      totalAllocated: ov.totalAllocatedBudget,
      totalActualExpenses: ov.totalActualExpenses,
      remainingBudget: ov.totalRemainingBudget,
      utilizationPct: ov.overallUtilizationPct,
      activeBudgetsCount: ov.totalBudgetsCount,
      eventBudgetsCount: eventCount,
      individualBudgetsCount: indivCount,
      overspentCount,
      atRiskCount,
      expensesCount: ov.totalExpenseRecordsCount,
    };
  }, [snapshot]);

  // Directory filtering, searching, sorting, pagination cleanly layered over scoped snapshot rows
  const directoryRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = snapshot.budgetComparisons.filter((row) => {
      if (statusFilter) {
        if (statusFilter === 'healthy' && row.alertLevel !== 'none') return false;
        if (statusFilter === 'at_risk' && row.alertLevel === 'none') return false;
        if (
          statusFilter !== 'healthy' &&
          statusFilter !== 'at_risk' &&
          row.alertLevel !== statusFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        String(row.budget_code || '').toLowerCase().includes(q) ||
        String(row.budget_name || '').toLowerCase().includes(q) ||
        String(row.event_name || '').toLowerCase().includes(q) ||
        String(row.event_code || '').toLowerCase().includes(q) ||
        String(row.passenger_name || '').toLowerCase().includes(q) ||
        String(row.passenger_code || '').toLowerCase().includes(q)
      );
    });

    const accessor = SORT_ACCESSOR_MAP[sortBy] || SORT_ACCESSOR_MAP.created_at;
    const mult = sortDir === 'ASC' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * mult;
      }
      return String(av).localeCompare(String(bv)) * mult;
    });
  }, [snapshot.budgetComparisons, searchTerm, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(directoryRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedDirectoryRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return directoryRows.slice(start, start + PAGE_SIZE);
  }, [directoryRows, safePage]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setFormModalOpen(true);
  };

  const openEditModal = (budgetRow) => {
    setEditingBudget(budgetRow);
    setFormModalOpen(true);
  };

  const handleSaved = async (_saved, message) => {
    setFeedback({ variant: 'success', title: 'Budget Saved', message });
    await loadData({ forceRefresh: true });
  };

  const handleDeleted = async (_deleted, message) => {
    setFeedback({ variant: 'success', title: 'Budget Removed', message });
    await loadData({ forceRefresh: true });
  };

  const directoryColumns = [
    {
      key: 'budget_code',
      header: 'ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#2563EB]">
          {row.budget_code || formatBudgetCode(row.id)}
        </span>
      ),
    },
    {
      key: 'budget_name',
      header: 'Budget Name',
      render: (row) => (
        <div className="min-w-[150px]">
          <p className="font-semibold text-[#172033]">{row.budget_name}</p>
          {row.created_at && (
            <p className="text-[11px] text-[#64748B]">{formatDate(row.created_at)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'budget_type',
      header: 'Type',
      render: (row) => (
        <Badge variant={row.budget_type === 'EVENT' ? 'info' : 'navy'} size="sm">
          {row.budget_type === 'EVENT' ? 'Event' : 'Individual'}
        </Badge>
      ),
    },
    {
      key: 'owner',
      header: 'Linked Event / Passenger',
      render: (row) =>
        row.budget_type === 'EVENT' ? (
          <div className="flex items-start gap-1.5 min-w-[150px]">
            <Calendar className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#172033] truncate">
                {row.event_code ? `${row.event_code} · ` : ''}
                {row.event_name || 'Unlinked Event'}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-1.5 min-w-[150px]">
            <User className="w-3.5 h-3.5 text-[#142B4A] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#172033] truncate">
                {row.passenger_code ? `${row.passenger_code} · ` : ''}
                {row.passenger_name || 'Unlinked Passenger'}
              </p>
            </div>
          </div>
        ),
    },
    {
      key: 'allocated',
      header: 'Allocated',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums whitespace-nowrap">
          {formatINRCurrency(row.allocated)}
        </span>
      ),
    },
    {
      key: 'actual',
      header: 'Actual',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#2563EB] tabular-nums whitespace-nowrap">
          {formatINRCurrency(row.actual)}
        </span>
      ),
    },
    {
      key: 'remaining',
      header: 'Remaining',
      align: 'right',
      render: (row) => (
        <span
          className={`font-semibold tabular-nums whitespace-nowrap ${
            row.remaining < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
          }`}
        >
          {formatINRCurrency(row.remaining)}
        </span>
      ),
    },
    {
      key: 'utilization',
      header: 'Utilization',
      render: (row) => {
        const barWidth =
          row.utilizationPct === null ? 100 : Math.min(Math.max(row.utilizationPct, 0), 100);
        return (
          <div className="w-24 space-y-1">
            <span
              className={`text-xs font-semibold tabular-nums block ${
                row.isOverspent ? 'text-[#DC2626]' : 'text-[#172033]'
              }`}
            >
              {row.utilizationPct === null ? 'Zero Cap' : `${row.utilizationPct}%`}
            </span>
            <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${getUtilizationBarColor(
                  row.alertLevel
                )}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={getBudgetStatusVariant(row.alertLevel)} size="sm" dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="sm"
            icon={Eye}
            aria-label={`Inspect ${row.budget_name}`}
            onClick={() => setDetailsBudget(row)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={Pencil}
            aria-label={`Edit ${row.budget_name}`}
            onClick={() => openEditModal(row)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            aria-label={`Delete ${row.budget_name}`}
            onClick={() => setDeleteTargetBudget(row)}
          />
        </div>
      ),
    },
  ];

  const hasAnyFinancialRecords =
    overviewMetrics.activeBudgetsCount > 0 || overviewMetrics.expensesCount > 0;
  const dateRangeInvalid = Boolean(
    globalFilters.dateFrom && globalFilters.dateTo && globalFilters.dateFrom > globalFilters.dateTo
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE] shadow-xs">
            <Wallet className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#142B4A]">Financial Management</h1>
            <p className="text-xs text-[#5B6B82] mt-1">
              Budgets, spending insights, threshold alerts, and financial performance in INR (₹).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant={filtersExpanded || activeGlobalFilterCount > 0 ? 'secondary' : 'outline'}
            size="sm"
            icon={SlidersHorizontal}
            onClick={() => setFiltersExpanded((p) => !p)}
          >
            {activeGlobalFilterCount > 0 ? `Filters (${activeGlobalFilterCount})` : 'Filters'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Receipt}
            onClick={() => navigate('/analytics/expenditure')}
          >
            Expenses
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Download}
            disabled={!hasAnyFinancialRecords}
            onClick={() => downloadFilteredAnalyticsCsv(snapshot, filterLabel)}
          >
            CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={FileText}
            disabled={!hasAnyFinancialRecords}
            onClick={() => downloadFinancialSummaryPdf(snapshot, filterLabel)}
          >
            PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Plus}
            disabled={!dbHealth?.connected}
            onClick={openCreateModal}
          >
            Create Budget
          </Button>
        </div>
      </div>

      {/* Collapsible Global Filters (Collapsed by default; collapsing preserves active filters) */}
      <Card
        title="Global Filters"
        subtitle={
          activeGlobalFilterCount > 0
            ? `Active: ${filterLabel}`
            : 'All recorded periods, events, and passengers'
        }
        action={
          <div className="flex items-center gap-2">
            {activeGlobalFilterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                onClick={handleResetGlobalFilters}
              >
                Reset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFiltersExpanded((p) => !p)}
            >
              {filtersExpanded ? 'Hide Filters' : 'Configure Filters'}
            </Button>
          </div>
        }
      >
        <div
          className={`grid transition-all duration-300 ease-in-out ${
            filtersExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-1">
              <Input
                label="From Date"
                type="date"
                value={globalFilters.dateFrom}
                onChange={(e) => handleGlobalFilterChange('dateFrom', e.target.value)}
              />
              <Input
                label="To Date"
                type="date"
                value={globalFilters.dateTo}
                onChange={(e) => handleGlobalFilterChange('dateTo', e.target.value)}
              />
              <Select
                label="Month"
                value={globalFilters.month}
                onChange={(e) => handleGlobalFilterChange('month', e.target.value)}
                options={MONTH_OPTIONS}
              />
              <Select
                label="Year"
                value={globalFilters.year}
                onChange={(e) => handleGlobalFilterChange('year', e.target.value)}
                options={[
                  { value: '', label: 'All Years' },
                  ...availableYears.map((y) => ({ value: y, label: y })),
                ]}
              />
              <Select
                label="Budget Type"
                value={globalFilters.budgetType}
                onChange={(e) => handleGlobalFilterChange('budgetType', e.target.value)}
                options={BUDGET_TYPE_FILTER_OPTIONS}
              />
              <Select
                label="Event"
                value={globalFilters.eventId}
                onChange={(e) => handleGlobalFilterChange('eventId', e.target.value)}
                options={[
                  { value: '', label: 'All Events' },
                  ...events.map((evt) => ({
                    value: String(evt.id),
                    label: `${evt.event_code} — ${evt.event_name}`,
                  })),
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-center">
              <Select
                label="Passenger"
                value={globalFilters.passengerId}
                onChange={(e) => handleGlobalFilterChange('passengerId', e.target.value)}
                options={[
                  { value: '', label: 'All Passengers' },
                  ...passengers.map((p) => ({
                    value: String(p.id),
                    label: `${p.passenger_code} — ${p.full_name}`,
                  })),
                ]}
              />
            </div>

            {dateRangeInvalid && (
              <Notification
                variant="error"
                title="Invalid date range"
                message="From Date must be on or before To Date."
              />
            )}
          </div>
        </div>
      </Card>

      {feedback && (
        <Notification
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database Unavailable"
          message={dbHealth.error || 'Financial records require an active database connection.'}
        />
      )}

      {error ? (
        <ErrorState
          title="Unable to load Financial Management"
          message={error}
          retryLabel="Retry"
          onRetry={handleManualRefresh}
        />
      ) : initialLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <SkeletonTable rows={5} columns={6} />
        </div>
      ) : (
        <>
          {/* SECTION A: FINANCIAL OVERVIEW (4 Concise Primary KPIs) */}
          <section aria-label="Financial Overview" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label="Total Budget"
              value={formatINRCurrency(overviewMetrics.totalAllocated)}
              meta={`${overviewMetrics.activeBudgetsCount} budget${
                overviewMetrics.activeBudgetsCount === 1 ? '' : 's'
              }`}
              icon={Wallet}
              iconTone="blue"
            />

            <MetricCard
              label="Total Expenses"
              value={formatINRCurrency(overviewMetrics.totalActualExpenses)}
              meta={`${overviewMetrics.expensesCount} recorded expense${
                overviewMetrics.expensesCount === 1 ? '' : 's'
              }`}
              icon={Receipt}
              iconTone="navy"
            />

            <MetricCard
              label="Remaining Budget"
              value={formatINRCurrency(overviewMetrics.remainingBudget)}
              meta={
                overviewMetrics.remainingBudget < 0
                  ? `Overspent by ${formatINRCurrency(Math.abs(overviewMetrics.remainingBudget))}`
                  : 'Available balance'
              }
              trendVariant={overviewMetrics.remainingBudget < 0 ? 'error' : 'success'}
              icon={PiggyBank}
              iconTone={overviewMetrics.remainingBudget < 0 ? 'error' : 'success'}
            />

            <MetricCard
              label="Budget Utilization"
              value={
                overviewMetrics.utilizationPct === null
                  ? 'Zero Cap'
                  : `${overviewMetrics.utilizationPct}%`
              }
              meta={
                overviewMetrics.overspentCount > 0
                  ? `${overviewMetrics.overspentCount} overspent`
                  : overviewMetrics.atRiskCount > 0
                  ? `${overviewMetrics.atRiskCount} near limit`
                  : 'On track'
              }
              trendVariant={
                overviewMetrics.utilizationPct === null || overviewMetrics.remainingBudget < 0
                  ? 'error'
                  : overviewMetrics.utilizationPct >= 75
                  ? 'warning'
                  : 'success'
              }
              icon={Gauge}
              iconTone={
                overviewMetrics.utilizationPct === null || overviewMetrics.remainingBudget < 0
                  ? 'error'
                  : overviewMetrics.utilizationPct >= 75
                  ? 'warning'
                  : 'success'
              }
            />
          </section>

          {/* SECTION B: BUDGET VS ACTUAL INSIGHTS */}
          <UnifiedBudgetInsights snapshot={snapshot} />

          {/* Optional Advanced Analytics & Performance Breakdowns */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#172033]">
                  Advanced Analytics &amp; Breakdowns
                </h2>
                <p className="text-xs text-[#64748B]">
                  View monthly trends, threshold alerts, event/passenger performance, and category share tables.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAdvancedAnalytics((p) => !p)}
              >
                {showAdvancedAnalytics ? 'Hide Advanced Analytics' : 'Show Advanced Analytics'}
              </Button>
            </div>

            {showAdvancedAnalytics && (
              <div className="p-4 border-t border-[#E2E8F0] space-y-4">
                <CollapsibleSection
                  title="Monthly Financial Trends"
                  subtitle="Monthly expenses, new allocations, and month-over-month deltas"
                  icon={TrendingUp}
                  expanded={monthlyExpanded}
                  onToggle={() => setMonthlyExpanded((p) => !p)}
                  summaryBadge={
                    <Badge variant="neutral" size="sm">
                      {snapshot.monthlyTrends.length} month{snapshot.monthlyTrends.length === 1 ? '' : 's'}
                    </Badge>
                  }
                >
                  <MonthlyTrendsSection monthlyTrends={snapshot.monthlyTrends} />
                </CollapsibleSection>

                <CollapsibleSection
                  title="Budget Alerts"
                  subtitle="Thresholds monitored at 75%, 90%, and overspent levels"
                  icon={BellRing}
                  expanded={alertsExpanded}
                  onToggle={() => setAlertsExpanded((p) => !p)}
                  summaryBadge={
                    budgetAlerts.length > 0 ? (
                      <Badge
                        variant={budgetAlerts.some((a) => a.variant === 'error') ? 'error' : 'warning'}
                        size="sm"
                        dot
                      >
                        {budgetAlerts.length} alert{budgetAlerts.length === 1 ? '' : 's'}
                      </Badge>
                    ) : (
                      <Badge variant="success" size="sm" dot>
                        All Healthy
                      </Badge>
                    )
                  }
                >
                  {budgetAlerts.length > 0 ? (
                    <div className="space-y-2.5 pt-1">
                      {budgetAlerts.map((alert) => (
                        <Notification
                          key={alert.id}
                          variant={alert.variant}
                          title={alert.title}
                          message={alert.message}
                          action={
                            <Button
                              variant="outline"
                              size="sm"
                              icon={Eye}
                              onClick={() => setDetailsBudget(alert.budget)}
                            >
                              Inspect
                            </Button>
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#16A34A]/20 bg-[#F0FDF4] p-3.5 text-xs text-[#172033]">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                      <span>All active budgets are within healthy utilization thresholds.</span>
                    </div>
                  )}
                </CollapsibleSection>

          {/* SECTION D: BUDGET DIRECTORY (Full CRUD, Search, Type & Status Filters, Sort, Pagination) */}
          <Card
            title="Budget Directory"
            subtitle={`${directoryRows.length} matching budget${
              directoryRows.length === 1 ? '' : 's'
            }`}
            action={
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={Plus}
                disabled={!dbHealth?.connected}
                onClick={openCreateModal}
              >
                Create Budget
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-4">
                  <Input
                    label="Search Budgets"
                    icon={Search}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Budget ID, name, passenger, or event..."
                  />
                </div>
                <div className="lg:col-span-2">
                  <Select
                    label="Budget Type"
                    value={globalFilters.budgetType}
                    onChange={(e) => handleGlobalFilterChange('budgetType', e.target.value)}
                    options={BUDGET_TYPE_FILTER_OPTIONS}
                  />
                </div>
                <div className="lg:col-span-3">
                  <Select
                    label="Utilization Status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    options={BUDGET_STATUS_FILTER_OPTIONS}
                  />
                </div>
                <div className="lg:col-span-3 flex items-end gap-2">
                  <div className="flex-1">
                    <Select
                      label="Sort By"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      options={BUDGET_SORT_OPTIONS}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={ArrowUpDown}
                    aria-label={`Sort direction ${sortDir}`}
                    onClick={() => setSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'))}
                  >
                    {sortDir}
                  </Button>
                </div>
              </div>

              {directoryRows.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="No matching budgets"
                  description="Adjust your search or global filters, or create a new budget allocation."
                  action={
                    <div className="flex items-center gap-2">
                      {(searchTerm || statusFilter || activeGlobalFilterCount > 0) && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSearchTerm('');
                            setStatusFilter('');
                            handleResetGlobalFilters();
                          }}
                        >
                          Reset All Filters
                        </Button>
                      )}
                      {dbHealth?.connected && (
                        <Button variant="primary" onClick={openCreateModal}>
                          Create Budget
                        </Button>
                      )}
                    </div>
                  }
                />
              ) : (
                <>
                  <DataTable
                    columns={directoryColumns}
                    data={paginatedDirectoryRows}
                    onRowClick={(row) => setDetailsBudget(row)}
                  />

                  {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                      <span className="tabular-nums">
                        Showing{' '}
                        <strong className="text-[#172033]">
                          {(safePage - 1) * PAGE_SIZE + 1}–
                          {Math.min(safePage * PAGE_SIZE, directoryRows.length)}
                        </strong>{' '}
                        of <strong className="text-[#172033]">{directoryRows.length}</strong> budgets
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={ChevronLeft}
                          disabled={safePage <= 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <span className="px-2 font-medium text-[#172033]">
                          Page {safePage} of {totalPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          iconRight={ChevronRight}
                          disabled={safePage >= totalPages}
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>

                <CollapsibleSection
                  title="Event Financial Performance"
                  subtitle="Event budget vs. actual spend and utilization breakdown"
                  icon={Calendar}
                  expanded={eventPerfExpanded}
                  onToggle={() => setEventPerfExpanded((p) => !p)}
                  summaryBadge={
                    <Badge variant="info" size="sm">
                      {snapshot.eventPerformance.length}
                    </Badge>
                  }
                  headerAction={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={Download}
                      disabled={snapshot.eventPerformance.length === 0}
                      onClick={() => downloadEventFinancialsCsv(snapshot.eventPerformance, filterLabel)}
                    >
                      Event CSV
                    </Button>
                  }
                >
                  <EventPerformanceTable
                    eventPerformance={snapshot.eventPerformance}
                    onViewEvent={(evt) => setSelectedEvent(evt)}
                  />
                </CollapsibleSection>

                <CollapsibleSection
                  title="Passenger Financial Performance"
                  subtitle="Individual passenger budgets and directly attributed travel spend"
                  icon={Users}
                  expanded={passengerPerfExpanded}
                  onToggle={() => setPassengerPerfExpanded((p) => !p)}
                  summaryBadge={
                    <Badge variant="info" size="sm">
                      {snapshot.passengerPerformance.length}
                    </Badge>
                  }
                  headerAction={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={Download}
                      disabled={snapshot.passengerPerformance.length === 0}
                      onClick={() =>
                        downloadPassengerFinancialsCsv(snapshot.passengerPerformance, filterLabel)
                      }
                    >
                      Passenger CSV
                    </Button>
                  }
                >
                  <PassengerPerformanceTable passengerPerformance={snapshot.passengerPerformance} />
                </CollapsibleSection>

                <CollapsibleSection
                  title="Category Expense Analysis"
                  subtitle="Detailed expense records, totals, and share percentage by category"
                  icon={PieChart}
                  expanded={categoryPerfExpanded}
                  onToggle={() => setCategoryPerfExpanded((p) => !p)}
                  summaryBadge={
                    <Badge variant="neutral" size="sm">
                      {snapshot.byCategory.length} categor{snapshot.byCategory.length === 1 ? 'y' : 'ies'}
                    </Badge>
                  }
                >
                  {snapshot.byCategory.length === 0 ? (
                    <EmptyState
                      icon={PieChart}
                      title="No categorized expenses recorded"
                      description="No expense records match your active filters."
                    />
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#142B4A] uppercase text-[11px]">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Category</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Records</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Actual Total (₹)</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Share</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9] bg-[#FFFFFF]">
                          {snapshot.byCategory.map((cat) => (
                            <tr key={cat.category} className="hover:bg-[#F8FAFC]">
                              <td className="py-2.5 px-4 font-semibold text-[#172033]">
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: cat.color || '#2563EB' }}
                                    aria-hidden="true"
                                  />
                                  {cat.category}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right text-[#64748B] tabular-nums">
                                {cat.count}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#172033] tabular-nums">
                                {formatINRCurrency(cat.total)}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <Badge variant="info" size="sm">
                                  {cat.sharePct}%
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CollapsibleSection>
              </div>
            )}
          </div>
        </>
      )}

      {/* Existing Preserved CRUD & Detail Modals */}
      <BudgetFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        budget={editingBudget}
        events={events}
        passengers={passengers}
        onSaved={handleSaved}
      />

      <BudgetDetailsModal
        isOpen={Boolean(detailsBudget)}
        onClose={() => setDetailsBudget(null)}
        budget={detailsBudget}
        onEdit={(b) => openEditModal(b)}
      />

      <BudgetDeleteModal
        isOpen={Boolean(deleteTargetBudget)}
        onClose={() => setDeleteTargetBudget(null)}
        budget={deleteTargetBudget}
        onDeleted={handleDeleted}
      />

      <EventDetailsModal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        event={selectedEvent}
        onEdit={() => navigate('/events')}
        onDelete={() => navigate('/events')}
      />
    </div>
  );
}
