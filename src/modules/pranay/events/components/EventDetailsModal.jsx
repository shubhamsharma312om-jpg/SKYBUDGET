/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Calendar,
  Users,
  Wallet,
  Edit3,
  Trash2,
  UserCheck,
  Receipt,
  FileText,
  Sparkles,
  Download,
  Lock,
  CheckCircle2,
  Send,
} from 'lucide-react';
import {
  Modal,
  Badge,
  Button,
  Select,
  Notification,
  SkeletonCard,
  EmptyState,
} from '../../../../design-system';
import { formatDate, formatINR } from '../../../../shared/utilities/formatters';
import { fetchEventById, updateEvent } from '../../../../services/travelApiService';
import { fetchEventReceipt } from '../../../../services/proposalsService';
import {
  EVENT_STATUS_OPTIONS,
  getEventStatusVariant,
  normalizeDisplayStatus,
} from './eventStatusUtils';
import EventQuotationModal from '../../event-planning/components/EventQuotationModal';
import CustomerProposalModal from '../../../proposals/CustomerProposalModal';
import { downloadProposalPdf } from '../../../proposals/proposalPdfGenerator';
import { formatProposalInr } from '../../../proposals/proposalTemplates';
import BookingReceipt from '../../../shubham/booking/BookingReceipt';
import {
  downloadReceiptHtmlFallback,
  downloadReceiptPdf,
} from '../../../shubham/booking/receiptExport';

