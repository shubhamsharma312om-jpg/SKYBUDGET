/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Info,
  Plus,
  RotateCcw,
  ShieldAlert,
  Ticket,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../../../shared/utilities/formatters';

function getTicketStatusBadge(status) {
  if (status === 'VERIFIED_FREE') {
    return {
      text: 'Verified Free Entry',
      classes: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    };
  }
  if (status === 'VERIFIED_TARIFF') {
    return {
      text: 'Verified Reference Tariff',
      classes: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    };
  }
  if (status === 'USER_OVERRIDE') {
    return {
      text: 'User Estimate',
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
  onAddCustomMiscItem,
  onUpdateCustomMiscItem,
  onRemoveCustomMiscItem,
  onChangeContingencyPct,
}) {
  const [newCustomLabel, setNewCustomLabel] = useState('');
  const [newCustomBilling, setNewCustomBilling] = useState('FIXED_GROUP');
  const [newCustomAmount, setNewCustomAmount] = useState('');

  if (!ticketBreakdown || !miscBreakdown) return null;

  const handleAddCustomSubmit = (e) => {
    e.preventDefault();
    const cleanLabel = newCustomLabel.trim();
    if (!cleanLabel) return;
    onAddCustomMiscItem({
      label: cleanLabel,
      billingType: newCustomBilling,
      amount: newCustomAmount,
    });
    setNewCustomLabel('');
    setNewCustomAmount('');
  };

  return (
    <section
      aria-label="Attraction Tickets, Miscellaneous and Contingency Estimator"
      className="space-y-5"
    >
      {/* 1. Attraction Entry Tickets & Activities */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                Attraction Entry Tickets &amp; Activities
              </span>
              <span className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                Verified Public Tariffs + Manual Estimates ({ticketBreakdown.travellers} Pax)
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
              Selected Sightseeing Tickets &amp; Entry Fees ({ticketBreakdown.totalSelectedUnique} Unique Selected)
            </h3>
            <p className="text-xs text-[#64748B]">
              Free entries show ₹0 only when verified; unknown activity fees stay marked &ldquo;Not Available&rdquo; unless you enter an estimate.
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#BFDBFE] px-4 py-2 text-right shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Attraction Tickets Total
            </p>
            <p className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
              {ticketBreakdown.totalAttractionTicketsEstimate !== null
                ? formatINR(ticketBreakdown.totalAttractionTicketsEstimate)
                : 'Not Available'}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {ticketBreakdown.duplicateSkippedCount > 0 && (
            <p className="text-[11px] font-semibold text-[#0F766E]">
              {ticketBreakdown.duplicateSkippedCount} duplicate attraction selection(s) automatically excluded from billing.
            </p>
          )}

          {ticketBreakdown.totalSelectedUnique === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-xs text-[#64748B]">
              No attractions selected yet. Pick attractions in Step 4 above to review verified ticket prices or enter activity budgets.
            </div>
          ) : (
            <div className="space-y-4">
              {ticketBreakdown.cityTicketBreakdowns
                .filter((cb) => cb.selectedCount > 0)
                .map((cb) => (
                  <div
                    key={cb.stopId}
                    className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-[#142B4A]">
                        #{cb.sequenceIndex} {cb.cityName} ({cb.cityCode}) · {cb.selectedCount} Selected Stop{cb.selectedCount > 1 ? 's' : ''}
                      </h4>
                      <span className="text-xs font-extrabold text-[#142B4A] tabular-nums">
                        City Subtotal:{' '}
                        {cb.citySubtotal !== null ? formatINR(cb.citySubtotal) : 'Not Available'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {cb.items.map((item) => {
                        const badge = getTicketStatusBadge(item.status);
                        return (
                          <div
                            key={item.placeId}
                            className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-[#142B4A]">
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
                              <p className="text-[11px] text-[#64748B]">
                                {item.categoryLabel} &middot; {item.sourceLabel}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 shrink-0">
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`ticket-fee-${item.placeId}`}
                                  className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                                >
                                  ₹ / Pax:
                                </label>
                                <input
                                  id={`ticket-fee-${item.placeId}`}
                                  type="number"
                                  min="0"
                                  step="10"
                                  placeholder="Not Avail."
                                  value={item.isAvailable ? item.feePerPerson : ''}
                                  onChange={(e) =>
                                    onSetAttractionFeeOverride(item.placeId, e.target.value)
                                  }
                                  className="w-24 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-xs font-bold text-[#142B4A] tabular-nums"
                                />
                                {item.isManualOverride && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onResetAttractionFeeOverride(item.placeId)
                                    }
                                    title="Reset to verified lookup"
                                    className="text-[10px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                                    Reset
                                  </button>
                                )}
                              </div>

                              <div className="min-w-[95px] text-right tabular-nums">
                                <p className="text-[10px] text-[#64748B]">
                                  Group ({item.travellers}x)
                                </p>
                                <p
                                  className={`text-xs font-extrabold ${
                                    item.isAvailable ? 'text-[#142B4A]' : 'text-[#B45309]'
                                  }`}
                                >
                                  {item.isAvailable
                                    ? formatINR(item.groupTotal)
                                    : 'Not Available'}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {cb.warnings?.map((w) => (
                      <p
                        key={w}
                        className="text-[11px] font-semibold text-[#BE123C] flex items-center gap-1"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {w}
                      </p>
                    ))}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Miscellaneous Expenses & 3. Emergency Contingency */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Miscellaneous Expenses */}
        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0FDFA] border border-[#99F6E4] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                Miscellaneous Travel Allowances
              </span>
              <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
                Shopping, Snacks, Parking &amp; Custom Expenses
              </h3>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Misc Total
              </p>
              <p className="text-base font-extrabold text-[#0F766E] tabular-nums">
                {formatINR(miscBreakdown.totalMiscEstimate)}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-3">
            {miscBreakdown.allRows.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#142B4A]">{row.label}</p>
                  <p className="text-[11px] text-[#64748B]">{row.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={row.billingType}
                    onChange={(e) =>
                      row.isCustom
                        ? onUpdateCustomMiscItem(row.id, { billingType: e.target.value })
                        : onUpdateMiscCategory(row.id, { billingType: e.target.value })
                    }
                    aria-label={`${row.label} billing mode`}
                    className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[11px] font-semibold text-[#142B4A]"
                  >
                    <option value="FIXED_GROUP">Fixed Group</option>
                    <option value="PER_PERSON">
                      Per Person ({miscBreakdown.travellers}x)
                    </option>
                  </select>

                  <input
                    type="number"
                    min="0"
                    step="100"
                    placeholder="0"
                    value={row.rawAmount}
                    onChange={(e) =>
                      row.isCustom
                        ? onUpdateCustomMiscItem(row.id, { amount: e.target.value })
                        : onUpdateMiscCategory(row.id, { amount: e.target.value })
                    }
                    aria-label={`${row.label} INR amount`}
                    className="w-24 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-bold text-[#142B4A] tabular-nums"
                  />

                  <span className="min-w-[76px] text-right text-xs font-extrabold text-[#142B4A] tabular-nums">
                    {formatINR(row.total)}
                  </span>

                  {row.isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCustomMiscItem(row.id)}
                      aria-label={`Remove ${row.label}`}
                      className="rounded-lg p-1 text-[#BE123C] hover:bg-[#FFF1F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Add Custom Expense Form */}
            <form
              onSubmit={handleAddCustomSubmit}
              className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                placeholder="Custom item (e.g. Boating / Guide Fee)"
                value={newCustomLabel}
                onChange={(e) => setNewCustomLabel(e.target.value)}
                className="flex-1 min-w-[180px] rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
              />
              <select
                value={newCustomBilling}
                onChange={(e) => setNewCustomBilling(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
              >
                <option value="FIXED_GROUP">Fixed Group</option>
                <option value="PER_PERSON">Per Person</option>
              </select>
              <input
                type="number"
                min="0"
                step="50"
                placeholder="₹ Amount"
                value={newCustomAmount}
                onChange={(e) => setNewCustomAmount(e.target.value)}
                className="w-24 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#142B4A] tabular-nums"
              />
              <button
                type="submit"
                disabled={!newCustomLabel.trim()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#94A3B8] px-3 py-1.5 text-xs font-bold text-[#FFFFFF] cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Custom
              </button>
            </form>

            {miscBreakdown.warnings?.map((w) => (
              <p
                key={w}
                className="text-[11px] font-semibold text-[#BE123C] flex items-center gap-1"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {w}
              </p>
            ))}
          </div>
        </div>

        {/* Emergency Contingency Buffer */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Emergency Contingency Reserve
              </span>
              <h3 className="text-base font-extrabold text-[#142B4A] mt-1">
                Configurable Safety Buffer
              </h3>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
                  Contingency Allowance ({contingencyInfo?.pct ?? 10}%)
                </p>
                <p className="text-2xl font-extrabold text-[#B45309] mt-1 tabular-nums">
                  {formatINR(contingencyInfo?.amount ?? 0)}
                </p>
                <p className="text-[11px] text-[#78350F] mt-1">
                  {contingencyInfo?.formulaLabel}
                </p>
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs font-bold text-[#142B4A]">
                  <span>Contingency Percentage (%):</span>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="1"
                    value={contingencyPct}
                    onChange={(e) => onChangeContingencyPct(e.target.value)}
                    className="w-20 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-extrabold text-[#142B4A] tabular-nums"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {[0, 5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onChangeContingencyPct(pct)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        Number(contingencyInfo?.pct) === pct
                          ? 'bg-[#D97706] border-[#D97706] text-[#FFFFFF]'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569] hover:border-[#D97706]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {contingencyInfo?.warning && (
                <p className="text-[11px] font-semibold text-[#BE123C]">
                  {contingencyInfo.warning}
                </p>
              )}
            </div>
          </div>

          <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-[#64748B] flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Applied strictly to verified/available trip costs only — unavailable fees or uncalculated estimates are never multiplied.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
