/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck2,
  Printer,
  Save,
  X,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Select,
} from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { formatINRPrecise } from '../predictionContext';
import BookingReceipt from '../../../shubham/booking/BookingReceipt';
import CustomerProposalWorkspace from '../../../proposals/CustomerProposalWorkspace';
import {
  DEMO_PAYMENT_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  getPaymentStatusBadgeVariant,
} from '../../../shubham/booking/bookingUtils';
import {
  downloadReceiptHtmlFallback,
  downloadReceiptPdf,
} from '../../../shubham/booking/receiptExport';

/**
 * Payment & Receipt section (final Event Planner section).
 * Replaces redundant Review & Save UI cleanly with:
 * - Concise Payment Summary & manual demonstration Payment Status selector (Paid / Not Paid / Failed)
 * - Explicit Confirm & Save triggering atomic Event + Budget + My Bookings persistence (duplicate-safe)
 * - Embedded Corporate Receipt with QR verification code, status stamp, PDF download, and print
 */
export default function PlannerReviewAndSaveStep({
  eventDetails,
  selectedPassengers = [],
  selectedSeats = [],
  predictionContext = null,
  fareIntelligence,
  budgetIntelligence,
  paymentMethod = 'UPI / QR',
  onChangePaymentMethod,
  demoPaymentStatus = 'Not Paid',
  onChangeDemoPaymentStatus,
  savedEvent = null,
  savedEventBooking = null,
  submitting = false,
  onBackToStep4,
  onConfirmFinalSave,
  onOpenEventsDirectory,
  onOpenMyBookings,
  onPlanAnotherEvent,
  onCancelPlanning,
}) {
  const passengerCount = fareIntelligence.passengerCount;
  const totalAirfare = fareIntelligence.estimatedTotalGroupFare || 0;
  const discountAmount = fareIntelligence.appliedDiscountTotal || 0;
  const additionalCharges = fareIntelligence.additionalChargesAmount || 0;
  const additionalBudget = budgetIntelligence.additionalPlannedExpenses || 0;
  const finalEstimatedAmount =
    (fareIntelligence.finalEstimatedTotal || 0) + additionalBudget;

  const previewBookingModel = useMemo(() => {
    if (savedEventBooking) return savedEventBooking;

    const unitFare =
      fareIntelligence.activeFarePerPassenger ||
      predictionContext?.predicted_price ||
      0;

    return {
      id: savedEvent?.id || null,
      booking_ref: savedEvent?.event_code
        ? `PENDING-${savedEvent.event_code}`
        : 'PENDING-SAVE',
      receipt_number: 'PREVIEW-UNSAVED',
      booking_source: 'EVENT_PLANNER',
      event_name: eventDetails.resolvedEventName,
      booking_status:
        demoPaymentStatus === 'Paid'
          ? 'Confirmed'
          : demoPaymentStatus === 'Failed'
          ? 'Payment Failed'
          : 'Pending Payment',
      payment_status: demoPaymentStatus,
      payment_method: paymentMethod,
      is_demo_payment: true,
      is_payment_verified: false,
      travel_type: eventDetails.travelType || 'INDIVIDUAL',
      organizer_name:
        eventDetails.organizerName ||
        selectedPassengers[0]?.full_name ||
        'Primary Organizer',
      organizer_email: selectedPassengers[0]?.email || '',
      organizer_phone: selectedPassengers[0]?.phone || '',
      source_city: eventDetails.sourceCity,
      destination_city: eventDetails.destinationCity,
      departure_date: eventDetails.departureDate,
      airline: eventDetails.airline,
      flight_number: predictionContext?.flight || 'Scheduled',
      travel_class: eventDetails.travelClass,
      ticket_count: passengerCount,
      seat_preferences: selectedSeats,
      passenger_details: selectedPassengers,
      predicted_fare_per_ticket: fareIntelligence.originalCatBoostFare,
      unit_fare_inr: unitFare,
      base_fare_total_inr: totalAirfare,
      discount_amount_inr: discountAmount,
      additional_charges_inr: additionalCharges,
      additional_charges_note: fareIntelligence.additionalChargesLabel || '',
      final_amount_inr: finalEstimatedAmount,
      currency: 'INR',
      receipt_meta: {
        additional_budget_inr: additionalBudget,
        total_event_budget_inr: budgetIntelligence.totalAllocatedEventBudget || 0,
      },
      created_at: new Date().toISOString(),
    };
  }, [
    savedEventBooking,
    savedEvent,
    eventDetails,
    selectedPassengers,
    selectedSeats,
    fareIntelligence,
    budgetIntelligence,
    predictionContext,
    passengerCount,
    totalAirfare,
    discountAmount,
    additionalCharges,
    additionalBudget,
    finalEstimatedAmount,
    paymentMethod,
    demoPaymentStatus,
  ]);

  const handleDownloadPdf = () => {
    try {
      downloadReceiptPdf(previewBookingModel);
    } catch {
      downloadReceiptHtmlFallback(previewBookingModel);
    }
  };

  return (
    <div className="space-y-6">
      {/* Payment Summary & Demonstration Status Card */}
      <Card
        title="Payment & Receipt"
        subtitle="Confirm event booking summary, set demonstration payment status, save record, and export receipt"
        action={
          <Badge variant={getPaymentStatusBadgeVariant(demoPaymentStatus)} size="sm">
            Payment: {demoPaymentStatus}
          </Badge>
        }
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Concise Payment Summary */}
            <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3 text-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A] pb-2 border-b border-[#E2E8F0]">
                Payment Summary
              </h3>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Event Name</dt>
                  <dd className="font-bold text-[#172033] text-right">
                    {eventDetails.resolvedEventName}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Primary Organizer</dt>
                  <dd className="font-semibold text-[#172033] text-right">
                    {eventDetails.organizerName ||
                      selectedPassengers[0]?.full_name ||
                      'Primary Contact'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Route</dt>
                  <dd className="font-semibold text-[#172033] text-right">
                    {eventDetails.sourceCity} → {eventDetails.destinationCity}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Departure Date</dt>
                  <dd className="font-semibold text-[#172033] text-right tabular-nums">
                    {eventDetails.departureDate
                      ? formatDate(eventDetails.departureDate)
                      : 'Not set'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Passenger Count</dt>
                  <dd className="font-semibold text-[#172033] text-right tabular-nums">
                    {passengerCount} ({selectedSeats.length} seat pref{selectedSeats.length === 1 ? '' : 's'})
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Total Airfare</dt>
                  <dd className="font-semibold text-[#172033] text-right tabular-nums">
                    {formatINRPrecise(totalAirfare)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Discount</dt>
                  <dd className="font-semibold text-[#16A34A] text-right tabular-nums">
                    {discountAmount > 0
                      ? `- ${formatINRPrecise(discountAmount)}`
                      : formatINRPrecise(0)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Additional Budget</dt>
                  <dd className="font-semibold text-[#172033] text-right tabular-nums">
                    {formatINRPrecise(additionalBudget + additionalCharges)}
                  </dd>
                </div>
              </dl>

              <div className="rounded-lg bg-[#142B4A] text-[#FFFFFF] px-4 py-3 flex items-center justify-between">
                <span className="font-bold">Final Estimated Amount (INR)</span>
                <span className="text-lg font-extrabold tabular-nums">
                  {formatINRPrecise(finalEstimatedAmount)}
                </span>
              </div>
            </div>

            {/* Authorized Manual Demonstration Payment Controls */}
            <div className="lg:col-span-5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E2E8F0]">
                <CreditCard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                  Payment Status (Demonstration Workflow)
                </h3>
              </div>

              <Select
                label="Payment Method"
                value={paymentMethod}
                disabled={Boolean(savedEvent)}
                onChange={(e) => onChangePaymentMethod && onChangePaymentMethod(e.target.value)}
                options={PAYMENT_METHOD_OPTIONS}
              />

              <Select
                label="Payment Status (Manual)"
                value={demoPaymentStatus}
                disabled={Boolean(savedEvent)}
                onChange={(e) =>
                  onChangeDemoPaymentStatus && onChangeDemoPaymentStatus(e.target.value)
                }
                options={DEMO_PAYMENT_STATUS_OPTIONS}
              />

              <p className="text-[11px] text-[#64748B] leading-relaxed">
                {demoPaymentStatus === 'Not Paid'
                  ? 'Not Paid selected: Saving stores this trip in Events without issuing a receipt and launches the Customer Proposal Generator.'
                  : demoPaymentStatus === 'Paid'
                  ? 'Paid selected: Saving records settlement on the event and generates the official PDF Payment Receipt.'
                  : 'Failed selected: Records failed payment status without generating a customer proposal.'}
              </p>

              {!savedEvent ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon={Save}
                  loading={submitting}
                  disabled={!budgetIntelligence?.isBudgetStepValid || !predictionContext}
                  onClick={() => onConfirmFinalSave({ issueInitialQuotation: true })}
                >
                  {submitting
                    ? 'Saving Event & Workflow...'
                    : demoPaymentStatus === 'Not Paid'
                    ? 'Save Event & Open Proposal Generator'
                    : demoPaymentStatus === 'Failed'
                    ? 'Save Event (Payment Failed)'
                    : 'Confirm & Save Event & Receipt'}
                </Button>
              ) : (
                <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 flex items-start gap-2 text-xs text-[#166534]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-bold">
                      Saved Event {savedEvent.event_code}
                      {savedEventBooking ? ` & Booking ${savedEventBooking.booking_ref}` : ''}
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Available in Events Directory and My Bookings.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Navigation Controls */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {!savedEvent && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={ArrowLeft}
                    onClick={onBackToStep4}
                    disabled={submitting}
                  >
                    Back to Budget Overview
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={X}
                    onClick={onCancelPlanning}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                </>
              )}
              {savedEvent && (
                <>
                  {typeof onOpenMyBookings === 'function' && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      icon={FileCheck2}
                      onClick={onOpenMyBookings}
                    >
                      View in My Bookings
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    iconRight={ArrowRight}
                    onClick={onOpenEventsDirectory}
                  >
                    Open Events Directory
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onPlanAnotherEvent}
                  >
                    Plan Another Event
                  </Button>
                </>
              )}
            </div>

            {demoPaymentStatus === 'Paid' && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={Printer}
                  onClick={() => window.print()}
                >
                  Print Receipt
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={Download}
                  onClick={handleDownloadPdf}
                >
                  Download PDF Receipt
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* OPTION B: Payment Status = Not Paid -> Launch Customer Proposal Generator (NO Receipt!) */}
      {savedEvent && demoPaymentStatus === 'Not Paid' && (
        <Card
          title={`Customer Proposal Generator — ${savedEvent.event_code}`}
          subtitle="Generate a branded 3-template PDF proposal & compose customer email. Payment Receipt unlocks once settled to Paid in Events."
        >
          <CustomerProposalWorkspace
            event={{
              ...savedEvent,
              payment_status: 'Not Paid',
              linked_booking: savedEventBooking || null,
            }}
            linkedBooking={savedEventBooking}
            onOpenEventsDirectory={onOpenEventsDirectory}
            onResetWorkflow={onPlanAnotherEvent}
          />
        </Card>
      )}

      {/* OPTION A: Payment Status = Paid (or pre-save Paid preview) -> Official Receipt */}
      {demoPaymentStatus !== 'Not Paid' && (savedEvent || demoPaymentStatus === 'Paid') && (
        <Card
          title={
            savedEventBooking
              ? `Corporate Event Receipt — ${savedEventBooking.receipt_number}`
              : 'Receipt Preview (Save Above to Issue Official Booking Reference)'
          }
          subtitle={
            demoPaymentStatus === 'Failed'
              ? 'Payment Failed status recorded; no customer proposal generated.'
              : 'Consistent SKYBUDGET corporate format matching My Bookings and PDF export'
          }
        >
          <BookingReceipt booking={previewBookingModel} showActions />
        </Card>
      )}
    </div>
  );
}
