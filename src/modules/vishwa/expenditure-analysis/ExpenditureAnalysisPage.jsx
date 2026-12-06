/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Receipt,
  Plus,
  RefreshCw,
  Download,
  FileText,
  Eye,
  Pencil,
  Trash2,
  Search,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Calendar,
  User,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  DataTable,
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
import {
  EXPENSE_CATEGORY_OPTIONS,
  EXPENSE_SORT_OPTIONS,
  computeExpenseDashboardStats,
  downloadExpensesCsv,
  downloadExpensesPdf,
  formatExpenseCode,
  formatINRCurrency,
  getCategoryMeta,
} from './expenseUtils';
import ExpenseMetricsSection from './components/ExpenseMetricsSection';
import ExpenseBudgetImpactBanner from './components/ExpenseBudgetImpactBanner';
import ExpenseAnalyticsSection from './components/ExpenseAnalyticsSection';
import ExpenseFormModal from './components/ExpenseFormModal';
import ExpenseDetailsModal from './components/ExpenseDetailsModal';
import ExpenseDeleteModal from './components/ExpenseDeleteModal';

const PAGE_SIZE = 10;

export default function ExpenditureAnalysisPage() {
  const savedUi = useMemo(() => getUiState('expenditure', {}), []);
  const initExpenses = useMemo(() => getCachedExpenses(), []);
  const initBudgets = useMemo(() => getCachedBudgets(), []);
  const initEvents = useMemo(() => getCachedEvents(), []);
  const initPassengers = useMemo(() => getCachedPassengers(), []);
  const hasWarmCache = initExpenses.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [allExpenses, setAllExpenses] = useState(() =>
    initExpenses.hasData ? initExpenses.data : []
  );
  const [directoryExpenses, setDirectoryExpenses] = useState(() =>
    initExpenses.hasData ? initExpenses.data : []
  );
  const [budgets, setBudgets] = useState(() => (initBudgets.hasData ? initBudgets.data : []));
  const [events, setEvents] = useState(() => (initEvents.hasData ? initEvents.data : []));
  const [passengers, setPassengers] = useState(() =>
    initPassengers.hasData ? initPassengers.data : []
  );

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [lastAffectedBudgets, setLastAffectedBudgets] = useState([]);

  // Filters, Search, Sort, Pagination
  const [searchTerm, setSearchTerm] = useState(savedUi.searchTerm || '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedUi.searchTerm || '').trim());
  const [categoryFilter, setCategoryFilter] = useState(savedUi.categoryFilter || '');
  const [dateFrom, setDateFrom] = useState(savedUi.dateFrom || '');
  const [dateTo, setDateTo] = useState(savedUi.dateTo || '');
  const [budgetFilter, setBudgetFilter] = useState(savedUi.budgetFilter || '');
  const [eventFilter, setEventFilter] = useState(savedUi.eventFilter || '');
  const [passengerFilter, setPassengerFilter] = useState(savedUi.passengerFilter || '');
  const [sortBy, setSortBy] = useState(savedUi.sortBy || 'expense_date');
  const [sortDir, setSortDir] = useState(savedUi.sortDir || 'DESC');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setUiState('expenditure', {
      searchTerm,
      categoryFilter,
      dateFrom,
      dateTo,
      budgetFilter,
      eventFilter,
      passengerFilter,
      sortBy,
      sortDir,
    });
  }, [
    searchTerm,
    categoryFilter,
    dateFrom,
    dateTo,
    budgetFilter,
    eventFilter,
    passengerFilter,
    sortBy,
    sortDir,
  ]);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [detailsExpense, setDetailsExpense] = useState(null);
  const [deleteTargetExpense, setDeleteTargetExpense] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filterParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      category: categoryFilter || undefined,
      date_from: !dateRangeInvalid && dateFrom ? dateFrom : undefined,
      date_to: !dateRangeInvalid && dateTo ? dateTo : undefined,
      budget_id: budgetFilter || undefined,
      event_id: eventFilter || undefined,
      passenger_id: passengerFilter || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
    }),
    [
      debouncedSearch,
      categoryFilter,
      dateFrom,
      dateTo,
      dateRangeInvalid,
      budgetFilter,
      eventFilter,
      passengerFilter,
      sortBy,
      sortDir,
    ]
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      categoryFilter ||
      dateFrom ||
      dateTo ||
      budgetFilter ||
      eventFilter ||
      passengerFilter ||
      sortBy !== 'expense_date' ||
      sortDir !== 'DESC'
  );

  const loadData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const hasQueryModifiers = Boolean(
        filterParams.search ||
          filterParams.category ||
          filterParams.date_from ||
          filterParams.date_to ||
          filterParams.budget_id ||
          filterParams.event_id ||
          filterParams.passenger_id ||
          filterParams.sort_by !== 'expense_date' ||
          filterParams.sort_dir !== 'DESC'
      );

      const healthPromise = checkDatabaseHealth({ forceRefresh });
      const bgExpOpts = {
        forceRefresh,
        onBackgroundUpdate: (fresh) => {
          if (Array.isArray(fresh) && !hasQueryModifiers) {
            setAllExpenses(fresh);
            setDirectoryExpenses(fresh);
          }
        },
      };

      if (hasQueryModifiers) {
        const [health, allExpRows, filteredExpRows, budgetRows, eventRows, passengerRows] =
          await Promise.all([
            healthPromise,
            fetchExpenses({}, bgExpOpts),
            fetchExpenses(filterParams, { forceRefresh }),
            fetchBudgets({}, { forceRefresh }),
            fetchEvents({}, { forceRefresh }),
            fetchPassengers({}, { forceRefresh }),
          ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllExpenses([]);
          setDirectoryExpenses([]);
          setBudgets([]);
          setEvents([]);
          setPassengers([]);
          return;
        }
        setAllExpenses(Array.isArray(allExpRows) ? allExpRows : []);
        setDirectoryExpenses(Array.isArray(filteredExpRows) ? filteredExpRows : []);
        setBudgets(Array.isArray(budgetRows) ? budgetRows : []);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
        setPassengers(Array.isArray(passengerRows) ? passengerRows : []);
      } else {
        const [health, allExpRows, budgetRows, eventRows, passengerRows] = await Promise.all([
          healthPromise,
          fetchExpenses({}, bgExpOpts),
          fetchBudgets({}, { forceRefresh }),
          fetchEvents({}, { forceRefresh }),
          fetchPassengers({}, { forceRefresh }),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllExpenses([]);
          setDirectoryExpenses([]);
          setBudgets([]);
          setEvents([]);
          setPassengers([]);
          return;
        }
        const expList = Array.isArray(allExpRows) ? allExpRows : [];
        setAllExpenses(expList);
        setDirectoryExpenses(expList);
        setBudgets(Array.isArray(budgetRows) ? budgetRows : []);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
        setPassengers(Array.isArray(passengerRows) ? passengerRows : []);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load expense records from TiDB.');
    } finally {
      setInitialLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    loadData({ forceRefresh: false });
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedSearch,
    categoryFilter,
    dateFrom,
    dateTo,
    budgetFilter,
    eventFilter,
    passengerFilter,
    sortBy,
    sortDir,
  ]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await loadData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setDateFrom('');
    setDateTo('');
    setBudgetFilter('');
    setEventFilter('');
    setPassengerFilter('');
    setSortBy('expense_date');
    setSortDir('DESC');
    setCurrentPage(1);
  };

  const stats = useMemo(
    () => computeExpenseDashboardStats(allExpenses),
    [allExpenses]
  );

  // Include any legacy categories found in real TiDB records in filter dropdown
  const categoryFilterOptions = useMemo(() => {
    const known = new Set(EXPENSE_CATEGORY_OPTIONS.map((o) => o.value));
    const extras = [];
    allExpenses.forEach((exp) => {
      if (exp.category && !known.has(exp.category)) {
        known.add(exp.category);
        extras.push({ value: exp.category, label: exp.category });
      }
    });
    return [{ value: '', label: 'All Categories' }, ...EXPENSE_CATEGORY_OPTIONS, ...extras];
  }, [allExpenses]);

  const totalPages = Math.max(1, Math.ceil(directoryExpenses.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedExpenses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return directoryExpenses.slice(start, start + PAGE_SIZE);
  }, [directoryExpenses, safePage]);

  const filteredTotalAmount = useMemo(
    () =>
      Math.round(
        directoryExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) * 100
      ) / 100,
    [directoryExpenses]
  );

  const exportFilterSummary = useMemo(() => {
    const parts = [];
    if (categoryFilter) parts.push(`Category: ${categoryFilter}`);
    if (dateFrom || dateTo) parts.push(`Dates: ${dateFrom || '...'} to ${dateTo || '...'}`);
    if (budgetFilter) parts.push(budgetFilter === 'NONE' ? 'Budget: Unlinked' : `Budget #${budgetFilter}`);
    if (eventFilter) parts.push(eventFilter === 'NONE' ? 'Event: Unlinked' : `Event #${eventFilter}`);
    if (passengerFilter) {
      parts.push(passengerFilter === 'NONE' ? 'Passenger: Unlinked' : `Passenger #${passengerFilter}`);
    }
    if (debouncedSearch) parts.push(`Search: "${debouncedSearch}"`);
    return parts.length ? parts.join(' | ') : 'All Recorded Expenses';
  }, [categoryFilter, dateFrom, dateTo, budgetFilter, eventFilter, passengerFilter, debouncedSearch]);

  const handleSaved = async (saved, message) => {
    setFeedback({ variant: 'success', title: 'Expense saved', message });
    setLastAffectedBudgets(Array.isArray(saved?.updated_budgets) ? saved.updated_budgets : []);
    await loadData();
  };

  const handleDeleted = async (deletedResult, message) => {
    setFeedback({ variant: 'success', title: 'Expense deleted', message });
    setLastAffectedBudgets(
      Array.isArray(deletedResult?.updated_budgets) ? deletedResult.updated_budgets : []
    );
    await loadData();
  };

  const openCreateModal = () => {
    setEditingExpense(null);
    setFormModalOpen(true);
  };

  const openEditModal = (row) => {
    setEditingExpense(row);
    setFormModalOpen(true);
  };

  const columns = [
    {
      key: 'expense_code',
      header: 'Expense ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#2563EB]">
          {row.expense_code || formatExpenseCode(row.id)}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => {
        const meta = getCategoryMeta(row.category);
        const CatIcon = meta.icon;
        return (
          <Badge variant={meta.variant} icon={CatIcon} size="sm">
            {row.category}
          </Badge>
        );
      },
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => (
        <span className="font-medium text-[#172033] block max-w-[220px] truncate">
          {row.description}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums whitespace-nowrap">
          {formatINRCurrency(row.amount)}
        </span>
      ),
    },
    {
      key: 'expense_date',
      header: 'Date',
      render: (row) => (
        <span className="text-xs text-[#64748B] whitespace-nowrap">
          {formatDate(row.expense_date)}
        </span>
      ),
    },
    {
      key: 'budget',
      header: 'Budget',
      render: (row) =>
        row.budget_id ? (
          <div className="flex items-center gap-1.5 text-xs text-[#172033]">
            <Wallet className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[140px]">
              {row.budget_name || `Budget #${row.budget_id}`}
            </span>
          </div>
        ) : (
          <span className="text-xs text-[#64748B]">—</span>
        ),
    },
    {
      key: 'event',
      header: 'Event',
      render: (row) =>
        row.event_id ? (
          <div className="flex items-center gap-1.5 text-xs text-[#172033]">
            <Calendar className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[140px]">
              {row.event_code ? `${row.event_code} · ` : ''}
              {row.event_name || `Event #${row.event_id}`}
            </span>
          </div>
        ) : (
          <span className="text-xs text-[#64748B]">—</span>
        ),
    },
    {
      key: 'passenger',
      header: 'Passenger',
      render: (row) =>
        row.passenger_id ? (
          <div className="flex items-center gap-1.5 text-xs text-[#172033]">
            <User className="w-3.5 h-3.5 text-[#142B4A] shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[140px]">
              {row.passenger_code ? `${row.passenger_code} · ` : ''}
              {row.passenger_name || `Passenger #${row.passenger_id}`}
            </span>
          </div>
        ) : (
          <span className="text-xs text-[#64748B]">—</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            icon={Eye}
            aria-label={`View details for ${row.description}`}
            onClick={() => setDetailsExpense(row)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={Pencil}
            aria-label={`Edit expense ${row.description}`}
            onClick={() => openEditModal(row)}
          />
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            aria-label={`Delete expense ${row.description}`}
            onClick={() => setDeleteTargetExpense(row)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Expense Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Track actual INR travel expenses, link to budgets, events, and passengers, and synchronize utilization in real time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            disabled={directoryExpenses.length === 0}
            onClick={() => downloadExpensesCsv(directoryExpenses)}
          >
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileText}
            disabled={directoryExpenses.length === 0}
            onClick={() => downloadExpensesPdf(directoryExpenses, exportFilterSummary)}
          >
            Export PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            disabled={!dbHealth?.connected}
            onClick={openCreateModal}
          >
            Add Expense
          </Button>
        </div>
      </div>

      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database connection required for expense management"
          message={
            dbHealth.error ||
            'Configure private TiDB credentials on the backend server to manage travel expenses.'
          }
        />
      )}

      {feedback && (
        <Notification
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {error ? (
        <ErrorState
          title="Unable to load Expense Management"
          message={error}
          retryLabel="Retry"
          onRetry={handleManualRefresh}
        />
      ) : initialLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <SkeletonTable rows={5} columns={6} />
        </div>
      ) : (
        <>
          {/* 1. Expense KPI Cards */}
          <ExpenseMetricsSection stats={stats} />

          {/* 2. Live Budget Management Synchronization & Alerts */}
          <ExpenseBudgetImpactBanner
            budgets={budgets}
            lastAffectedBudgets={lastAffectedBudgets}
          />

          {/* 3. Searchable, Filterable, Sortable, Paginated Expense Directory */}
          <Card
            title="Expense Directory"
            subtitle={`${directoryExpenses.length} matching expense${
              directoryExpenses.length === 1 ? '' : 's'
            } · Filtered total ${formatINRCurrency(filteredTotalAmount)}`}
          >
            <div className="space-y-4">
              {/* Row 1 Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-4">
                  <Input
                    label="Search Expenses"
                    icon={Search}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search ID, description, budget, event, or passenger..."
                  />
                </div>
                <div className="lg:col-span-3">
                  <Select
                    label="Category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    options={categoryFilterOptions}
                  />
                </div>
                <div className="lg:col-span-2">
                  <Input
                    label="From Date"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div className="lg:col-span-3 flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="To Date"
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {dateRangeInvalid && (
                <Notification
                  variant="error"
                  title="Invalid date range"
                  message="From Date cannot be later than To Date. Adjust the dates to filter by range."
                />
              )}

              {/* Row 2 Filters: Budget, Event, Passenger, Sort */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-3">
                  <Select
                    label="Budget"
                    value={budgetFilter}
                    onChange={(e) => setBudgetFilter(e.target.value)}
                    options={[
                      { value: '', label: 'All Budgets' },
                      { value: 'NONE', label: 'Unlinked to Budget' },
                      ...budgets.map((b) => ({
                        value: String(b.id),
                        label: b.budget_name,
                      })),
                    ]}
                  />
                </div>
                <div className="lg:col-span-3">
                  <Select
                    label="Event"
                    value={eventFilter}
                    onChange={(e) => setEventFilter(e.target.value)}
                    options={[
                      { value: '', label: 'All Events' },
                      { value: 'NONE', label: 'Unlinked to Event' },
                      ...events.map((evt) => ({
                        value: String(evt.id),
                        label: `${evt.event_code} — ${evt.event_name}`,
                      })),
                    ]}
                  />
                </div>
                <div className="lg:col-span-3">
                  <Select
                    label="Passenger"
                    value={passengerFilter}
                    onChange={(e) => setPassengerFilter(e.target.value)}
                    options={[
                      { value: '', label: 'All Passengers' },
                      { value: 'NONE', label: 'Unlinked to Passenger' },
                      ...passengers.map((p) => ({
                        value: String(p.id),
                        label: `${p.passenger_code} — ${p.full_name}`,
                      })),
                    ]}
                  />
                </div>
                <div className="lg:col-span-3 flex items-end gap-2">
                  <div className="flex-1">
                    <Select
                      label="Sort By"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      options={EXPENSE_SORT_OPTIONS}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    icon={ArrowUpDown}
                    aria-label={`Toggle sort direction (currently ${sortDir})`}
                    onClick={() => setSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'))}
                  >
                    {sortDir}
                  </Button>
                </div>
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between rounded-lg bg-[#F6F8FC] border border-[#E2E8F0] px-3 py-2 text-xs">
                  <span className="text-[#64748B]">
                    Showing <strong className="text-[#172033]">{directoryExpenses.length}</strong> of{' '}
                    <strong className="text-[#172033]">{allExpenses.length}</strong> total expenses · Filtered total{' '}
                    <strong className="text-[#172033]">{formatINRCurrency(filteredTotalAmount)}</strong>
                  </span>
                  <Button variant="ghost" size="sm" icon={RotateCcw} onClick={handleClearFilters}>
                    Clear Filters
                  </Button>
                </div>
              )}

              {directoryExpenses.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title={
                    allExpenses.length === 0
                      ? 'No actual expenses recorded yet'
                      : 'No expenses match your active filters'
                  }
                  description={
                    allExpenses.length === 0
                      ? dbHealth?.connected
                        ? 'Log your first travel expense in INR to track spending and update linked budget utilization.'
                        : 'Once TiDB is connected, recorded travel expenses will appear here.'
                      : 'Adjust or clear your search, category, date range, or association filters.'
                  }
                  actionLabel={
                    allExpenses.length === 0
                      ? dbHealth?.connected
                        ? 'Add Expense'
                        : undefined
                      : 'Clear Filters'
                  }
                  onAction={
                    allExpenses.length === 0
                      ? dbHealth?.connected
                        ? openCreateModal
                        : undefined
                      : handleClearFilters
                  }
                />
              ) : (
                <>
                  <DataTable
                    columns={columns}
                    data={paginatedExpenses}
                    onRowClick={(row) => setDetailsExpense(row)}
                  />

                  {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                      <span>
                        Showing{' '}
                        <strong className="text-[#172033]">
                          {(safePage - 1) * PAGE_SIZE + 1}–
                          {Math.min(safePage * PAGE_SIZE, directoryExpenses.length)}
                        </strong>{' '}
                        of <strong className="text-[#172033]">{directoryExpenses.length}</strong>{' '}
                        expenses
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
                          icon={ChevronRight}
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

          {/* 4. Genuine Expense Analytics Visualizations */}
          <ExpenseAnalyticsSection expenses={directoryExpenses} budgets={budgets} />
        </>
      )}

      <ExpenseFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        expense={editingExpense}
        budgets={budgets}
        events={events}
        passengers={passengers}
        onSaved={handleSaved}
      />

      <ExpenseDetailsModal
        isOpen={Boolean(detailsExpense)}
        onClose={() => setDetailsExpense(null)}
        expense={detailsExpense}
        onEdit={(row) => openEditModal(row)}
        onDelete={(row) => setDeleteTargetExpense(row)}
      />

      <ExpenseDeleteModal
        isOpen={Boolean(deleteTargetExpense)}
        onClose={() => setDeleteTargetExpense(null)}
        expense={deleteTargetExpense}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
