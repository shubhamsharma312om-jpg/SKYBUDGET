/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ticket,
  Search,
  RefreshCw,
  Plus,
  QrCode,
  FileText,
  Download,
  XCircle,
  Trash2,
  MapPin,
  Calendar,
  Plane,
  Users,
  Armchair,
  ArrowLeft,
  ArrowRight,
  CreditCard,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Notification,
  SkeletonCard,
  EmptyState,
  ErrorState,
} from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../fare-estimator/fareEstimatorDefaults';
import {
  formatINRPrecise,
  getAirportByCity,
  getBookingStatusBadgeVariant,
  getPaymentStatusBadgeVariant,
} from './bookingUtils';
import BookingQrCode from './BookingQrCode';
import BookingReceipt from './BookingReceipt';
import { downloadReceiptPdf, downloadReceiptHtmlFallback } from './receiptExport';
import {
  deleteBooking,
  fetchBookings,
  getCachedBookings,
  updateBooking,
} from '../../../services/bookingsService';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Booking Statuses' },
  { value: 'Pending Payment', label: 'Pending Payment' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Payment Failed', label: 'Payment Failed' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Cancelled', label: 'Cancelled' },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: 'all', label: 'All Payment Statuses' },
  { value: 'Paid', label: 'Paid (Demo)' },
  { value: 'Not Paid', label: 'Not Paid' },
  { value: 'Failed', label: 'Failed' },
];

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Newest First' },
  { value: 'departure_asc', label: 'Departure: Soonest' },
  { value: 'amount_desc', label: 'Amount: High to Low' },
  { value: 'amount_asc', label: 'Amount: Low to High' },
];

