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
import {
  EVENT_STATUS_OPTIONS,
  getEventStatusVariant,
  normalizeDisplayStatus,
} from './eventStatusUtils';
import EventQuotationModal from '../../event-planning/components/EventQuotationModal';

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
  const plannerMeta = active.planner_metadata || null;
  const fareSummary =
    plannerMeta?.fare_summary ||
    quotations[0]?.snapshot?.fare_breakdown ||
    quotations[0]?.fare_summary ||
    null;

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
              Edit Event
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
      eventRecord={active}
      initialQuotations={quotations}
      plannerMetadata={plannerMeta}
    />
    </>
  );
}
