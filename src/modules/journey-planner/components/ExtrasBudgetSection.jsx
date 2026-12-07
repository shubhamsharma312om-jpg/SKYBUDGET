/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShieldAlert,
  Ticket,
} from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';

function getTicketStatusBadge(status) {
  if (status === 'VERIFIED_FREE') {
    return {
      text: 'Free',
      classes: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    };
  }
  if (status === 'VERIFIED_TARIFF') {
    return {
      text: 'Verified',
      classes: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    };
  }
  if (status === 'USER_OVERRIDE') {
    return {
      text: 'Custom',
      classes: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    };
  }
  return {
    text: 'Not Available',
    classes: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  };
}

export default function ExtrasBudgetSection({
  ticketBreakdown,
  miscBreakdown,
  contingencyInfo,
  contingencyPct,
  onSetAttractionFeeOverride,
  onResetAttractionFeeOverride,
  onUpdateMiscCategory,
  onChangeContingencyPct,
}) {
  const [showTicketDetails, setShowTicketDetails] = useState(false);

  if (!ticketBreakdown || !miscBreakdown) return null;

  const shoppingBucket =
    miscBreakdown.miscCategories?.find((c) => c.id === 'shopping') || null;
  const additionalExpenseVal =
    shoppingBucket && shoppingBucket.rawAmount !== ''
      ? shoppingBucket.rawAmount
      : '';

  const verifiedCount =
    (ticketBreakdown.verifiedPricedCount || 0) +
    (ticketBreakdown.verifiedFreeCount || 0) +
    (ticketBreakdown.manualOverrideCount || 0);
  const unavailableCount = ticketBreakdown.unavailableFeeCount || 0;

  return (
    <section
      aria-label="Attraction Tickets, Additional Expenses and Contingency"
      className="space-y-5"
    >
      {/* 1. Compact Attraction Tickets Card + Expandable Details */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                Attraction Tickets
              </span>
              <span className="text-[11px] font-semibold text-[#64748B]">
                {ticketBreakdown.totalSelectedUnique} stop{ticketBreakdown.totalSelectedUnique === 1 ? '' : 's'}
                {verifiedCount > 0 ? ` · ${verifiedCount} verified` : ''}
                {unavailableCount > 0 ? ` · ${unavailableCount} not available` : ''}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-[#142B4A]">
              Estimated Attraction Tickets
            </h3>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="rounded-xl bg-[#FFFFFF] border border-[#BFDBFE] px-4 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Tickets Total ({ticketBreakdown.travellers} Pax)
              </p>
              <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
                {ticketBreakdown.totalAttractionTicketsEstimate !== null
                  ? formatINR(ticketBreakdown.totalAttractionTicketsEstimate)
                  : 'Not Available'}
              </p>
            </div>

            {ticketBreakdown.totalSelectedUnique > 0 && (
              <button
                type="button"
                onClick={() => setShowTicketDetails((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#142B4A] cursor-pointer"
              >
                {showTicketDetails ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Hide Details
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    View Ticket Details
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {showTicketDetails && ticketBreakdown.totalSelectedUnique > 0 && (
          <div className="p-5 border-t border-[#E2E8F0] space-y-3">
            {ticketBreakdown.cityTicketBreakdowns
              .filter((cb) => cb.selectedCount > 0)
              .map((cb) => (
                <div
                  key={cb.stopId}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#142B4A]">
                      #{cb.sequenceIndex} {cb.cityName} ({cb.cityCode})
                    </h4>
                    <span className="text-xs font-extrabold text-[#142B4A] tabular-nums">
                      {cb.citySubtotal !== null ? formatINR(cb.citySubtotal) : 'Not Available'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {cb.items.map((item) => {
                      const badge = getTicketStatusBadge(item.status);
                      return (
                        <div
                          key={item.placeId}
                          className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-[#142B4A]">
                              {item.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.classes}`}
                            >
                              {item.status === 'VERIFIED_FREE' && (
                                <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                              )}
                              {badge.text}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label className="text-[10px] font-bold text-[#64748B] flex items-center gap-1">
                              <span>₹/pax:</span>
                              <input
                                type="number"
                                min="0"
                                step="10"
                                placeholder="Not Avail."
                                value={item.isAvailable ? item.feePerPerson : ''}
                                onChange={(e) =>
                                  onSetAttractionFeeOverride(item.placeId, e.target.value)
                                }
                                className="w-20 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-xs font-bold text-[#142B4A] tabular-nums"
                              />
                            </label>
                            {item.isManualOverride && (
                              <button
                                type="button"
                                onClick={() => onResetAttractionFeeOverride(item.placeId)}
                                title="Reset to verified fee"
                                className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              </button>
                            )}
                            <span className="text-xs font-extrabold text-[#142B4A] tabular-nums min-w-[70px] text-right">
                              {item.isAvailable ? formatINR(item.groupTotal) : 'Not Available'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* 2. Additional Expenses (Single Optional Field) & Contingency Buffer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
                <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                Optional Budget
              </span>
              <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
                Additional Expenses
              </h3>
            </div>
            <span className="text-lg font-extrabold text-[#142B4A] tabular-nums">
              {formatINR(miscBreakdown.totalMiscEstimate)}
            </span>
          </div>

          <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
            <span className="text-xs font-semibold text-[#475569]">
              Additional Expenses (₹)
            </span>
            <input
              type="number"
              min="0"
              step="500"
              placeholder="0"
              value={additionalExpenseVal}
              onChange={(e) =>
                onUpdateMiscCategory('shopping', {
                  billingType: 'FIXED_GROUP',
                  amount: e.target.value,
                })
              }
              className="w-36 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-extrabold text-[#142B4A] text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </label>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Safety Reserve
              </span>
              <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
                Contingency Buffer: {contingencyInfo?.pct ?? 10}%
              </h3>
            </div>
            <span className="text-lg font-extrabold text-[#B45309] tabular-nums">
              {formatINR(contingencyInfo?.amount ?? 0)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-1.5">
              {[5, 10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onChangeContingencyPct(pct)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                    Number(contingencyInfo?.pct) === pct
                      ? 'bg-[#D97706] border-[#D97706] text-[#FFFFFF]'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569] hover:border-[#D97706]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <span>Custom %:</span>
              <input
                type="number"
                min="0"
                max="50"
                step="1"
                value={contingencyPct}
                onChange={(e) => onChangeContingencyPct(e.target.value)}
                className="w-16 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-xs font-extrabold text-[#142B4A] text-right tabular-nums"
              />
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
