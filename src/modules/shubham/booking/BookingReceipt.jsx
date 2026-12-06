/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Download,
  FileCode2,
  Printer,
  MapPin,
  Users,
  Armchair,
  ShieldAlert,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Button, Badge } from '../../../design-system';
import BookingQrCode from './BookingQrCode';
import {
  formatINRPrecise,
  getBookingStatusBadgeVariant,
  getPaymentStatusBadgeVariant,
} from './bookingUtils';
import {
  buildReceiptViewModel,
  downloadReceiptHtmlFallback,
  downloadReceiptPdf,
} from './receiptExport';

export default function BookingReceipt({
  booking,
  showActions = true,
  footerAction = null,
}) {
  const vm = buildReceiptViewModel(booking);
  if (!vm) return null;

  const handleDownloadPdf = () => {
    try {
      downloadReceiptPdf(booking);
    } catch {
      downloadReceiptHtmlFallback(booking);
    }
  };

  const stampStyles =
    vm.stampTone === 'success'
      ? 'border-[#16A34A] bg-[#F0FDF4] text-[#166534]'
      : vm.stampTone === 'error'
      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
      : 'border-[#D97706] bg-[#FFFBEB] text-[#92400E]';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] overflow-hidden shadow-xs">
        {/* Corporate Navy Header */}
        <div className="bg-[#142B4A] text-[#FFFFFF] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold tracking-tight">SKYBUDGET</span>
              <Badge variant={getBookingStatusBadgeVariant(vm.bookingStatus)} size="sm">
                {vm.bookingStatus}
              </Badge>
              <Badge variant={getPaymentStatusBadgeVariant(vm.paymentStatus)} size="sm">
                {vm.paymentStatus}
              </Badge>
            </div>
            <p className="text-xs text-[#BFDBFE]">
              Travel Booking &amp; Financial Receipt · Receipt No:{' '}
              <strong className="text-[#FFFFFF] font-mono">{vm.receiptNumber}</strong> · Generated{' '}
              {vm.generatedAtText}
            </p>
          </div>

          <div className="sm:text-right">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#93C5FD]">
              Booking Reference
            </span>
            <span className="text-lg font-extrabold tracking-wider tabular-nums font-mono">
              {vm.bookingRef}
            </span>
          </div>
        </div>

        {/* Receipt Body Grid */}
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-4">
            {/* Booking Information */}
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  {vm.eventName && (
                    <span className="text-xs font-bold text-[#2563EB] block">
                      Event: {vm.eventName}
                    </span>
                  )}
                  <div className="flex items-center gap-2 text-base font-extrabold text-[#142B4A]">
                    <MapPin className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>
                      {vm.originCity} ({vm.originCode}) → {vm.destinationCity} ({vm.destCode})
                    </span>
                  </div>
                </div>
                <Badge variant="navy" size="sm">
                  {vm.ticketCount} {vm.ticketCount === 1 ? 'Ticket' : 'Tickets'}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1 border-t border-[#E2E8F0]">
                <div>
                  <span className="text-[#64748B] block">Departure Date</span>
                  <strong className="text-[#172033] tabular-nums">{vm.departureDateText}</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Airline &amp; Flight</span>
                  <strong className="text-[#172033]">
                    {vm.airlineLabel} ({vm.flightNumber})
                  </strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Travel Class</span>
                  <strong className="text-[#172033]">{vm.travelClass}</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Primary Organizer</span>
                  <strong className="text-[#172033]">{vm.organizerName}</strong>
                </div>
              </div>
            </div>

            {/* Seat Preferences & Organizer Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
                  <Users className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Contact Details
                </span>
                <p className="font-bold text-[#172033]">{vm.organizerName}</p>
                <p className="text-[#64748B]">
                  {vm.organizerEmail} · {vm.organizerPhone}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-1">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
                  <Armchair className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  Selected Seats ({vm.seatPreferences.length}/{vm.ticketCount})
                </span>
                <p className="font-semibold text-[#172033] break-words tabular-nums">
                  {vm.seatPreferences.length > 0
                    ? vm.seatPreferences.join(', ')
                    : 'No seat preferences specified'}
                </p>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-[#142B4A] text-[11px] pb-1 border-b border-[#E2E8F0]">
                Financial Summary (INR)
              </h4>
              <div className="flex justify-between py-1 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Predicted Fare Per Passenger</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {formatINRPrecise(vm.unitFare)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Total Base Airfare ({vm.ticketCount} tickets)</span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {formatINRPrecise(vm.baseFareTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Applicable Discount</span>
                <span className="font-semibold text-[#16A34A] tabular-nums">
                  {vm.discountAmount > 0 ? `- ${formatINRPrecise(vm.discountAmount)}` : '₹0.00'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">
                  Additional Charges{vm.additionalChargesNote ? ` (${vm.additionalChargesNote})` : ''}
                </span>
                <span className="font-semibold text-[#172033] tabular-nums">
                  {formatINRPrecise(vm.additionalCharges)}
                </span>
              </div>
              {vm.additionalBudgetAmount > 0 && (
                <div className="flex justify-between py-1 border-b border-[#F1F5F9]">
                  <span className="text-[#64748B]">Additional Event Budget Allocations</span>
                  <span className="font-semibold text-[#172033] tabular-nums">
                    {formatINRPrecise(vm.additionalBudgetAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 px-3 py-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
                <span className="font-bold text-[#142B4A] text-sm">
                  {vm.additionalBudgetAmount > 0 ? 'Final Estimated Amount' : 'Final Booking Amount'}
                </span>
                <span className="font-extrabold text-[#2563EB] text-lg tabular-nums">
                  {formatINRPrecise(vm.finalAmount)}
                </span>
              </div>
            </div>

            {/* Payment Information */}
            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#E2E8F0]">
                <h4 className="font-bold uppercase tracking-wider text-[#142B4A] text-[11px]">
                  Payment Information
                </h4>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border-2 font-extrabold text-[11px] tracking-wide ${stampStyles}`}
                >
                  {vm.stampTone === 'success' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : vm.stampTone === 'error' ? (
                    <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {vm.stampText}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-[#64748B] block">Payment Method</span>
                  <strong className="text-[#172033]">{vm.paymentMethod}</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Selected Status</span>
                  <strong className="text-[#172033]">{vm.paymentStatus}</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Payment Reference</span>
                  <strong className="text-[#172033]">{vm.paymentReference}</strong>
                </div>
              </div>
              <p className="text-[11px] text-[#64748B] pt-1">{vm.stampDescription}</p>
            </div>
          </div>

          {/* Right Verification QR & Disclaimer Footer */}
          <div className="lg:col-span-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col items-center text-center space-y-3">
            <BookingQrCode
              value={vm.qrPayload}
              bookingStatus={vm.bookingStatus}
              paymentStatus={vm.paymentStatus}
              isPaymentVerified={vm.isPaidVerified}
              size={156}
            />
            <div className="text-[11px] text-[#64748B] leading-relaxed space-y-1">
              <p>
                Encodes <strong className="text-[#172033]">{vm.bookingRef}</strong> ({vm.receiptNumber}).
              </p>
              <p>
                This QR identifies the booking reference only and is not proof of bank settlement.
                AI airfare estimates are planning figures and not live airline tickets.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Export & Navigation Actions */}
      {showActions && (
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Download}
              onClick={handleDownloadPdf}
            >
              Download PDF Receipt
            </Button>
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
              icon={FileCode2}
              onClick={() => downloadReceiptHtmlFallback(booking)}
            >
              HTML Export
            </Button>
          </div>
          {footerAction}
        </div>
      )}
    </div>
  );
}
