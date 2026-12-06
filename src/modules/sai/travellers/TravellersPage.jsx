/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  ListFilter,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Search,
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
  SkeletonCard,
  SkeletonTable,
} from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import {
  checkDatabaseHealth,
  fetchPassengers,
  getCachedDatabaseHealth,
  getCachedPassengers,
} from '../../../services/travelApiService';
import { getUiState, setUiState } from '../../../services/dataCacheService';
import PassengerMetricsSection from './components/PassengerMetricsSection';
import PassengerFormModal from './components/PassengerFormModal';
import PassengerProfileModal from './components/PassengerProfileModal';
import PassengerDeleteModal from './components/PassengerDeleteModal';
import {
  AIRLINE_OPTIONS,
  CLASS_OPTIONS,
  PARTICIPATION_FILTER_OPTIONS,
  formatAirlineLabel,
} from './components/passengerUtils';

const PAGE_SIZE = 8;

const SORT_OPTIONS = [
  { value: 'created_at', label: 'Registration Date' },
  { value: 'passenger_code', label: 'Passenger ID' },
  { value: 'full_name', label: 'Full Name' },
  { value: 'preferred_airline', label: 'Preferred Airline' },
  { value: 'preferred_class', label: 'Preferred Class' },
  { value: 'assigned_events_count', label: 'Assigned Events' },
];

