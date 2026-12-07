/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Plane,
  Calendar,
  Users,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  FileText,
  Armchair,
} from 'lucide-react';
import { Badge } from '../../design-system';
import { formatDate } from '../../shared/utilities/formatters';
import { formatProposalInr } from './proposalTemplates';
import { buildProposalViewModel } from './proposalPdfGenerator';

export default function CustomerProposalPreview({
  proposal,
  event,
  formOverrides = null,
}) {
  const [activePage, setActivePage] = useState('all'); // 'all' | 'cover' | 'details'

  const vm = useMemo(
    () => buildProposalViewModel(proposal, event, formOverrides),
    [proposal, event, formOverrides]
  );

  const t = vm.template;
  const k = vm.templateKey;

  const headerClass =
    k === 'EXECUTIVE'
      ? 'bg-[#0F2342] text-[#FFFFFF] border-b-4 border-[#C89B3C]'
      : k === 'PREMIUM_TRAVEL'
      ? 'bg-[#F0F9FF] text-[#0F172A] border-b-2 border-[#0D9488] border-l-8 border-l-[#0D9488]'
      : 'bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#E11D48] text-[#FFFFFF] border-b-4 border-[#F59E0B]';

  const frameBorderClass =
    k === 'EXECUTIVE'
      ? 'border-2 border-[#0F2342] ring-1 ring-inset ring-[#C89B3C]/60'
      : k === 'PREMIUM_TRAVEL'
      ? 'border border-[#BAE6FD] border-l-8 border-l-[#0D9488]'
      : 'border-2 border-[#DDD6FE] border-t-4 border-t-[#E11D48]';

  const sectionHeaderClass =
    k === 'EXECUTIVE'
      ? 'bg-[#F8F5EE] text-[#0F2342] border-l-4 border-[#C89B3C] border-b border-[#0F2342]/30'
      : k === 'PREMIUM_TRAVEL'
      ? 'bg-[#0D9488] text-[#FFFFFF] rounded-md'
      : 'bg-[#EEF2FF] text-[#312E81] border-l-4 border-[#E11D48] border-b border-[#F59E0B]';

  return (
    <div className="space-y-3">
      {/* Page Toggle Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
          <FileText className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>Live Proposal Preview ({t.label})</span>
        </div>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px] font-semibold">
          {[
            { id: 'all', label: 'All Pages' },
            { id: 'cover', label: 'Cover Page' },
            { id: 'details', label: 'Breakdown & Terms' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePage(tab.id)}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                activePage === tab.id
                  ? 'bg-[#FFFFFF] text-[#142B4A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* PAGE 1: COVER SHEET */}
      {(activePage === 'all' || activePage === 'cover') && (
        <div className={`rounded-xl bg-[#FFFFFF] overflow-hidden shadow-xs ${frameBorderClass}`}>
          <div className={`p-5 ${headerClass}`}>
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-md flex items-center justify-center font-black text-xs border"
                    style={{
                      backgroundColor: t.colors.secondary,
                      borderColor: k === 'PREMIUM_TRAVEL' ? '#0D9488' : '#FFFFFF40',
                      color: '#FFFFFF',
                    }}
                  >
                    SB
                  </span>
                  <div>
                    <span className="text-base font-extrabold tracking-wide block leading-none">
                      SKYBUDGET
                    </span>
                    <span className="text-[10px] uppercase tracking-wider opacity-85">
                      {t.subtitle}
                    </span>
                  </div>
                </div>
                <h3 className="text-lg font-extrabold tracking-tight pt-1">
                  CUSTOMER TRAVEL PROPOSAL
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <Badge variant="neutral" size="sm">
                    Event: {vm.event.eventCode}
                  </Badge>
                  <Badge
                    variant={vm.paymentStatus === 'Paid' ? 'success' : 'warning'}
                    size="sm"
                  >
                    Payment: {vm.paymentStatus}
                  </Badge>
                  <Badge variant="info" size="sm">
                    {vm.proposalStatus}
                  </Badge>
                </div>
              </div>

              <div
                className={`rounded-lg p-3 text-xs space-y-1 shrink-0 min-w-[190px] ${
                  k === 'PREMIUM_TRAVEL'
                    ? 'bg-[#FFFFFF] border border-[#BAE6FD] text-[#0F172A]'
                    : 'bg-[#FFFFFF]/10 border border-[#FFFFFF]/25'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                  Proposal Reference
                </p>
                <p className="font-mono font-bold text-xs">{vm.proposalRef}</p>
                <p className="text-[11px] opacity-90">
                  Issued: {formatDate(vm.generatedAt)}
                </p>
                <p className="text-[11px] font-semibold">
                  {vm.validUntil
                    ? `Valid Until: ${formatDate(vm.validUntil)}`
                    : 'Validity: Upon Confirmation'}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Hero Route Banner */}
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: t.colors.tintBg,
                borderColor: t.colors.border,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: t.colors.secondary }}
                >
                  {vm.event.travelType} · {vm.event.eventType}
                </span>
                <span className="text-xs font-semibold text-[#475569]">
                  {vm.flight.airlineLabel} ({vm.flight.flightNumber}) · {vm.flight.travelClass}
                </span>
              </div>
              <h4
                className="text-base font-extrabold leading-snug"
                style={{ color: t.colors.primary }}
              >
                {vm.event.eventName}
              </h4>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <span
                    className="text-xl font-black tracking-tight block leading-none"
                    style={{ color: t.colors.primary }}
                  >
                    {vm.event.sourceCode}
                  </span>
                  <span className="text-xs text-[#64748B]">{vm.event.sourceCity}</span>
                </div>
                <div className="flex-1 flex flex-col items-center">
                  <div className="w-full flex items-center gap-2">
                    <span
                      className="h-[2px] flex-1"
                      style={{ backgroundColor: t.colors.secondary }}
                    />
                    <Plane
                      className="w-4 h-4 shrink-0"
                      style={{ color: t.colors.primary }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-[2px] flex-1"
                      style={{ backgroundColor: t.colors.secondary }}
                    />
                  </div>
                  <span className="text-[10px] text-[#64748B] mt-1">
                    {vm.flight.stops || 'Scheduled Service'}
                  </span>
                </div>
                <div className="text-right">
                  <span
                    className="text-xl font-black tracking-tight block leading-none"
                    style={{ color: t.colors.primary }}
                  >
                    {vm.event.destinationCode}
                  </span>
                  <span className="text-xs text-[#64748B]">{vm.event.destinationCity}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#CBD5E1]/70 flex flex-wrap items-center gap-4 text-xs text-[#334155]">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatDate(vm.event.departureDate)}
                  {vm.event.returnDate ? ` – ${formatDate(vm.event.returnDate)}` : ' (One-Way)'}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  {vm.event.passengerCount} Traveller{vm.event.passengerCount === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            {/* Client + Investment Cards */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-6 rounded-xl border border-[#E2E8F0] p-4 space-y-1.5 bg-[#FFFFFF]">
                <p
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: t.colors.secondary }}
                >
                  Prepared Exclusively For
                </p>
                <p
                  className="text-sm font-extrabold"
                  style={{ color: t.colors.primary }}
                >
                  {vm.customer.name}
                </p>
                <p className="text-xs text-[#475569] inline-flex items-center gap-1.5 break-all">
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {vm.customer.email || 'Email pending'}
                </p>
                {vm.customer.phone && (
                  <p className="text-xs text-[#475569] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {vm.customer.phone}
                  </p>
                )}
              </div>

              <div
                className="md:col-span-6 rounded-xl p-4 text-[#FFFFFF] space-y-1.5"
                style={{ backgroundColor: t.colors.primary }}
              >
                <p
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: k === 'VIBRANT_JOURNEY' ? '#FCD34D' : t.colors.secondary }}
                >
                  Quoted Trip Investment
                </p>
                <p className="text-xl font-black tabular-nums">
                  {formatProposalInr(vm.fare.quotedTotal)}
                </p>
                <p className="text-xs text-[#E2E8F0] tabular-nums">
                  Average / Traveller: {formatProposalInr(vm.fare.avgPerPax)}
                </p>
                <p className="text-[11px] flex items-center gap-1 opacity-90">
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {vm.fare.fareSourceType === 'CATBOOST_PREDICTED'
                    ? 'Verified CatBoost AI Airfare Estimate'
                    : 'Planning Quotation Estimate'}
                </p>
              </div>
            </div>

            {/* Personal Message */}
            <div
              className="rounded-xl border p-4 space-y-1.5"
              style={{
                backgroundColor: t.colors.accentSoft,
                borderColor: t.colors.border,
              }}
            >
              <p
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: t.colors.primary }}
              >
                Personal Note
              </p>
              <p className="text-xs text-[#334155] whitespace-pre-line leading-relaxed">
                {vm.personalMessage || 'Personalized customer message will appear here.'}
              </p>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>{vm.proposalRef}</span>
            <span className="font-semibold">Page 1 of 2 (Cover Sheet)</span>
          </div>
        </div>
      )}

      {/* PAGE 2: SCHEDULE, PRICING, PASSENGERS & TERMS */}
      {(activePage === 'all' || activePage === 'details') && (
        <div className={`rounded-xl bg-[#FFFFFF] overflow-hidden shadow-xs ${frameBorderClass}`}>
          <div className="p-5 space-y-5">
            {/* Schedule & Seats */}
            <div className="space-y-2">
              <div className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${sectionHeaderClass}`}>
                1. Flight Schedule &amp; Seat Preferences
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <span className="text-[#64748B] block text-[11px]">Carrier &amp; Flight</span>
                  <strong className="text-[#172033]">
                    {vm.flight.airlineLabel} ({vm.flight.flightNumber}) · {vm.flight.travelClass}
                  </strong>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <span className="text-[#64748B] block text-[11px] flex items-center gap-1">
                    <Armchair className="w-3 h-3" aria-hidden="true" /> Seat Preferences
                  </span>
                  <strong className="text-[#172033]">
                    {vm.flight.seatPreferences.length > 0
                      ? vm.flight.seatPreferences.join(', ')
                      : 'Flexible / Standard Assignment'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Pricing Table */}
            <div className="space-y-2">
              <div className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${sectionHeaderClass}`}>
                2. Itemized Financial &amp; Budget Summary (INR)
              </div>
              <div className="overflow-hidden rounded-lg border border-[#E2E8F0] text-xs">
                <table className="w-full">
                  <tbody className="divide-y divide-[#E2E8F0]">
                    <tr>
                      <td className="px-3 py-2 text-[#475569]">
                        Estimated Fare per Traveller ({vm.event.passengerCount} pax)
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172033]">
                        {formatProposalInr(vm.fare.unitFare)}
                      </td>
                    </tr>
                    <tr className="bg-[#F8FAFC]">
                      <td className="px-3 py-2 text-[#475569]">Base Group Airfare Subtotal</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172033]">
                        {formatProposalInr(vm.fare.groupFare)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-[#475569]">Discounts</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#16A34A]">
                        {vm.fare.discountAmount > 0
                          ? `- ${formatProposalInr(vm.fare.discountAmount)}`
                          : formatProposalInr(0)}
                      </td>
                    </tr>
                    <tr className="bg-[#F8FAFC]">
                      <td className="px-3 py-2 text-[#475569]">
                        Additional Charges / Trip Allocations
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172033]">
                        {formatProposalInr(vm.fare.additionalCharges)}
                      </td>
                    </tr>
                    {vm.budget.hasExtendedBudget && vm.budget.totalAllocatedBudget > 0 && (
                      <tr>
                        <td className="px-3 py-2 text-[#475569]">
                          Configured Event Budget Cap (Accom/Food/Transport/Other incl.)
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#172033]">
                          {formatProposalInr(vm.budget.totalAllocatedBudget)}
                        </td>
                      </tr>
                    )}
                    <tr
                      className="text-[#FFFFFF]"
                      style={{ backgroundColor: t.colors.primary }}
                    >
                      <td className="px-3 py-2.5 font-bold">Total Quoted Investment (INR)</td>
                      <td
                        className="px-3 py-2.5 text-right font-extrabold tabular-nums"
                        style={{
                          color:
                            k === 'VIBRANT_JOURNEY' ? '#FCD34D' : t.colors.secondary,
                        }}
                      >
                        {formatProposalInr(vm.fare.quotedTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Passengers */}
            <div className="space-y-2">
              <div className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${sectionHeaderClass}`}>
                3. Passenger Roster ({vm.passengers.length || vm.event.passengerCount})
              </div>
              {vm.passengers.length === 0 ? (
                <p className="text-xs text-[#64748B] px-1">
                  {vm.event.passengerCount} planned traveller slot(s). Detailed passenger names will be finalized upon confirmation.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-2.5 py-2">#</th>
                        <th className="px-2.5 py-2">Name</th>
                        <th className="px-2.5 py-2">Airline</th>
                        <th className="px-2.5 py-2">Class</th>
                        <th className="px-2.5 py-2 text-right">Seat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {vm.passengers.slice(0, 12).map((p) => (
                        <tr key={`${p.code}-${p.index}`}>
                          <td className="px-2.5 py-1.5 text-[#64748B]">{p.index}</td>
                          <td className="px-2.5 py-1.5 font-semibold text-[#172033]">
                            {p.fullName}
                          </td>
                          <td className="px-2.5 py-1.5 text-[#64748B]">{p.airline}</td>
                          <td className="px-2.5 py-1.5 text-[#64748B]">{p.travelClass}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono font-semibold text-[#2563EB]">
                            {p.seat}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {vm.passengers.length > 12 && (
                    <p className="px-3 py-1.5 text-[11px] text-[#64748B] bg-[#F8FAFC] border-t border-[#E2E8F0]">
                      + {vm.passengers.length - 12} more passengers included automatically in exported PDF.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Terms */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#142B4A]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>Terms, Conditions &amp; Payment Notice</span>
              </div>
              <div
                className="rounded-lg border p-3 text-[11px] text-[#475569] whitespace-pre-line leading-relaxed"
                style={{
                  backgroundColor: t.colors.accentSoft,
                  borderColor: t.colors.border,
                }}
              >
                {vm.termsAndConditions}
              </div>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
            <span>{vm.proposalRef}</span>
            <span className="font-semibold">Page 2 of 2 (Breakdown &amp; Terms)</span>
          </div>
        </div>
      )}
    </div>
  );
}
