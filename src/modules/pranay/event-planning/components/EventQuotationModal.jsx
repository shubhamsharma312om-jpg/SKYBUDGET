/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Download,
  FileText,
  History,
  PlusCircle,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import {
  Modal,
  Button,
  Badge,
  Select,
  Notification,
  SkeletonCard,
} from '../../../../design-system';
import {
  fetchEventById,
  fetchEventQuotations,
  generateEventQuotation,
} from '../../../../services/travelApiService';
import { formatDate } from '../../../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../../../shubham/fare-estimator/fareEstimatorDefaults';
import { formatAirlineLabel } from '../../../sai/travellers/components/passengerUtils';
import { formatINRPrecise } from '../predictionContext';
import {
  downloadQuotationPdf,
  normalizeQuotationDocument,
  printQuotationHtml,
} from '../quotationExportUtils';

export default function EventQuotationModal({
  isOpen,
  onClose,
  event,
  plannerMetadataOverride = null,
  onQuotationGenerated,
}) {
  const [fullEvent, setFullEvent] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [selectedQuotationRef, setSelectedQuotationRef] = useState('');
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadQuotationsAndEvent = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    setFeedback(null);
    try {
      const [evDetail, qtnList] = await Promise.all([
        fetchEventById(event.id),
        fetchEventQuotations(event.id),
      ]);
      setFullEvent(evDetail || event);
      const list = Array.isArray(qtnList) ? qtnList : [];
      setQuotations(list);
      if (list.length > 0) {
        setSelectedQuotationRef((prev) =>
          list.some((q) => q.quotation_ref === prev) ? prev : list[0].quotation_ref
        );
      } else {
        setSelectedQuotationRef('');
      }
    } catch (err) {
      setFullEvent(event);
      setFeedback({
        variant: 'warning',
        title: 'Using local event snapshot',
        message: err?.message || 'Unable to load quotation history from TiDB.',
      });
    } finally {
      setLoading(false);
    }
  }, [event]);

  useEffect(() => {
    if (!isOpen || !event?.id) return;
    loadQuotationsAndEvent();
  }, [isOpen, event?.id, loadQuotationsAndEvent]);

  const handleGenerateNewQuotation = async () => {
    if (!event?.id || generating) return;
    setGenerating(true);
    setFeedback(null);
    try {
      const created = await generateEventQuotation(event.id, {
        notes: 'Generated via SKYBUDGET Quotation Generator.',
        planner_metadata:
          plannerMetadataOverride || fullEvent?.planner_metadata || event?.planner_metadata || null,
      });
      setQuotations((prev) => [created, ...prev]);
      setSelectedQuotationRef(created.quotation_ref);
      setFeedback({
        variant: 'success',
        title: `Quotation ${created.quotation_ref} issued & archived`,
        message: `Immutable snapshot Version ${created.version} has been saved in TiDB quotation history.`,
      });
      onQuotationGenerated?.(created);
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Could not generate quotation snapshot',
        message: err?.message || 'Failed to persist quotation in TiDB.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const selectedQuotationRecord = useMemo(() => {
    if (!quotations.length) return null;
    return (
      quotations.find((q) => q.quotation_ref === selectedQuotationRef) || quotations[0]
    );
  }, [quotations, selectedQuotationRef]);

  const activeDoc = useMemo(
    () =>
      normalizeQuotationDocument(
        selectedQuotationRecord,
        fullEvent || event
      ),
    [selectedQuotationRecord, fullEvent, event]
  );

  if (!event) return null;

  const ed = activeDoc.eventDetails || {};
  const pd = activeDoc.passengerDetails || {};
  const fb = activeDoc.fareBreakdown || {};
  const bb = activeDoc.budgetBreakdown || {};
  const passengers = Array.isArray(pd.passengers) ? pd.passengers : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Travel Event Quotation — ${ed.event_code || event.event_code}`}
      subtitle="A4 HTML Quotation Preview, Immutable Quotation History, and Branded PDF / Print Export"
      size="xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={PlusCircle}
              loading={generating}
              onClick={handleGenerateNewQuotation}
            >
              {quotations.length === 0
                ? 'Issue Official Quotation Snapshot (V1)'
                : `Issue New Version (V${quotations.length + 1})`}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() => printQuotationHtml(activeDoc)}
            >
              Print / Save as PDF
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Download}
              onClick={() => downloadQuotationPdf(activeDoc)}
            >
              Download A4 PDF
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {loading && !fullEvent ? (
        <SkeletonCard lines={6} />
      ) : (
        <div className="space-y-5">
          {feedback && (
            <Notification
              variant={feedback.variant}
              title={feedback.title}
              message={feedback.message}
              onDismiss={() => setFeedback(null)}
            />
          )}

          {/* Quotation History Selector Bar (Section 12) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <History className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              <div>
                <span className="font-bold text-[#172033]">
                  Immutable Quotation History ({quotations.length} Stored Snapshot
                  {quotations.length === 1 ? '' : 's'})
                </span>
                <p className="text-[#64748B]">
                  {quotations.length > 0
                    ? 'Each issued quotation is stored as an immutable snapshot and never changes if the event is edited later.'
                    : 'Viewing live quotation preview. Click "Issue Official Quotation Snapshot (V1)" below to archive an immutable record.'}
                </p>
              </div>
            </div>

            {quotations.length > 0 && (
              <div className="w-full sm:w-72 shrink-0">
                <Select
                  size="sm"
                  aria-label="Select quotation snapshot version"
                  value={selectedQuotationRecord?.quotation_ref || ''}
                  onChange={(e) => setSelectedQuotationRef(e.target.value)}
                  options={quotations.map((q) => ({
                    value: q.quotation_ref,
                    label: `${q.quotation_ref} (${formatDate(q.generated_at)})`,
                  }))}
                />
              </div>
            )}
          </div>

          {/* A4 HTML QUOTATION PREVIEW DOCUMENT */}
          <div className="rounded-xl border-2 border-[#CBD5E1] bg-[#FFFFFF] p-5 sm:p-7 space-y-6 text-xs text-[#172033]">
            {/* Document Header */}
            <div className="rounded-xl bg-[#142B4A] text-[#FFFFFF] p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#93C5FD]" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-widest uppercase text-[#93C5FD]">
                    SKYBUDGET — INTELLIGENT AIRFARE &amp; TRAVEL MANAGEMENT
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold tracking-wide">
                  TRAVEL EVENT QUOTATION
                </h2>
                <p className="text-[11px] text-[#CBD5E1]">
                  Official Planning Quotation &amp; Financial Allocation Breakdown (Currency: INR ₹)
                </p>
              </div>

              <div className="sm:text-right space-y-1 text-xs bg-[#1E3A5F] px-3.5 py-2.5 rounded-lg border border-[#3B82F6]/30 shrink-0">
                <div>
                  <span className="text-[#CBD5E1]">Quotation Ref: </span>
                  <strong className="font-mono text-[#FFFFFF]">{activeDoc.quotationRef}</strong>
                </div>
                <div>
                  <span className="text-[#CBD5E1]">Event Reference: </span>
                  <strong className="font-mono text-[#93C5FD]">{ed.event_code}</strong>
                </div>
                <div>
                  <span className="text-[#CBD5E1]">Generated Date: </span>
                  <span className="tabular-nums">{formatDate(activeDoc.generatedAt)}</span>
                </div>
                <div>
                  <span className="text-[#CBD5E1]">Snapshot Status: </span>
                  <strong className="text-[#86EFAC]">
                    {activeDoc.status} (V{activeDoc.version})
                  </strong>
                </div>
              </div>
            </div>

            {/* Section 1: Event Details */}
            <div className="space-y-2.5">
              <div className="bg-[#E8EEF6] text-[#142B4A] font-bold uppercase tracking-wider text-[11px] px-3 py-1.5 rounded">
                1. Event &amp; Itinerary Details
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 px-1">
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Event Name</span>
                  <strong className="text-[#172033] text-right">{ed.event_name}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Route</span>
                  <strong className="text-[#172033]">
                    {ed.source_city} → {ed.destination_city}
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Travel &amp; Event Type</span>
                  <strong className="text-[#172033]">
                    {ed.travel_type} ({ed.event_type})
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Departure Date</span>
                  <strong className="text-[#172033] tabular-nums">
                    {formatDate(ed.departure_date)}
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Organizer Information</span>
                  <strong className="text-[#172033] text-right">
                    {ed.organizer_name || 'Not specified'}
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Return Date</span>
                  <strong className="text-[#172033] tabular-nums">
                    {ed.return_date ? formatDate(ed.return_date) : 'One-way'}
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Airline &amp; Travel Class</span>
                  <strong className="text-[#172033]">
                    {formatCatBoostLabel(ed.airline)} · {ed.travel_class}
                  </strong>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Event Status</span>
                  <strong className="text-[#142B4A]">{ed.status || 'Planned'}</strong>
                </div>
              </div>
            </div>

            {/* Section 2: Passenger Details (Sanitized — No Private Contact Details) */}
            <div className="space-y-2.5">
              <div className="bg-[#E8EEF6] text-[#142B4A] font-bold uppercase tracking-wider text-[11px] px-3 py-1.5 rounded flex items-center justify-between">
                <span>2. Passenger Details ({pd.passenger_count || 1} Total Passengers)</span>
                <span className="font-normal text-[10px] text-[#475569]">
                  Privacy Protected: Reference IDs &amp; Names Only
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F6F8FC] border-b border-[#E2E8F0] text-[#142B4A] font-bold uppercase text-[10.5px]">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Passenger Reference ID</th>
                      <th className="py-2 px-3">Passenger Full Name</th>
                      <th className="py-2 px-3">Preferred Airline</th>
                      <th className="py-2 px-3">Preferred Class</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {passengers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-2.5 px-3 text-[#64748B]">
                          {pd.passenger_count || 1} Planned Traveller Slot(s)
                        </td>
                      </tr>
                    ) : (
                      passengers.map((p, idx) => (
                        <tr key={`${p.passenger_code}-${idx}`}>
                          <td className="py-2 px-3 tabular-nums text-[#64748B]">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono font-bold text-[#142B4A]">
                            {p.passenger_code}
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#172033]">{p.full_name}</td>
                          <td className="py-2 px-3 text-[#475569]">
                            {formatAirlineLabel(p.preferred_airline)}
                          </td>
                          <td className="py-2 px-3 text-[#475569]">
                            {p.preferred_class || 'Any Class'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 3: Fare Breakdown */}
            <div className="space-y-2.5">
              <div className="bg-[#E8EEF6] text-[#142B4A] font-bold uppercase tracking-wider text-[11px] px-3 py-1.5 rounded flex items-center justify-between">
                <span>3. Airfare &amp; Discount Breakdown</span>
                <span className="font-semibold text-[10.5px]">
                  {fb.fare_source_label || 'Planning Estimate'}
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-[#E2E8F0]">
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">Base Fare per Passenger</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {formatINRPrecise(fb.base_fare_per_passenger || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">Passenger Count</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {fb.passenger_count || 1}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">
                        Estimated Group Airfare (Base Fare × Passenger Count)
                      </td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {formatINRPrecise(fb.estimated_group_airfare || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">
                        User-Provided Discounts ({fb.discount_type || 'NONE'}
                        {fb.discount_label ? ` · ${fb.discount_label}` : ''})
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-semibold tabular-nums ${
                          fb.user_provided_discount_total > 0 ? 'text-[#16A34A]' : 'text-[#64748B]'
                        }`}
                      >
                        - {formatINRPrecise(fb.user_provided_discount_total || 0)}
                      </td>
                    </tr>
                    <tr className="bg-[#EFF6FF] font-bold text-[#142B4A]">
                      <td className="py-2.5 px-3">Total Estimated Airfare (Net)</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatINRPrecise(fb.total_estimated_airfare || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">Average Fare per Passenger</td>
                      <td className="py-2 px-3 text-right font-bold text-[#2563EB] tabular-nums">
                        {formatINRPrecise(fb.average_fare_per_passenger || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 4: Budget Breakdown */}
            <div className="space-y-2.5">
              <div className="bg-[#E8EEF6] text-[#142B4A] font-bold uppercase tracking-wider text-[11px] px-3 py-1.5 rounded">
                4. Event Budget &amp; Category Allocation Breakdown
              </div>
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-[#E2E8F0]">
                    <tr className="bg-[#F6F8FC] font-bold text-[#142B4A]">
                      <td className="py-2 px-3">Total Planned Event Budget Cap</td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {formatINRPrecise(bb.total_allocated_budget || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">Airfare Allocation</td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {formatINRPrecise(bb.airfare_allocation || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">
                        Other Budget Allocations (Accommodation, Food, Transport, Visa, Insurance,
                        Other)
                      </td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {formatINRPrecise(bb.other_planned_allocations_total || 0)}
                      </td>
                    </tr>
                    <tr className="bg-[#EFF6FF] font-bold text-[#142B4A]">
                      <td className="py-2.5 px-3">Estimated Total Planned Expenditure</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatINRPrecise(bb.total_planned_expenditure || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-[#64748B]">
                        Remaining Budget ({Number(bb.utilization_pct || 0).toFixed(1)}% Utilized)
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-bold tabular-nums ${
                          (bb.remaining_budget || 0) < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                        }`}
                      >
                        {formatINRPrecise(bb.remaining_budget || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 5: Mandatory Important Disclaimer */}
            <div className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] p-4 space-y-1.5 text-[#78350F]">
              <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                <span>Important Disclaimer — AI Predicted Fare / Planning Estimate</span>
              </div>
              <p className="text-xs leading-relaxed">{activeDoc.disclaimer}</p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
