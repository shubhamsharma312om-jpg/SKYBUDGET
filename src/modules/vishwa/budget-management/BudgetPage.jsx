/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet,
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  Search,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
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
  BUDGET_SORT_OPTIONS,
  BUDGET_STATUS_FILTER_OPTIONS,
  buildBudgetAlerts,
  calculateBudgetMetrics,
  computeBudgetDashboardStats,
  formatBudgetCode,
  formatINRCurrency,
  getBudgetStatusVariant,
  getUtilizationBarColor,
} from './budgetUtils';
import BudgetMetricsSection from './components/BudgetMetricsSection';
import BudgetAlertsSection from './components/BudgetAlertsSection';
import BudgetUtilizationCharts from './components/BudgetUtilizationCharts';
import BudgetFormModal from './components/BudgetFormModal';
import BudgetDetailsModal from './components/BudgetDetailsModal';
import BudgetDeleteModal from './components/BudgetDeleteModal';

const PAGE_SIZE = 8;

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All Types' },
  { value: 'EVENT', label: 'Event Budgets' },
  { value: 'INDIVIDUAL', label: 'Individual Budgets' },
];

export default function BudgetPage() {
  const savedUi = useMemo(() => getUiState('budgets', {}), []);
  const initBudgets = useMemo(() => getCachedBudgets(), []);
  const initExpenses = useMemo(() => getCachedExpenses(), []);
  const initEvents = useMemo(() => getCachedEvents(), []);
  const initPassengers = useMemo(() => getCachedPassengers(), []);
  const hasWarmCache = initBudgets.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [allBudgets, setAllBudgets] = useState(() => (initBudgets.hasData ? initBudgets.data : []));
  const [directoryBudgets, setDirectoryBudgets] = useState(() =>
    initBudgets.hasData ? initBudgets.data : []
  );
  const [expenses, setExpenses] = useState(() => (initExpenses.hasData ? initExpenses.data : []));
  const [events, setEvents] = useState(() => (initEvents.hasData ? initEvents.data : []));
  const [passengers, setPassengers] = useState(() =>
    initPassengers.hasData ? initPassengers.data : []
  );

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Search, Filters, Sorting, Pagination
  const [searchTerm, setSearchTerm] = useState(savedUi.searchTerm || '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedUi.searchTerm || '').trim());
  const [typeFilter, setTypeFilter] = useState(savedUi.typeFilter || '');
  const [statusFilter, setStatusFilter] = useState(savedUi.statusFilter || '');
  const [sortBy, setSortBy] = useState(savedUi.sortBy || 'created_at');
  const [sortDir, setSortDir] = useState(savedUi.sortDir || 'DESC');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setUiState('budgets', { searchTerm, typeFilter, statusFilter, sortBy, sortDir });
  }, [searchTerm, typeFilter, statusFilter, sortBy, sortDir]);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [detailsBudget, setDetailsBudget] = useState(null);
  const [deleteTargetBudget, setDeleteTargetBudget] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const filterParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      budget_type: typeFilter || undefined,
      status: statusFilter || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
    }),
    [debouncedSearch, typeFilter, statusFilter, sortBy, sortDir]
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() || typeFilter || statusFilter || sortBy !== 'created_at' || sortDir !== 'DESC'
  );

  const loadData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const hasQueryModifiers = Boolean(
        filterParams.search ||
          filterParams.budget_type ||
          filterParams.status ||
          filterParams.sort_by !== 'created_at' ||
          filterParams.sort_dir !== 'DESC'
      );

      const healthPromise = checkDatabaseHealth({ forceRefresh });
      const bgBudgetOpts = {
        forceRefresh,
        onBackgroundUpdate: (fresh) => {
          if (Array.isArray(fresh) && !hasQueryModifiers) {
            setAllBudgets(fresh);
            setDirectoryBudgets(fresh);
          }
        },
      };

      if (hasQueryModifiers) {
        const [health, allBudgetRows, filteredBudgetRows, expenseRows, eventRows, passengerRows] =
          await Promise.all([
            healthPromise,
            fetchBudgets({}, bgBudgetOpts),
            fetchBudgets(filterParams, { forceRefresh }),
            fetchExpenses({}, { forceRefresh }),
            fetchEvents({}, { forceRefresh }),
            fetchPassengers({}, { forceRefresh }),
          ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllBudgets([]);
          setDirectoryBudgets([]);
          setExpenses([]);
          setEvents([]);
          setPassengers([]);
          return;
        }
        setAllBudgets(Array.isArray(allBudgetRows) ? allBudgetRows : []);
        setDirectoryBudgets(Array.isArray(filteredBudgetRows) ? filteredBudgetRows : []);
        setExpenses(Array.isArray(expenseRows) ? expenseRows : []);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
        setPassengers(Array.isArray(passengerRows) ? passengerRows : []);
      } else {
        const [health, allBudgetRows, expenseRows, eventRows, passengerRows] = await Promise.all([
          healthPromise,
          fetchBudgets({}, bgBudgetOpts),
          fetchExpenses({}, { forceRefresh }),
          fetchEvents({}, { forceRefresh }),
          fetchPassengers({}, { forceRefresh }),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllBudgets([]);
          setDirectoryBudgets([]);
          setExpenses([]);
          setEvents([]);
          setPassengers([]);
          return;
        }
        const budgetList = Array.isArray(allBudgetRows) ? allBudgetRows : [];
        setAllBudgets(budgetList);
        setDirectoryBudgets(budgetList);
        setExpenses(Array.isArray(expenseRows) ? expenseRows : []);
        setEvents(Array.isArray(eventRows) ? eventRows : []);
        setPassengers(Array.isArray(passengerRows) ? passengerRows : []);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load budgets from TiDB.');
    } finally {
      setInitialLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    loadData({ forceRefresh: false });
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, typeFilter, statusFilter, sortBy, sortDir]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await loadData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setTypeFilter('');
    setStatusFilter('');
    setSortBy('created_at');
    setSortDir('DESC');
    setCurrentPage(1);
  };

  const dashboardStats = useMemo(
    () => computeBudgetDashboardStats(allBudgets, expenses),
    [allBudgets, expenses]
  );

  const budgetAlerts = useMemo(() => buildBudgetAlerts(allBudgets), [allBudgets]);

  const totalPages = Math.max(1, Math.ceil(directoryBudgets.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBudgets = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return directoryBudgets.slice(start, start + PAGE_SIZE);
  }, [directoryBudgets, safePage]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setFormModalOpen(true);
  };

  const openEditModal = (budgetRow) => {
    setEditingBudget(budgetRow);
    setFormModalOpen(true);
  };

  const handleSaved = async (_saved, message) => {
    setFeedback({ variant: 'success', title: 'Budget saved', message });
    await loadData();
  };

  const handleDeleted = async (_deleted, message) => {
    setFeedback({ variant: 'success', title: 'Budget removed', message });
    await loadData();
  };

  const columns = [
    {
      key: 'budget_code',
      header: 'Budget ID',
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
            <p className="text-[11px] text-[#64748B]">Created {formatDate(row.created_at)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'budget_type',
      header: 'Budget Type',
      render: (row) => (
        <Badge variant={row.budget_type === 'EVENT' ? 'info' : 'navy'} size="sm">
          {row.budget_type === 'EVENT' ? 'Event' : 'Individual'}
        </Badge>
      ),
    },
    {
      key: 'owner',
      header: 'Passenger / Event',
      render: (row) => {
        if (row.budget_type === 'EVENT') {
          return (
            <div className="flex items-start gap-1.5 min-w-[160px]">
              <Calendar className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#172033] truncate">
                  {row.event_code ? `${row.event_code} · ` : ''}
                  {row.event_name || 'Unlinked Event'}
                </p>
                {row.source_city && row.destination_city && (
                  <p className="text-[11px] text-[#64748B]">
                    {row.source_city} → {row.destination_city}
                  </p>
                )}
              </div>
            </div>
          );
        }
        return (
          <div className="flex items-start gap-1.5 min-w-[160px]">
            <User className="w-3.5 h-3.5 text-[#142B4A] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#172033] truncate">
                {row.passenger_code ? `${row.passenger_code} · ` : ''}
                {row.passenger_name || 'Unlinked Passenger'}
              </p>
              {row.passenger_email && (
                <p className="text-[11px] text-[#64748B] truncate">{row.passenger_email}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'allocated_amount',
      header: 'Allocated',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums whitespace-nowrap">
          {formatINRCurrency(row.allocated_amount)}
        </span>
      ),
    },
    {
      key: 'actual_expenses',
      header: 'Actual Expenses',
      align: 'right',
      render: (row) => {
        const m = calculateBudgetMetrics(row);
        return (
          <div className="text-right tabular-nums whitespace-nowrap">
            <span className="font-semibold text-[#2563EB]">
              {formatINRCurrency(m.actualExpenses)}
            </span>
            <p className="text-[11px] text-[#64748B]">
              {m.expensesCount} txn{m.expensesCount === 1 ? '' : 's'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'remaining_balance',
      header: 'Remaining',
      align: 'right',
      render: (row) => {
        const m = calculateBudgetMetrics(row);
        return (
          <span
            className={`font-semibold tabular-nums whitespace-nowrap ${
              m.remainingBalance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
            }`}
          >
            {formatINRCurrency(m.remainingBalance)}
          </span>
        );
      },
    },
    {
      key: 'utilization_pct',
      header: 'Utilization',
      render: (row) => {
        const m = calculateBudgetMetrics(row);
        const barWidth =
          m.utilizationPct === null ? 100 : Math.min(Math.max(m.utilizationPct, 0), 100);
        const barColor = getUtilizationBarColor(m.alertLevel);
        return (
          <div className="w-28 space-y-1">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className={`font-semibold ${m.isOverspent ? 'text-[#DC2626]' : 'text-[#172033]'}`}>
                {m.utilizationPct === null ? 'Zero Cap' : `${m.utilizationPct}%`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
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
      render: (row) => {
        const m = calculateBudgetMetrics(row);
        return (
          <Badge variant={getBudgetStatusVariant(m.alertLevel)} size="sm" dot>
            {m.status}
          </Badge>
        );
      },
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
            aria-label={`View details for ${row.budget_name}`}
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Budget Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Allocate INR budgets for individual passengers and events, track real expenses, and monitor utilization thresholds.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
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
            Create Budget
          </Button>
        </div>
      </div>

      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database connection required for budget management"
          message={
            dbHealth.error ||
            'Configure private TiDB credentials on the backend server to manage budgets.'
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
          title="Unable to load Budget Management"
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
          {/* 1. Budget Dashboard KPIs */}
          <BudgetMetricsSection stats={dashboardStats} />

          {/* 2. Genuine Threshold Alerts */}
          <BudgetAlertsSection
            alerts={budgetAlerts}
            totalBudgets={allBudgets.length}
            onInspectBudget={(budgetRow) => setDetailsBudget(budgetRow)}
          />

          {/* 3. Utilization Charts */}
          <BudgetUtilizationCharts budgets={allBudgets} />

          {/* 4. Searchable, Filterable, Sortable, Paginated Budget Directory */}
          <Card
            title="Budget Directory"
            subtitle={`${directoryBudgets.length} matching budget${
              directoryBudgets.length === 1 ? '' : 's'
            } stored in TiDB`}
          >
            <div className="space-y-4">
              {/* Filter & Search Toolbar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-4">
                  <Input
                    label="Search Budgets"
                    icon={Search}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search budget ID, name, passenger, or event..."
                  />
                </div>
                <div className="lg:col-span-2">
                  <Select
                    label="Budget Type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    options={TYPE_FILTER_OPTIONS}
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
                    Showing <strong className="text-[#172033]">{directoryBudgets.length}</strong> of{' '}
                    <strong className="text-[#172033]">{allBudgets.length}</strong> total budgets
                  </span>
                  <Button variant="ghost" size="sm" icon={RotateCcw} onClick={handleClearFilters}>
                    Reset Filters
                  </Button>
                </div>
              )}

              {directoryBudgets.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title={
                    allBudgets.length === 0
                      ? 'No travel budgets created yet'
                      : 'No budgets match your active filters'
                  }
                  description={
                    allBudgets.length === 0
                      ? dbHealth?.connected
                        ? 'Create an Individual or Event budget in INR to start tracking allocations against actual travel expenses.'
                        : 'Once TiDB is connected, your budget allocations will appear here.'
                      : 'Try adjusting or clearing your search query, type filter, or status filter.'
                  }
                  actionLabel={
                    allBudgets.length === 0
                      ? dbHealth?.connected
                        ? 'Create Budget'
                        : undefined
                      : 'Reset Filters'
                  }
                  onAction={
                    allBudgets.length === 0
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
                    data={paginatedBudgets}
                    onRowClick={(row) => setDetailsBudget(row)}
                  />

                  {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                      <span>
                        Showing{' '}
                        <strong className="text-[#172033]">
                          {(safePage - 1) * PAGE_SIZE + 1}–
                          {Math.min(safePage * PAGE_SIZE, directoryBudgets.length)}
                        </strong>{' '}
                        of <strong className="text-[#172033]">{directoryBudgets.length}</strong>{' '}
                        budgets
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
        </>
      )}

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
    </div>
  );
}
