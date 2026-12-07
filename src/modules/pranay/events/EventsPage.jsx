/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Plus,
  RefreshCw,
  Eye,
  Edit3,
  Trash2,
  ListFilter,
  ArrowUpDown,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Search,
  Compass,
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
  fetchEvents,
  fetchPassengers,
  getCachedDatabaseHealth,
  getCachedEvents,
  getCachedPassengers,
} from '../../../services/travelApiService';
import { getUiState, setUiState } from '../../../services/dataCacheService';
import EventMetricsSection from './components/EventMetricsSection';
import EventCalendarView from './components/EventCalendarView';
import EventFormModal from './components/EventFormModal';
import EventDetailsModal from './components/EventDetailsModal';
import EventDeleteModal from './components/EventDeleteModal';
import {
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
  getEventStatusVariant,
  isUpcomingEvent,
  normalizeDisplayStatus,
} from './components/eventStatusUtils';

const PAGE_SIZE = 8;

const SORT_OPTIONS = [
  { value: 'departure_date', label: 'Departure Date' },
  { value: 'event_name', label: 'Event Name' },
  { value: 'event_code', label: 'Event ID' },
  { value: 'passenger_count', label: 'Passenger Count' },
  { value: 'status', label: 'Status' },
];

const TRAVEL_TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All Travel Types' },
  { value: 'INDIVIDUAL', label: 'Individual' },
  { value: 'GROUP', label: 'Group' },
];

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function EventsPage() {
  const navigate = useNavigate();
  const savedUi = useMemo(() => getUiState('events', {}), []);
  const initialEventsCache = useMemo(() => getCachedEvents(), []);
  const initialPassengersCache = useMemo(() => getCachedPassengers(), []);
  const hasWarmCache = initialEventsCache.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [allEvents, setAllEvents] = useState(() =>
    initialEventsCache.hasData ? initialEventsCache.data : []
  );
  const [directoryEvents, setDirectoryEvents] = useState(() =>
    initialEventsCache.hasData ? initialEventsCache.data : []
  );
  const [passengers, setPassengers] = useState(() =>
    initialPassengersCache.hasData ? initialPassengersCache.data : []
  );

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [filtering, setFiltering] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Active tab: 'directory' | 'calendar'
  const [activeView, setActiveView] = useState(savedUi.activeView || 'directory');

  // Filter & Sort state
  const [searchTerm, setSearchTerm] = useState(savedUi.searchTerm || '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedUi.searchTerm || '').trim());
  const [eventTypeFilter, setEventTypeFilter] = useState(savedUi.eventTypeFilter || '');
  const [travelTypeFilter, setTravelTypeFilter] = useState(savedUi.travelTypeFilter || '');
  const [statusFilter, setStatusFilter] = useState(savedUi.statusFilter || '');
  const [departureDateFilter, setDepartureDateFilter] = useState(savedUi.departureDateFilter || '');
  const [sortBy, setSortBy] = useState(savedUi.sortBy || 'departure_date');
  const [sortDir, setSortDir] = useState(savedUi.sortDir || 'ASC');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setUiState('events', {
      activeView,
      searchTerm,
      eventTypeFilter,
      travelTypeFilter,
      statusFilter,
      departureDateFilter,
      sortBy,
      sortDir,
    });
  }, [
    activeView,
    searchTerm,
    eventTypeFilter,
    travelTypeFilter,
    statusFilter,
    departureDateFilter,
    sortBy,
    sortDir,
  ]);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [detailsEvent, setDetailsEvent] = useState(null);
  const [deleteTargetEvent, setDeleteTargetEvent] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const filterParams = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      event_type: eventTypeFilter || undefined,
      travel_type: travelTypeFilter || undefined,
      status: statusFilter || undefined,
      departure_date: departureDateFilter || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
    }),
    [
      debouncedSearch,
      eventTypeFilter,
      travelTypeFilter,
      statusFilter,
      departureDateFilter,
      sortBy,
      sortDir,
    ]
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      eventTypeFilter ||
      travelTypeFilter ||
      statusFilter ||
      departureDateFilter
  );

  const loadAllData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const hasFilters = Boolean(
        filterParams.search ||
          filterParams.event_type ||
          filterParams.travel_type ||
          filterParams.status ||
          filterParams.departure_date ||
          filterParams.sort_by !== 'departure_date' ||
          filterParams.sort_dir !== 'ASC'
      );

      const healthPromise = checkDatabaseHealth({ forceRefresh });
      const reqOpts = {
        forceRefresh,
        onBackgroundUpdate: (fresh) => {
          if (Array.isArray(fresh) && !hasFilters) {
            setAllEvents(fresh);
            setDirectoryEvents(fresh);
          }
        },
      };

      if (hasFilters) {
        const [health, allData, filteredData, passengersData] = await Promise.all([
          healthPromise,
          fetchEvents({}, reqOpts),
          fetchEvents(filterParams, { forceRefresh }),
          fetchPassengers({}, { forceRefresh }),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllEvents([]);
          setDirectoryEvents([]);
          setPassengers([]);
          return;
        }
        setAllEvents(Array.isArray(allData) ? allData : []);
        setDirectoryEvents(Array.isArray(filteredData) ? filteredData : []);
        setPassengers(Array.isArray(passengersData) ? passengersData : []);
      } else {
        const [health, allData, passengersData] = await Promise.all([
          healthPromise,
          fetchEvents({}, reqOpts),
          fetchPassengers({}, { forceRefresh }),
        ]);
        setDbHealth(health);
        if (!health.connected) {
          setAllEvents([]);
          setDirectoryEvents([]);
          setPassengers([]);
          return;
        }
        const list = Array.isArray(allData) ? allData : [];
        setAllEvents(list);
        setDirectoryEvents(list);
        setPassengers(Array.isArray(passengersData) ? passengersData : []);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load events from TiDB.');
    } finally {
      setInitialLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    loadAllData({ forceRefresh: false });
  }, [loadAllData]);

  // Reset pagination whenever filtered set changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, eventTypeFilter, travelTypeFilter, statusFilter, departureDateFilter, sortBy, sortDir]);

  const handleManualRefresh = async () => {
    setFiltering(true);
    await loadAllData({ forceRefresh: true });
    setFiltering(false);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setEventTypeFilter('');
    setTravelTypeFilter('');
    setStatusFilter('');
    setDepartureDateFilter('');
    setSortBy('departure_date');
    setSortDir('ASC');
    setCurrentPage(1);
  };

  // Compute 6 Dashboard KPIs strictly from real TiDB records
  const eventStats = useMemo(() => {
    const todayIso = getTodayIso();
    let upcoming = 0;
    let ongoing = 0;
    let completed = 0;
    let individual = 0;
    let group = 0;

    allEvents.forEach((evt) => {
      const status = normalizeDisplayStatus(evt.status);
      if (isUpcomingEvent(evt, todayIso)) upcoming += 1;
      if (status === 'Ongoing') ongoing += 1;
      if (status === 'Completed') completed += 1;
      if (evt.travel_type === 'GROUP') {
        group += 1;
      } else {
        individual += 1;
      }
    });

    return {
      total: allEvents.length,
      upcoming,
      ongoing,
      completed,
      individual,
      group,
    };
  }, [allEvents]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(directoryEvents.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEvents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return directoryEvents.slice(start, start + PAGE_SIZE);
  }, [directoryEvents, safePage]);

  const pageStartIdx = directoryEvents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const pageEndIdx = Math.min(safePage * PAGE_SIZE, directoryEvents.length);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (evt) => {
    setEditingEvent(evt);
    setFormModalOpen(true);
  };

  const handleEventSaved = async (savedEvent, message, meta = {}) => {
    setFeedback({ variant: 'success', title: 'Saved to TiDB', message });
    await loadAllData({ forceRefresh: true });
    if (meta?.convertedToPaid && savedEvent?.id) {
      setDetailsEvent(savedEvent);
    }
  };

  const handleEventDeleted = async (_deletedEvent, message) => {
    setFeedback({ variant: 'success', title: 'Event deleted', message });
    await loadAllData();
  };

  const handleStatusUpdated = async (updatedEvent) => {
    setFeedback({
      variant: 'success',
      title: 'Status updated',
      message: `${updatedEvent.event_code} is now ${updatedEvent.status}.`,
    });
    await loadAllData();
  };

  const columns = useMemo(
    () => [
      {
        key: 'event_code',
        header: 'Event ID',
        render: (row) => (
          <span className="font-mono text-xs font-semibold text-[#2563EB] whitespace-nowrap">
            {row.event_code}
          </span>
        ),
      },
      {
        key: 'event_name',
        header: 'Event Name',
        render: (row) => (
          <div className="min-w-[160px] max-w-[240px]">
            <p className="font-semibold text-[#172033] truncate">{row.event_name}</p>
            {row.organizer_name && (
              <p className="text-xs text-[#64748B] truncate">Org: {row.organizer_name}</p>
            )}
          </div>
        ),
      },
      {
        key: 'event_type',
        header: 'Event Type',
        render: (row) => (
          <span className="text-xs font-medium text-[#172033] whitespace-nowrap">
            {row.event_type}
          </span>
        ),
      },
      {
        key: 'travel_type',
        header: 'Travel Type',
        render: (row) => (
          <Badge variant={row.travel_type === 'GROUP' ? 'info' : 'navy'} size="sm">
            {row.travel_type === 'GROUP' ? 'Group' : 'Individual'}
          </Badge>
        ),
      },
      {
        key: 'source_city',
        header: 'Source City',
        render: (row) => <span className="text-xs text-[#172033]">{row.source_city}</span>,
      },
      {
        key: 'destination_city',
        header: 'Destination City',
        render: (row) => <span className="text-xs text-[#172033]">{row.destination_city}</span>,
      },
      {
        key: 'departure_date',
        header: 'Departure Date',
        render: (row) => (
          <span className="text-xs font-medium text-[#172033] whitespace-nowrap">
            {formatDate(row.departure_date)}
          </span>
        ),
      },
      {
        key: 'return_date',
        header: 'Return Date',
        render: (row) => (
          <span className="text-xs text-[#64748B] whitespace-nowrap">
            {row.return_date ? formatDate(row.return_date) : 'One-way'}
          </span>
        ),
      },
      {
        key: 'passenger_count',
        header: 'Passengers',
        align: 'center',
        render: (row) => (
          <span className="text-xs font-semibold text-[#172033] tabular-nums whitespace-nowrap">
            {row.assigned_passengers_count ?? 0} / {row.passenger_count}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => {
          const displayStatus = normalizeDisplayStatus(row.status);
          return (
            <Badge variant={getEventStatusVariant(displayStatus)} size="sm" dot>
              {displayStatus}
            </Badge>
          );
        },
      },
      {
        key: 'payment_status',
        header: 'Payment',
        render: (row) => {
          const ps = row.payment_status || 'Not Set';
          const variant =
            ps === 'Paid'
              ? 'success'
              : ps === 'Not Paid'
              ? 'warning'
              : ps === 'Failed'
              ? 'error'
              : 'neutral';
          return (
            <Badge variant={variant} size="sm" dot={ps !== 'Not Set'}>
              {ps}
            </Badge>
          );
        },
      },
      {
        key: 'proposal_status',
        header: 'Proposal / Receipt',
        render: (row) => {
          const pStatus = row.proposal_status;
          const pRef = row.latest_proposal?.proposal_ref;
          if (row.receipt_eligible) {
            return (
              <div className="min-w-[125px] space-y-0.5">
                <Badge variant="success" size="sm">
                  Receipt Ready
                </Badge>
                {pRef && (
                  <p className="text-[10px] font-mono text-[#64748B] truncate">{pRef}</p>
                )}
              </div>
            );
          }
          if (pStatus) {
            return (
              <div className="min-w-[135px] space-y-0.5">
                <Badge
                  variant={pStatus === 'Awaiting Customer Confirmation' ? 'warning' : 'info'}
                  size="sm"
                >
                  {pStatus}
                </Badge>
                {pRef && (
                  <p className="text-[10px] font-mono text-[#64748B] truncate">{pRef}</p>
                )}
              </div>
            );
          }
          return <span className="text-xs text-[#94A3B8]">—</span>;
        },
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
              aria-label={`View details for ${row.event_name}`}
              onClick={() => setDetailsEvent(row)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Edit3}
              aria-label={`Edit ${row.event_name}`}
              onClick={() => handleOpenEdit(row)}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Trash2}
              aria-label={`Delete ${row.event_name}`}
              onClick={() => setDeleteTargetEvent(row)}
            />
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Event Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Plan Individual and Group travel events, track event budgets, assign passengers, and manage travel schedules in TiDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-0.5">
            <button
              type="button"
              onClick={() => setActiveView('directory')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeView === 'directory'
                  ? 'bg-[#FFFFFF] text-[#142B4A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              Event Directory
            </button>
            <button
              type="button"
              onClick={() => setActiveView('calendar')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeView === 'calendar'
                  ? 'bg-[#FFFFFF] text-[#142B4A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Calendar View
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            icon={Compass}
            onClick={() => navigate('/events/planning')}
          >
            Event Planner
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={filtering}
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
            Create Event
          </Button>
        </div>
      </div>

      {/* Health / Feedback Banners */}
      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="Database connection required"
          message={
            dbHealth.error ||
            'SKYBUDGET backend could not connect to TiDB Cloud. Configure private credentials on the server to manage events.'
          }
        />
      )}

      {error && (
        <Notification
          variant="error"
          title="Event operation error"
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

      {/* 6 KPI Summary Cards */}
      {initialLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : (
        <EventMetricsSection stats={eventStats} />
      )}

      {/* Active View */}
      {activeView === 'calendar' ? (
        initialLoading ? (
          <SkeletonCard />
        ) : (
          <EventCalendarView
            events={hasActiveFilters ? directoryEvents : allEvents}
            onSelectEvent={(evt) => setDetailsEvent(evt)}
          />
        )
      ) : (
        <Card
          title="Event Directory"
          subtitle="Click any event row to inspect itinerary, assigned passengers, and financial summary"
          action={
            hasActiveFilters || sortBy !== 'departure_date' || sortDir !== 'ASC' ? (
              <Button variant="ghost" size="sm" icon={RotateCcw} onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : null
          }
        >
          {/* Search, Filter & Sort Controls */}
          <div className="mb-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="sm:col-span-2">
                <Input
                  type="search"
                  size="sm"
                  icon={Search}
                  label="Search Events"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by event name or ID (EVT0001)..."
                />
              </div>

              <Select
                size="sm"
                label="Event Type"
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value)}
                options={[{ value: '', label: 'All Types' }, ...EVENT_TYPE_OPTIONS]}
              />

              <Select
                size="sm"
                label="Travel Type"
                value={travelTypeFilter}
                onChange={(e) => setTravelTypeFilter(e.target.value)}
                options={TRAVEL_TYPE_FILTER_OPTIONS}
              />

              <Select
                size="sm"
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[{ value: '', label: 'All Statuses' }, ...EVENT_STATUS_OPTIONS]}
              />

              <Input
                size="sm"
                type="date"
                label="Departure Date"
                value={departureDateFilter}
                onChange={(e) => setDepartureDateFilter(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <ListFilter className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>
                  Showing <strong className="text-[#172033]">{directoryEvents.length}</strong>{' '}
                  {directoryEvents.length === 1 ? 'event' : 'events'}
                  {hasActiveFilters ? ' matching active filters' : ' in TiDB'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[#64748B] whitespace-nowrap">Sort by:</span>
                <div className="w-40">
                  <Select
                    size="sm"
                    aria-label="Sort events by"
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

          {/* Data Table */}
          {initialLoading ? (
            <SkeletonTable rows={5} cols={6} />
          ) : (
            <>
              <DataTable
                columns={columns}
                data={paginatedEvents}
                keyField="id"
                onRowClick={(row) => setDetailsEvent(row)}
                emptyState={
                  <EmptyState
                    icon={Calendar}
                    title={
                      hasActiveFilters
                        ? 'No events match your filters'
                        : 'No travel events found'
                    }
                    description={
                      hasActiveFilters
                        ? 'Adjust your search query or clear active filters to see all scheduled events.'
                        : dbHealth?.connected
                        ? 'Create your first Individual or Group travel event to begin organizing passengers and travel budgets.'
                        : 'Connect to TiDB Cloud to view and create travel events.'
                    }
                    actionLabel={
                      hasActiveFilters
                        ? 'Clear Filters'
                        : dbHealth?.connected
                        ? 'Create Event'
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

              {/* Pagination Controls */}
              {directoryEvents.length > PAGE_SIZE && (
                <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#64748B]">
                  <span>
                    Displaying <strong className="text-[#172033]">{pageStartIdx}</strong>–
                    <strong className="text-[#172033]">{pageEndIdx}</strong> of{' '}
                    <strong className="text-[#172033]">{directoryEvents.length}</strong> events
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
      )}

      {/* Create / Edit Event Modal */}
      <EventFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingEvent(null);
        }}
        initialEvent={editingEvent}
        passengers={passengers}
        onSaved={handleEventSaved}
        onPassengersChanged={loadAllData}
      />

      {/* Event Details & Financial Summary Modal */}
      <EventDetailsModal
        isOpen={Boolean(detailsEvent)}
        onClose={() => setDetailsEvent(null)}
        event={detailsEvent}
        onEdit={(evt) => handleOpenEdit(evt)}
        onDelete={(evt) => setDeleteTargetEvent(evt)}
        onStatusUpdated={handleStatusUpdated}
      />

      {/* Event Safe Deletion Modal */}
      <EventDeleteModal
        isOpen={Boolean(deleteTargetEvent)}
        onClose={() => setDeleteTargetEvent(null)}
        event={deleteTargetEvent}
        onDeleted={handleEventDeleted}
        onDependenciesUpdated={loadAllData}
      />
    </div>
  );
}