export default function MyBookingsPage() {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [sortBy, setSortBy] = useState('created_desc');
  const [page, setPage] = useState(1);
  const pageSize = 9;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const queryParams = useMemo(
    () => ({
      search: debouncedSearch,
      status: statusFilter,
      payment_status: paymentFilter,
      sort_by: sortBy,
      page,
      page_size: pageSize,
    }),
    [debouncedSearch, statusFilter, paymentFilter, sortBy, page]
  );

  const initialCache = useMemo(() => getCachedBookings(queryParams), [queryParams]);

  const [bookingsData, setBookingsData] = useState(
    () => initialCache.data || { items: [], total: 0, page: 1, total_pages: 1, payment_gateway: null }
  );
  const [loading, setLoading] = useState(() => !initialCache.hasData);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [banner, setBanner] = useState(null);

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [qrModalBooking, setQrModalBooking] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const loadBookings = useCallback(
    async (forceRefresh = false) => {
      const cached = getCachedBookings(queryParams);
      if (cached.hasData && !forceRefresh) {
        setBookingsData(cached.data);
        setLoading(false);
      } else if (!cached.hasData) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setErrorMsg('');

      try {
        const res = await fetchBookings(queryParams, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => {
            setBookingsData(fresh);
            setRefreshing(false);
          },
        });
        setBookingsData(res);
      } catch (err) {
        setErrorMsg(err?.message || 'Failed to load persisted flight bookings.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [queryParams]
  );

  useEffect(() => {
    loadBookings(false);
  }, [loadBookings]);

  const items = bookingsData?.items || [];
  const totalCount = bookingsData?.total || 0;
  const totalPages = bookingsData?.total_pages || 1;

  const summaryStats = useMemo(() => {
    const confirmed = items.filter((b) => b.booking_status === 'Confirmed').length;
    const pending = items.filter(
      (b) => b.booking_status === 'Pending Payment' || b.booking_status === 'Draft'
    ).length;
    const totalAmount = items.reduce((acc, b) => acc + (Number(b.final_amount_inr) || 0), 0);
    return { confirmed, pending, totalAmount };
  }, [items]);

  const handleDownloadPdf = (booking) => {
    try {
      downloadReceiptPdf(booking);
    } catch {
      downloadReceiptHtmlFallback(booking);
    }
  };

  const handleCancelBooking = async (booking) => {
    setActionLoadingId(booking.id);
    setBanner(null);
    try {
      await updateBooking(booking.id, { booking_status: 'Cancelled' });
      setBanner({
        variant: 'info',
        title: `Booking ${booking.booking_ref} Cancelled`,
        message: 'Booking record status updated cleanly in TiDB Cloud.',
      });
      await loadBookings(true);
    } catch (err) {
      setBanner({
        variant: 'error',
        title: 'Cancellation Failed',
        message: err?.message || 'Could not cancel booking.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteBooking = async (booking) => {
    setActionLoadingId(booking.id);
    setBanner(null);
    try {
      await deleteBooking(booking.id);
      setBanner({
        variant: 'info',
        title: `Booking ${booking.booking_ref} Removed`,
        message: 'Draft/Cancelled booking record removed.',
      });
      await loadBookings(true);
    } catch (err) {
      setBanner({
        variant: 'error',
        title: 'Delete Failed',
        message: err?.message || 'Unable to delete booking record.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
            <Ticket className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#142B4A]">My Bookings</h1>
              <Badge variant="navy" size="sm">
                Saved Bookings ({totalCount})
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              View direct flight bookings and Event Planner bookings, payment status, QR references, and downloadable PDF receipts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={() => loadBookings(true)}
          >
            Refresh
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => navigate('/booking')}
          >
            New Flight Booking
          </Button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          label="Total Bookings"
          value={String(totalCount)}
          sublabel="Direct & Event Planner records"
          icon={Ticket}
        />
        <MetricCard
          label="Pending / Draft (Page)"
          value={String(summaryStats.pending)}
          sublabel="Awaiting payment confirmation"
          icon={CreditCard}
        />
        <MetricCard
          label="Confirmed (Page)"
          value={String(summaryStats.confirmed)}
          sublabel="Confirmed booking records"
          icon={Plane}
        />
        <MetricCard
          label="Listed Value (Page)"
          value={formatINRPrecise(summaryStats.totalAmount)}
          sublabel="Aggregate INR across page"
          icon={FileText}
        />
      </div>

      {banner && (
        <Notification
          variant={banner.variant}
          title={banner.title}
          message={banner.message}
          onClose={() => setBanner(null)}
        />
      )}

      {/* Search, Filters & Sort Controls */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <Input
              label="Search Bookings"
              icon={Search}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Booking ref, route, organizer, airline..."
            />
          </div>
          <div className="md:col-span-3">
            <Select
              label="Booking Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={STATUS_OPTIONS}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              label="Payment Status"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              options={PAYMENT_STATUS_OPTIONS}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              label="Sort Order"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              options={SORT_OPTIONS}
            />
          </div>
        </div>
      </Card>

      {/* Bookings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : errorMsg ? (
        <ErrorState
          title="Unable to Load Bookings"
          message={errorMsg}
          onRetry={() => loadBookings(true)}
        />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Ticket}
            title="No Saved Bookings Found"
            description="Only explicitly saved Direct Flight Bookings and Event Planner Bookings appear here."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="primary" onClick={() => navigate('/booking')}>
                  Book a Flight
                </Button>
                <Button variant="outline" onClick={() => navigate('/events/planning')}>
                  Open Event Planner
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.map((booking) => {
              const originCode = getAirportByCity(booking.source_city).code;
              const destCode = getAirportByCity(booking.destination_city).code;
              const seatsCount = Array.isArray(booking.seat_preferences)
                ? booking.seat_preferences.length
                : 0;
              const isBusy = actionLoadingId === booking.id;
              const isEventBooking = booking.booking_source === 'EVENT_PLANNER' || booking.event_id;
              const canDelete =
                booking.booking_status === 'Draft' || booking.booking_status === 'Cancelled';

              return (
                <div
                  key={booking.id}
                  className="sb-card-elevate rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                            {booking.booking_ref}
                          </span>
                          <Badge variant={isEventBooking ? 'info' : 'neutral'} size="sm">
                            {isEventBooking ? 'Event Planner' : 'Direct Flight'}
                          </Badge>
                        </div>
                        {booking.event_name && (
                          <p className="text-xs font-semibold text-[#2563EB] truncate mt-0.5">
                            {booking.event_name}
                          </p>
                        )}
                        <span className="text-[11px] text-[#64748B]">
                          Saved {formatDate(booking.created_at)}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge variant={getBookingStatusBadgeVariant(booking.booking_status)} size="sm">
                          {booking.booking_status}
                        </Badge>
                        <Badge variant={getPaymentStatusBadgeVariant(booking.payment_status)} size="sm">
                          {booking.payment_status}
                        </Badge>
                      </div>
                    </div>

                    <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-[#172033]">
                        <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                        <span>
                          {booking.source_city} ({originCode}) → {booking.destination_city} ({destCode})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {formatDate(booking.departure_date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Plane className="w-3.5 h-3.5" aria-hidden="true" />
                          {formatCatBoostLabel(booking.airline || 'Carrier')} (
                          {booking.flight_number || 'TBD'})
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border border-[#F1F5F9] p-2">
                        <span className="text-[#64748B] flex items-center gap-1">
                          <Users className="w-3 h-3 text-[#2563EB]" /> Tickets
                        </span>
                        <strong className="text-[#172033] tabular-nums">
                          {booking.ticket_count} {booking.ticket_count === 1 ? 'Ticket' : 'Tickets'}
                        </strong>
                      </div>
                      <div className="rounded-lg border border-[#F1F5F9] p-2">
                        <span className="text-[#64748B] flex items-center gap-1">
                          <Armchair className="w-3 h-3 text-[#2563EB]" /> Seats
                        </span>
                        <strong className="text-[#172033] tabular-nums">
                          {seatsCount > 0 ? `${seatsCount} selected` : 'Unassigned'}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-[#F1F5F9] text-xs">
                      <span className="text-[#64748B] truncate max-w-[160px]">
                        {booking.organizer_name || 'Primary Organizer'}
                      </span>
                      <span className="text-base font-extrabold text-[#2563EB] tabular-nums">
                        {formatINRPrecise(booking.final_amount_inr)}
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E2E8F0]">
                    {booking.payment_status === 'Paid' ||
                    booking.payment_status === 'Verified Paid' ? (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          icon={FileText}
                          onClick={() => setSelectedBooking(booking)}
                        >
                          View Receipt
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          icon={Download}
                          onClick={() => handleDownloadPdf(booking)}
                        >
                          PDF
                        </Button>
                      </>
                    ) : booking.payment_status === 'Not Paid' ? (
                      booking.event_id ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={FileText}
                          onClick={() => navigate('/events')}
                        >
                          Proposal in Events
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={CreditCard}
                          loading={isBusy}
                          onClick={async () => {
                            setActionLoadingId(booking.id);
                            try {
                              await updateBooking(booking.id, { demo_payment_status: 'Paid' });
                              await loadBookings(true);
                              setBanner({
                                variant: 'success',
                                title: `Booking ${booking.booking_ref} Marked Paid`,
                                message: 'Payment settled. Official receipt is now unlocked.',
                              });
                            } catch (err) {
                              setBanner({
                                variant: 'error',
                                title: 'Update Failed',
                                message: err?.message || 'Unable to update payment status.',
                              });
                            } finally {
                              setActionLoadingId(null);
                            }
                          }}
                        >
                          Mark Paid &amp; Unlock Receipt
                        </Button>
                      )
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={FileText}
                        onClick={() => setSelectedBooking(booking)}
                      >
                        Details
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={QrCode}
                      onClick={() => setQrModalBooking(booking)}
                    >
                      QR
                    </Button>
                    {booking.booking_status !== 'Cancelled' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={XCircle}
                        loading={isBusy}
                        onClick={() => handleCancelBooking(booking)}
                      >
                        Cancel
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={Trash2}
                        loading={isBusy}
                        onClick={() => handleDeleteBooking(booking)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-[#FFFFFF] px-4 py-3 rounded-xl border border-[#E2E8F0] text-xs">
              <span className="text-[#64748B] tabular-nums">
                Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalCount} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={ArrowLeft}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconRight={ArrowRight}
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Receipt Modal */}
      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Booking Receipt — ${selectedBooking?.booking_ref || ''}`}
        size="xl"
      >
        {selectedBooking && <BookingReceipt booking={selectedBooking} />}
      </Modal>

      {/* QR Code Modal */}
      <Modal
        isOpen={Boolean(qrModalBooking)}
        onClose={() => setQrModalBooking(null)}
        title={`Booking Reference QR — ${qrModalBooking?.booking_ref || ''}`}
        size="sm"
      >
        {qrModalBooking && (
          <div className="py-3 flex flex-col items-center text-center space-y-3">
            <BookingQrCode
              value={qrModalBooking.qr_payload}
              bookingStatus={qrModalBooking.booking_status}
              paymentStatus={qrModalBooking.payment_status}
              isPaymentVerified={qrModalBooking.is_payment_verified}
              size={190}
            />
            <div className="text-xs text-[#475569] space-y-1">
              <p className="font-bold text-[#142B4A]">
                {qrModalBooking.source_city} → {qrModalBooking.destination_city} (
                {qrModalBooking.ticket_count} ticket{qrModalBooking.ticket_count === 1 ? '' : 's'})
              </p>
              <p>Total: {formatINRPrecise(qrModalBooking.final_amount_inr)}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