export default function EventDetailsModal({
  isOpen,
  onClose,
  event,
  onEdit,
  onDelete,
  onStatusUpdated,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusValue, setStatusValue] = useState('Planned');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);
  const [quotationModalOpen, setQuotationModalOpen] = useState(false);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptBooking, setReceiptBooking] = useState(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchEventById(event.id);
      setDetail(res);
      setStatusValue(normalizeDisplayStatus(res?.status));
    } catch (err) {
      setError(err?.message || 'Unable to load event details from TiDB.');
      setDetail(event);
      setStatusValue(normalizeDisplayStatus(event?.status));
    } finally {
      setLoading(false);
    }
  }, [event]);

  useEffect(() => {
    if (!isOpen || !event?.id) return;
    setStatusFeedback(null);
    setQuotationModalOpen(false);
    setProposalModalOpen(false);
    setReceiptModalOpen(false);
    setReceiptBooking(null);
    loadDetail();
  }, [isOpen, event?.id, loadDetail]);

  const active = detail || event;
  if (!active) return null;

  const displayStatus = normalizeDisplayStatus(active.status);
  const passengers = Array.isArray(active.passengers) ? active.passengers : [];
  const financial = active.financial_summary || {
    allocated_budget: 0,
    total_expenses: 0,
    remaining_balance: 0,
    utilization_pct: 0,
    budgets_count: 0,
    expenses_count: 0,
  };
  const budgets = Array.isArray(active.budgets) ? active.budgets : [];
  const expenses = Array.isArray(active.expenses) ? active.expenses : [];
  const quotations = Array.isArray(active.quotations) ? active.quotations : [];
  const proposals = Array.isArray(active.proposals) ? active.proposals : [];
  const linkedBooking = active.linked_booking || null;
  const paymentStatus = active.payment_status || 'Not Set';
  const isPaid = paymentStatus === 'Paid';
  const isFailed = paymentStatus === 'Failed';
  const plannerMeta = active.planner_metadata || null;
  const fareSummary =
    plannerMeta?.fare_summary ||
    quotations[0]?.snapshot?.fare_breakdown ||
    quotations[0]?.fare_summary ||
    null;

  const handleOpenOrDownloadReceipt = async (downloadImmediately = false) => {
    if (!active?.id) return;
    setLoadingReceipt(true);
    setStatusFeedback(null);
    try {
      const res = await fetchEventReceipt(active.id);
      const bk = res?.booking;
      if (!bk) {
        throw new Error('Payment Receipt data unavailable.');
      }
      setReceiptBooking(bk);
      if (downloadImmediately) {
        try {
          downloadReceiptPdf(bk);
        } catch {
          downloadReceiptHtmlFallback(bk);
        }
        setStatusFeedback({
          variant: 'success',
          message: `Downloaded official Payment Receipt ${bk.receipt_number || bk.booking_ref} without creating duplicate records.`,
        });
      } else {
        setReceiptModalOpen(true);
      }
    } catch (err) {
      setStatusFeedback({
        variant: 'error',
        message: err?.message || 'Unable to retrieve Payment Receipt.',
      });
    } finally {
      setLoadingReceipt(false);
    }
  };

  const handleStatusSave = async () => {
    if (!active?.id || statusValue === displayStatus) return;
    setUpdatingStatus(true);
    setStatusFeedback(null);
    try {
      const updated = await updateEvent(active.id, { status: statusValue });
      setDetail(updated);
      setStatusValue(normalizeDisplayStatus(updated.status));
      setStatusFeedback({
        variant: 'success',
        message: `Event status updated to ${updated.status}.`,
      });
      onStatusUpdated?.(updated);
    } catch (err) {
      setStatusFeedback({
        variant: 'error',
        message: err?.message || 'Unable to update event status.',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={active.event_name}
      subtitle={`${active.event_code} · ${active.travel_type} · ${active.event_type}`}
      size="xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isPaid ? (
              <Button
                variant="primary"
                size="sm"
                icon={Receipt}
                loading={loadingReceipt}
                onClick={() => handleOpenOrDownloadReceipt(false)}
              >
                View Payment Receipt
              </Button>
            ) : !isFailed ? (
              <Button
                variant="primary"
                size="sm"
                icon={Send}
                onClick={() => setProposalModalOpen(true)}
              >
                {proposals.length > 0 ? 'Proposal Studio' : 'Generate Customer Proposal'}
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              icon={FileText}
              onClick={() => setQuotationModalOpen(true)}
            >
              {quotations.length > 0
                ? `Quotations (${quotations.length})`
                : 'Generate Quotation'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Edit3}
              onClick={() => {
                onClose();
                onEdit?.(active);
              }}
            >
              {isPaid ? 'Edit Event' : 'Edit / Mark Paid'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => {
                onClose();
                onDelete?.(active);
              }}
            >
              Delete
            </Button>
          </div>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {loading && !detail ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-6">
          {error && <Notification variant="error" title="Error loading details" message={error} />}
          {statusFeedback && (
            <Notification
              variant={statusFeedback.variant}
              message={statusFeedback.message}
              onDismiss={() => setStatusFeedback(null)}
            />
          )}

          {/* Itinerary Summary & Status Update */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={active.travel_type === 'GROUP' ? 'info' : 'navy'}>
                  {active.travel_type}
                </Badge>
                <Badge variant="neutral">{active.event_type}</Badge>
                <Badge variant={getEventStatusVariant(displayStatus)} dot>
                  {displayStatus}
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-40">
                  <Select
                    size="sm"
                    aria-label="Update event status"
                    value={statusValue}
                    onChange={(e) => setStatusValue(e.target.value)}
                    options={EVENT_STATUS_OPTIONS}
                  />
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={updatingStatus}
                  disabled={statusValue === displayStatus}
                  onClick={handleStatusSave}
                >
                  Update Status
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#E2E8F0] text-sm">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Travel Route
                </p>
                <p className="font-semibold text-[#172033] mt-1 inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  {active.source_city} → {active.destination_city}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Departure / Return
                </p>
                <p className="font-semibold text-[#172033] mt-1 inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  {formatDate(active.departure_date)}
                  {active.return_date ? ` – ${formatDate(active.return_date)}` : ' (One-way)'}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Passenger Count
                </p>
                <p className="font-semibold text-[#172033] mt-1 inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  {passengers.length} assigned / {active.passenger_count} planned
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Organizer
                </p>
                <p className="font-semibold text-[#172033] mt-1">
                  {active.organizer_name || (active.travel_type === 'INDIVIDUAL' ? 'Self' : 'Not specified')}
                </p>
              </div>
            </div>

            {active.description && (
              <div className="pt-2 border-t border-[#E2E8F0]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Notes
                </p>
                <p className="text-xs text-[#172033] mt-1 leading-relaxed">{active.description}</p>
              </div>
            )}
          </div>

          {/* Customer Proposal & Payment Receipt Conversion Panel */}
          <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  Payment Status, Customer Proposals &amp; Receipt
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Same-event workflow preserving customer details, itinerary, and original proposals across conversion.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    isPaid
                      ? 'success'
                      : isFailed
                      ? 'error'
                      : paymentStatus === 'Not Paid'
                      ? 'warning'
                      : 'neutral'
                  }
                  size="sm"
                  dot
                >
                  Payment: {paymentStatus}
                </Badge>
                {active.proposal_status && (
                  <Badge
                    variant={
                      isPaid
                        ? 'success'
                        : active.proposal_status === 'Awaiting Customer Confirmation'
                        ? 'warning'
                        : 'info'
                    }
                    size="sm"
                  >
                    {active.proposal_status}
                  </Badge>
                )}
              </div>
            </div>

            {isPaid ? (
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-0.5 text-xs text-[#166534]">
                  <p className="font-bold flex items-center gap-1.5 text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Payment Settled — Official Payment Receipt Unlocked
                  </p>
                  <p>
                    {linkedBooking
                      ? `Booking Ref: ${linkedBooking.booking_ref} · Receipt: ${linkedBooking.receipt_number} · Amount: ${formatProposalInr(linkedBooking.final_amount_inr)} · Method: ${linkedBooking.payment_method || 'Settled'}`
                      : `Event settled (${active.payment_method || 'Manual Settlement'}). Reusing existing payment record cleanly.`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Receipt}
                    loading={loadingReceipt}
                    onClick={() => handleOpenOrDownloadReceipt(false)}
                  >
                    View Receipt
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Download}
                    loading={loadingReceipt}
                    onClick={() => handleOpenOrDownloadReceipt(true)}
                  >
                    Download PDF Receipt
                  </Button>
                </div>
              </div>
            ) : isFailed ? (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                Payment Failed status recorded on this event. Proposals and Payment Receipts are not generated for failed payments. Use Edit Event if you wish to retry settlement.
              </div>
            ) : (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-0.5 text-xs text-[#92400E]">
                  <p className="font-bold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Payment Receipt Locked Until Paid
                  </p>
                  <p>
                    While status is {paymentStatus}, send a Customer Proposal (3 templates + Gmail compose). To issue a receipt later, edit this event and change Payment Status to Paid.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Send}
                    onClick={() => setProposalModalOpen(true)}
                  >
                    {proposals.length > 0 ? 'Manage Proposals & Email' : 'Generate Proposal'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Edit3}
                    onClick={() => {
                      onClose();
                      onEdit?.(active);
                    }}
                  >
                    Mark Paid
                  </Button>
                </div>
              </div>
            )}

            {proposals.length > 0 && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#172033]">
                    Customer Proposal History ({proposals.length})
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setProposalModalOpen(true)}
                  >
                    {isPaid ? 'View Proposal Archive' : 'Open Proposal Studio'}
                  </Button>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {proposals.slice(0, 5).map((prp) => (
                    <div
                      key={prp.id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-[#2563EB]">
                          {prp.proposal_ref} · {(prp.template_key || 'EXECUTIVE').replace('_', ' ')}
                        </p>
                        <p className="text-[#64748B]">
                          For {prp.customer_name}
                          {prp.customer_email ? ` (${prp.customer_email})` : ''} · {prp.proposal_status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#172033] tabular-nums">
                          {formatProposalInr(prp.quoted_total_inr)}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          icon={Download}
                          onClick={() => downloadProposalPdf(prp, active)}
                        >
                          Proposal PDF
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Event Financial Summary */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Event Financial Summary
              </h3>
              <span className="text-xs text-[#64748B]">
                {financial.budgets_count} budget(s) · {financial.expenses_count} expense(s)
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Allocated Budget</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINR(financial.allocated_budget)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Actual Expenses</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {formatINR(financial.total_expenses)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Remaining Balance</p>
                <p
                  className={`text-lg font-bold mt-1 tabular-nums ${
                    financial.remaining_balance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {formatINR(financial.remaining_balance)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <p className="text-xs text-[#64748B]">Utilization</p>
                <p className="text-lg font-bold text-[#172033] mt-1 tabular-nums">
                  {financial.utilization_pct}%
                </p>
                <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden mt-2">
                  <div
                    className={`h-full rounded-full ${
                      financial.utilization_pct > 100
                        ? 'bg-[#DC2626]'
                        : financial.utilization_pct > 80
                        ? 'bg-[#D97706]'
                        : 'bg-[#2563EB]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, financial.utilization_pct))}%` }}
                  />
                </div>
              </div>
            </div>

            {(budgets.length > 0 || expenses.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {budgets.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                    <p className="text-xs font-semibold text-[#172033]">Linked Budgets</p>
                    <div className="divide-y divide-[#E2E8F0]">
                      {budgets.map((b) => (
                        <div
                          key={b.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#172033] truncate">{b.budget_name}</p>
                            <p className="text-[#64748B]">{b.budget_type}</p>
                          </div>
                          <span className="font-semibold text-[#172033] tabular-nums">
                            {formatINR(b.allocated_amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {expenses.length > 0 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                    <p className="text-xs font-semibold text-[#172033] inline-flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      Recorded Expenses
                    </p>
                    <div className="divide-y divide-[#E2E8F0]">
                      {expenses.map((exp) => (
                        <div
                          key={exp.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#172033] truncate">{exp.description}</p>
                            <p className="text-[#64748B]">
                              {exp.category} · {formatDate(exp.expense_date)}
                            </p>
                          </div>
                          <span className="font-semibold text-[#172033] tabular-nums">
                            {formatINR(exp.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fare Summary & Quotation History */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Fare Intelligence &amp; Quotation History
              </h3>
              <Button
                variant="outline"
                size="sm"
                icon={FileText}
                onClick={() => setQuotationModalOpen(true)}
              >
                {quotations.length > 0
                  ? `Open Quotation Generator (${quotations.length} Stored)`
                  : 'Open Quotation Generator'}
              </Button>
            </div>

            {fareSummary && Number(fareSummary.finalEstimatedTotal ?? fareSummary.final_estimated_total) > 0 && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                  <p className="text-xs text-[#64748B]">Fare Source</p>
                  <p className="text-xs font-bold text-[#142B4A] mt-1">
                    {fareSummary.fareSourceType === 'CATBOOST_PREDICTED' ||
                    fareSummary.active_fare_source === 'CATBOOST'
                      ? 'CatBoost AI Prediction'
                      : 'User-Entered Fare'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                  <p className="text-xs text-[#64748B]">Base Airfare Total</p>
                  <p className="text-base font-bold text-[#172033] mt-1 tabular-nums">
                    {formatINR(
                      fareSummary.estimatedTotalGroupFare ?? fareSummary.estimated_group_fare ?? 0
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                  <p className="text-xs text-[#64748B]">Total Discounts</p>
                  <p className="text-base font-bold text-[#16A34A] mt-1 tabular-nums">
                    -
                    {formatINR(
                      fareSummary.appliedDiscountTotal ?? fareSummary.total_discount ?? 0
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                  <p className="text-xs text-[#64748B]">Final Estimated Airfare</p>
                  <p className="text-base font-bold text-[#2563EB] mt-1 tabular-nums">
                    {formatINR(
                      fareSummary.finalEstimatedTotal ?? fareSummary.final_estimated_total ?? 0
                    )}
                  </p>
                </div>
              </div>
            )}

            {quotations.length > 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                <p className="text-xs font-semibold text-[#172033]">
                  Immutable Quotation Snapshots ({quotations.length})
                </p>
                <div className="divide-y divide-[#E2E8F0]">
                  {quotations.slice(0, 4).map((q) => (
                    <div
                      key={q.quotation_ref || q.quotation_reference}
                      className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-[#2563EB]">
                          {q.quotation_ref || q.quotation_reference} (v{q.version || 1})
                        </p>
                        <p className="text-[#64748B]">
                          Generated {q.generated_at ? new Date(q.generated_at).toLocaleString('en-IN') : '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-[#172033] tabular-nums">
                          {formatINR(
                            q?.snapshot?.budget_breakdown?.total_planned_expenditure ||
                              q?.snapshot?.budget_breakdown?.total_event_budget ||
                              q?.budget_summary?.total_planned_expenditure ||
                              financial.allocated_budget ||
                              0
                          )}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setQuotationModalOpen(true)}
                        >
                          View / Export PDF
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
                <span>
                  No quotation snapshot generated yet for this event. You can generate an A4 PDF or HTML quotation at any time.
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={FileText}
                  onClick={() => setQuotationModalOpen(true)}
                >
                  Generate Quotation
                </Button>
              </div>
            )}
          </div>

          {/* Assigned Passengers & Contact Info */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] inline-flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              Assigned Passengers ({passengers.length})
            </h3>

            {passengers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No passengers assigned"
                description="Use Edit Event to assign existing passengers or create new passenger records for this trip."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#64748B] uppercase">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Passenger ID</th>
                      <th className="py-2.5 px-3.5 font-semibold">Full Name</th>
                      <th className="py-2.5 px-3.5 font-semibold">Email</th>
                      <th className="py-2.5 px-3.5 font-semibold">Phone</th>
                      <th className="py-2.5 px-3.5 font-semibold">Preferences</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                    {passengers.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3.5 font-mono font-semibold text-[#2563EB]">
                          {p.passenger_code}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-[#172033]">
                          {p.full_name}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#64748B]">{p.email || '—'}</td>
                        <td className="py-2.5 px-3.5 text-[#64748B]">{p.phone || '—'}</td>
                        <td className="py-2.5 px-3.5 text-[#64748B]">
                          {[p.preferred_airline, p.preferred_class].filter(Boolean).join(' · ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>

    <EventQuotationModal
      isOpen={quotationModalOpen}
      onClose={() => {
        setQuotationModalOpen(false);
        loadDetail();
      }}
      event={active}
      eventRecord={active}
      initialQuotations={quotations}
      plannerMetadata={plannerMeta}
    />

    <CustomerProposalModal
      isOpen={proposalModalOpen}
      onClose={() => {
        setProposalModalOpen(false);
        loadDetail();
      }}
      event={active}
      linkedBooking={linkedBooking}
      onProposalCreated={() => {
        loadDetail();
        onStatusUpdated?.(active);
      }}
      onProposalUpdated={() => {
        loadDetail();
        onStatusUpdated?.(active);
      }}
    />

    <Modal
      isOpen={receiptModalOpen}
      onClose={() => setReceiptModalOpen(false)}
      title={`Official Payment Receipt — ${receiptBooking?.receipt_number || active.event_code}`}
      subtitle="Converted Event Payment Receipt (Download PDF or Print without duplicating records)"
      size="xl"
    >
      {receiptBooking ? (
        <BookingReceipt booking={receiptBooking} showActions />
      ) : (
        <SkeletonCard />
      )}
    </Modal>
    </>
  );
}