export default function TravellersPage() {
  const savedUi = useMemo(() => getUiState('travellers', {}), []);
  const initialPaxCache = useMemo(() => getCachedPassengers(), []);
  const hasWarmCache = initialPaxCache.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [allPassengers, setAllPassengers] = useState(() =>
    initialPaxCache.hasData ? initialPaxCache.data : []
  );
  const [directoryPassengers, setDirectoryPassengers] = useState(() =>
    initialPaxCache.hasData ? initialPaxCache.data : []
  );

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Search, Filter & Sort state
  const [searchTerm, setSearchTerm] = useState(savedUi.searchTerm || '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedUi.searchTerm || '').trim());
  const [airlineFilter, setAirlineFilter] = useState(savedUi.airlineFilter || '');
  const [classFilter, setClassFilter] = useState(savedUi.classFilter || '');
  const [participationFilter, setParticipationFilter] = useState(savedUi.participationFilter || '');
  const [sortBy, setSortBy] = useState(savedUi.sortBy || 'created_at');
  const [sortDir, setSortDir] = useState(savedUi.sortDir || 'DESC');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setUiState('travellers', {
      searchTerm,
      airlineFilter,
      classFilter,
      participationFilter,
      sortBy,
      sortDir,
    });
  }, [searchTerm, airlineFilter, classFilter, participationFilter, sortBy, sortDir]);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPassenger, setEditingPassenger] = useState(null);
  const [profilePassenger, setProfilePassenger] = useState(null);
  const [deleteTargetPassenger, setDeleteTargetPassenger] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const filterParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      preferred_airline: airlineFilter || undefined,
      preferred_class: classFilter || undefined,
      participation: participationFilter || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
    }),
    [debouncedSearch, airlineFilter, classFilter, participationFilter, sortBy, sortDir]
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() || airlineFilter || classFilter || participationFilter
  );

  const loadAllData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const needsFilteredQuery = Boolean(
        filterParams.search ||
          filterParams.preferred_airline ||
          filterParams.preferred_class ||
          filterParams.participation ||
          filterParams.sort_by !== 'created_at' ||
          filterParams.sort_dir !== 'DESC'
      );

      const healthPromise = checkDatabaseHealth({ forceRefresh });
      const reqOpts = {
        forceRefresh,
        onBackgroundUpdate: (fresh) => {
          if (Array.isArray(fresh) && !needsFilteredQuery) {
            setAllPassengers(fresh);
            setDirectoryPassengers(fresh);
          }
        },
      };

      if (needsFilteredQuery) {
        const [health, allList, filteredList] = await Promise.all([
          healthPromise,
          fetchPassengers({}, reqOpts),
          fetchPassengers(filterParams, { forceRefresh }),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllPassengers([]);
          setDirectoryPassengers([]);
          return;
        }
        setAllPassengers(Array.isArray(allList) ? allList : []);
        setDirectoryPassengers(Array.isArray(filteredList) ? filteredList : []);
      } else {
        const [health, allList] = await Promise.all([
          healthPromise,
          fetchPassengers({}, reqOpts),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllPassengers([]);
          setDirectoryPassengers([]);
          return;
        }
        const normalized = Array.isArray(allList) ? allList : [];
        setAllPassengers(normalized);
        setDirectoryPassengers(normalized);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load passengers from TiDB.');
    } finally {
      setInitialLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    loadAllData({ forceRefresh: false });
  }, [loadAllData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, airlineFilter, classFilter, participationFilter, sortBy, sortDir]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await loadAllData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setAirlineFilter('');
    setClassFilter('');
    setParticipationFilter('');
    setSortBy('created_at');
    setSortDir('DESC');
    setCurrentPage(1);
  };

  // Compute 5 KPI cards strictly from unique passenger records (never double-counting)
  const passengerStats = useMemo(() => {
    let assigned = 0;
    let unassigned = 0;
    let individual = 0;
    let group = 0;

    allPassengers.forEach((p) => {
      const eventCount = Number(p.assigned_events_count || 0);
      if (eventCount > 0) {
        assigned += 1;
      } else {
        unassigned += 1;
      }
      if (p.has_individual_event) individual += 1;
      if (p.has_group_event) group += 1;
    });

    return {
      total: allPassengers.length,
      assigned,
      unassigned,
      individual,
      group,
    };
  }, [allPassengers]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(directoryPassengers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPassengers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return directoryPassengers.slice(start, start + PAGE_SIZE);
  }, [directoryPassengers, safePage]);

  const pageStartIdx = directoryPassengers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const pageEndIdx = Math.min(safePage * PAGE_SIZE, directoryPassengers.length);

  const handleOpenCreate = () => {
    setEditingPassenger(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (pax) => {
    setEditingPassenger(pax);
    setFormModalOpen(true);
  };

  const handlePassengerSaved = async (_saved, message) => {
    setFeedback({ variant: 'success', title: 'Saved to TiDB', message });
    await loadAllData();
  };

  const handlePassengerDeleted = async (_deleted, message) => {
    setFeedback({ variant: 'success', title: 'Passenger deleted', message });
    await loadAllData();
  };

  const columns = useMemo(
    () => [
      {
        key: 'passenger_code',
        header: 'Passenger ID',
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-[#2563EB] whitespace-nowrap">
            {row.passenger_code}
          </span>
        ),
      },
      {
        key: 'full_name',
        header: 'Full Name',
        render: (row) => (
          <span className="font-semibold text-[#172033] whitespace-nowrap">{row.full_name}</span>
        ),
      },
      {
        key: 'email',
        header: 'Email',
        render: (row) => (
          <span className="text-xs text-[#64748B] break-all">{row.email || '—'}</span>
        ),
      },
      {
        key: 'phone',
        header: 'Phone',
        render: (row) => (
          <span className="text-xs text-[#64748B] whitespace-nowrap">{row.phone || '—'}</span>
        ),
      },
      {
        key: 'gender',
        header: 'Gender',
        render: (row) => (
          <span className="text-xs text-[#64748B] whitespace-nowrap">{row.gender || '—'}</span>
        ),
      },
      {
        key: 'date_of_birth',
        header: 'Date of Birth',
        render: (row) => (
          <span className="text-xs text-[#64748B] whitespace-nowrap">
            {row.date_of_birth ? formatDate(row.date_of_birth) : '—'}
          </span>
        ),
      },
      {
        key: 'preferred_airline',
        header: 'Preferred Airline',
        render: (row) => (
          <span className="text-xs text-[#172033] whitespace-nowrap">
            {row.preferred_airline ? formatAirlineLabel(row.preferred_airline) : '—'}
          </span>
        ),
      },
      {
        key: 'preferred_class',
        header: 'Preferred Class',
        render: (row) => (
          <span className="text-xs text-[#172033] whitespace-nowrap">
            {row.preferred_class || '—'}
          </span>
        ),
      },
      {
        key: 'assigned_events',
        header: 'Assigned Events',
        render: (row) => {
          const events = Array.isArray(row.assigned_events) ? row.assigned_events : [];
          if (events.length === 0) {
            return (
              <Badge variant="neutral" size="sm">
                Unassigned
              </Badge>
            );
          }
          return (
            <div className="flex flex-wrap items-center gap-1 min-w-[120px]">
              <Badge variant="info" size="sm">
                {events.length} {events.length === 1 ? 'event' : 'events'}
              </Badge>
              <span className="text-[11px] font-mono text-[#64748B]">
                {events
                  .slice(0, 2)
                  .map((e) => e.event_code)
                  .join(', ')}
                {events.length > 2 ? ` +${events.length - 2}` : ''}
              </span>
            </div>
          );
        },
      },
      {
        key: 'created_at',
        header: 'Registered',
        render: (row) => (
          <span className="text-xs text-[#64748B] whitespace-nowrap">
            {row.created_at ? formatDate(row.created_at) : '—'}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (row) => (
          <div
            className="inline-flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Eye}
              aria-label={`View profile for ${row.full_name}`}
              onClick={() => setProfilePassenger(row)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Pencil}
              aria-label={`Edit ${row.full_name}`}
              onClick={() => handleOpenEdit(row)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Trash2}
              aria-label={`Delete ${row.full_name}`}
              onClick={() => setDeleteTargetPassenger(row)}
            />
          </div>
        ),
      },
    ],
    []
  );

  const airlineFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Airlines' },
      { value: 'NONE', label: 'No Preference' },
      ...AIRLINE_OPTIONS.filter((opt) => opt.value !== ''),
    ],
    []
  );

  const classFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Classes' },
      { value: 'NONE', label: 'Any Class (Unset)' },
      ...CLASS_OPTIONS.filter((opt) => opt.value !== ''),
    ],
    []
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Passenger Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Register travellers, inspect passenger profiles, manage event assignments, and review linked budgets & expenses in TiDB.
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
            onClick={handleOpenCreate}
          >
            Add Passenger
          </Button>
        </div>
      </div>

      {/* Status Banners */}
      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database connection required"
          message={
            dbHealth.error ||
            'SKYBUDGET backend could not connect to TiDB Cloud. Configure private credentials on the server to manage passengers.'
          }
        />
      )}

      {error && (
        <Notification
          variant="error"
          title="Passenger operation error"
          message={error}
          onDismiss={() => setError('')}
        />
      )}

      {feedback && (
        <Notification
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 5 KPI Cards */}
      {initialLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : (
        <PassengerMetricsSection stats={passengerStats} />
      )}

      {/* Directory Table */}
      <Card
        title="Passenger Directory"
        subtitle="Click any passenger row to view complete profile, event assignments, travel history, and financial overview"
        action={
          hasActiveFilters || sortBy !== 'created_at' || sortDir !== 'DESC' ? (
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={handleClearFilters}>
              Clear Filters
            </Button>
          ) : null
        }
      >
        {/* Search, Filter & Sort Controls */}
        <div className="mb-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="sm:col-span-2">
              <Input
                type="search"
                size="sm"
                icon={Search}
                label="Search Passengers"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, ID (P0001), email, or phone..."
              />
            </div>

            <Select
              size="sm"
              label="Preferred Airline"
              value={airlineFilter}
              onChange={(e) => setAirlineFilter(e.target.value)}
              options={airlineFilterOptions}
            />

            <Select
              size="sm"
              label="Preferred Class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              options={classFilterOptions}
            />

            <Select
              size="sm"
              label="Event Participation"
              value={participationFilter}
              onChange={(e) => setParticipationFilter(e.target.value)}
              options={PARTICIPATION_FILTER_OPTIONS}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <ListFilter className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>
                Showing <strong className="text-[#172033]">{directoryPassengers.length}</strong>{' '}
                {directoryPassengers.length === 1 ? 'passenger' : 'passengers'}
                {hasActiveFilters ? ' matching active filters' : ' in TiDB'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B] whitespace-nowrap">Sort by:</span>
              <div className="w-44">
                <Select
                  size="sm"
                  aria-label="Sort passengers by"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  options={SORT_OPTIONS}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                icon={ArrowUpDown}
                onClick={() => setSortDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'))}
              >
                {sortDir === 'ASC' ? 'Asc' : 'Desc'}
              </Button>
            </div>
          </div>
        </div>

        {/* Table Content */}
        {initialLoading ? (
          <SkeletonTable rows={5} columns={7} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={paginatedPassengers}
              keyField="id"
              onRowClick={(row) => setProfilePassenger(row)}
              emptyState={
                <EmptyState
                  icon={Users}
                  title={
                    hasActiveFilters
                      ? 'No passengers match your filters'
                      : 'No passengers registered yet'
                  }
                  description={
                    hasActiveFilters
                      ? 'Adjust your search query or clear filters to display all passengers.'
                      : dbHealth?.connected
                      ? 'Add your first passenger using only their full name — email, phone, DOB, gender, and flight preferences are optional.'
                      : 'Connect to TiDB Cloud to view and register passengers.'
                  }
                  actionLabel={
                    hasActiveFilters
                      ? 'Clear Filters'
                      : dbHealth?.connected
                      ? 'Add Passenger'
                      : undefined
                  }
                  onAction={
                    hasActiveFilters
                      ? handleClearFilters
                      : dbHealth?.connected
                      ? handleOpenCreate
                      : undefined
                  }
                />
              }
            />

            {/* Pagination */}
            {directoryPassengers.length > PAGE_SIZE && (
              <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#64748B]">
                <span>
                  Displaying <strong className="text-[#172033]">{pageStartIdx}</strong>–
                  <strong className="text-[#172033]">{pageEndIdx}</strong> of{' '}
                  <strong className="text-[#172033]">{directoryPassengers.length}</strong>{' '}
                  passengers
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="px-2 font-semibold text-[#172033] tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button
                    type="button"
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
      </Card>

      {/* Register / Edit Passenger Modal */}
      <PassengerFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingPassenger(null);
        }}
        initialPassenger={editingPassenger}
        onSaved={handlePassengerSaved}
      />

      {/* Detailed Passenger Profile & Event Assignment Modal */}
      <PassengerProfileModal
        isOpen={Boolean(profilePassenger)}
        onClose={() => setProfilePassenger(null)}
        passenger={profilePassenger}
        onEdit={(pax) => handleOpenEdit(pax)}
        onDelete={(pax) => setDeleteTargetPassenger(pax)}
        onUpdated={loadAllData}
      />

      {/* Safe Deletion Modal */}
      <PassengerDeleteModal
        isOpen={Boolean(deleteTargetPassenger)}
        onClose={() => setDeleteTargetPassenger(null)}
        passenger={deleteTargetPassenger}
        onDeleted={handlePassengerDeleted}
        onDependenciesUpdated={loadAllData}
      />
    </div>
  );
}
