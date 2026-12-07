/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BedDouble,
  Briefcase,
  Calculator,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Plane,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '../../../shared/utilities/formatters';
import {
  buildCategoryDistributionData,
  buildCityComparisonData,
  computeBudgetScenarios,
  evaluateUserBudgetStatus,
  generateSmartBudgetAlerts,
} from '../services/journeyDashboardService';
import {
  downloadJourneyBudgetPdf,
  openJourneyBudgetPdf,
} from '../services/journeyBudgetReportPdf';

function getBudgetStatusClasses(tier) {
  if (tier === 'OVER_BUDGET') {
    return {
      pill: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
      bar: 'bg-[#DC2626]',
    };
  }
  if (tier === 'NEAR_LIMIT') {
    return {
      pill: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      bar: 'bg-[#D97706]',
    };
  }
  if (tier === 'WITHIN_BUDGET') {
    return {
      pill: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
      bar: 'bg-[#2563EB]',
    };
  }
  if (tier === 'COMFORTABLE') {
    return {
      pill: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      bar: 'bg-[#059669]',
    };
  }
  return {
    pill: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    bar: 'bg-[#94A3B8]',
  };
}

function getCategoryIcon(key) {
  if (key === 'airfare') return Plane;
  if (key === 'accommodation') return BedDouble;
  if (key === 'food') return Utensils;
  if (key === 'tickets') return Ticket;
  if (key === 'misc') return Briefcase;
  if (key === 'contingency') return ShieldAlert;
  return Car;
}

function CustomChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0]?.payload;
  if (!entry) return null;
  return (
    <div className="rounded-xl bg-[#142B4A] text-[#FFFFFF] px-3 py-2 text-xs shadow-lg border border-[#334155]">
      <p className="font-bold">{entry.name}</p>
      <p className="text-[#93C5FD] font-extrabold tabular-nums">
        {entry.available ? formatINR(entry.value) : 'Unavailable'} ({entry.pct}%)
      </p>
    </div>
  );
}

export default function JourneyBudgetDashboardSection({
  journey,
  validationResult,
  summary,
  budgetState,
  transportState,
  budgetBreakdown,
  transportBreakdown,
  ticketBreakdown = null,
  miscBreakdown = null,
  contingencyPct = 10,
  flightPredictionState,
  cityRoutesByStopId,
  timelineDays = [],
  maxAvailableBudget,
  onChangeMaxBudget,
}) {
  const [showCityComparison, setShowCityComparison] = useState(false);
  const [showScenarioDetails, setShowScenarioDetails] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');

  const totals = budgetBreakdown?.totals || {};
  const grandTotal = totals.grandTotalEstimate ?? 0;

  const categoryData = useMemo(
    () =>
      buildCategoryDistributionData({
        budgetBreakdown,
        transportBreakdown,
        ticketBreakdown,
        miscBreakdown,
      }),
    [budgetBreakdown, transportBreakdown, ticketBreakdown, miscBreakdown]
  );

  const cityComparison = useMemo(
    () =>
      buildCityComparisonData({
        budgetBreakdown,
        transportBreakdown,
        ticketBreakdown,
      }),
    [budgetBreakdown, transportBreakdown, ticketBreakdown]
  );

  const userBudgetEval = useMemo(
    () =>
      evaluateUserBudgetStatus({
        grandTotalEstimate: grandTotal,
        maxAvailableBudget,
      }),
    [grandTotal, maxAvailableBudget]
  );

  const scenarios = useMemo(
    () =>
      computeBudgetScenarios({
        journey,
        validationResult,
        budgetState,
        transportState,
        flightPredictionState,
        cityRoutesByStopId,
        ticketBreakdown,
        miscBreakdown,
        contingencyPct,
        currentBudgetBreakdown: budgetBreakdown,
      }),
    [
      journey,
      validationResult,
      budgetState,
      transportState,
      flightPredictionState,
      cityRoutesByStopId,
      ticketBreakdown,
      miscBreakdown,
      contingencyPct,
      budgetBreakdown,
    ]
  );

  const smartAlerts = useMemo(
    () =>
      generateSmartBudgetAlerts({
        categoryData,
        cityComparison,
        userBudgetEval,
        budgetBreakdown,
        transportBreakdown,
        ticketBreakdown,
      }),
    [
      categoryData,
      cityComparison,
      userBudgetEval,
      budgetBreakdown,
      transportBreakdown,
      ticketBreakdown,
    ]
  );

  if (!summary || !budgetBreakdown) return null;

  const reportPayload = {
    summary,
    validationResult,
    budgetBreakdown,
    transportBreakdown,
    flightPredictionState,
    ticketBreakdown,
    miscBreakdown,
    categoryData,
    cityComparison,
    userBudgetEval,
    scenarios,
    timelineDays,
  };

  const handleDownloadPdf = () => {
    try {
      downloadJourneyBudgetPdf(reportPayload);
      setPdfNotice('PDF Journey Budget Report downloaded.');
    } catch (err) {
      setPdfNotice(err?.message || 'Unable to generate PDF report.');
    }
  };

  const handlePreviewPdf = () => {
    try {
      openJourneyBudgetPdf(reportPayload);
      setPdfNotice('Opened Journey Budget PDF preview.');
    } catch (err) {
      setPdfNotice(err?.message || 'Unable to open PDF preview.');
    }
  };

  const budgetStyle = getBudgetStatusClasses(userBudgetEval.tier);
  const maxCityBarSpend = Math.max(
    1,
    ...(cityComparison.cities || []).map((c) => c.cityTotalExpense || 0)
  );

  return (
    <section
      aria-label="Trip Budget Overview"
      className="space-y-6"
    >
      {/* 1. Executive Summary Hero & 8 Summary Cards */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#0F172A] via-[#142B4A] to-[#0F4C5C] text-[#FFFFFF] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E0F2FE]">
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              Complete Trip Budget
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Estimated Journey Budget Summary
            </h2>
            <p className="text-xs text-[#CBD5E1]">
              {summary.uniqueCitiesCount} Cities · {summary.journeyDurationDays} Days · {summary.travellers} Traveller{summary.travellers > 1 ? 's' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl bg-[#2563EB] border border-[#60A5FA] px-5 py-2.5 text-right shadow-md">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#DBEAFE]">
                Total Estimated Budget
              </p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tabular-nums">
                {formatINR(grandTotal)}
              </p>
              <p className="text-[11px] font-semibold text-[#E0F2FE] tabular-nums">
                {formatINR(totals.estimatedCostPerTraveller)} / traveller
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] px-3.5 py-2 text-xs font-extrabold text-[#142B4A] shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Download PDF Report
              </button>
              <button
                type="button"
                onClick={handlePreviewPdf}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 border border-[#FFFFFF]/20 px-3 py-1.5 text-[11px] font-semibold text-[#E0F2FE] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                Preview PDF
              </button>
            </div>
          </div>
        </div>

        {pdfNotice && (
          <div className="px-6 py-2 bg-[#ECFDF5] border-b border-[#A7F3D0] text-xs font-semibold text-[#047857] flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {pdfNotice}
            </span>
            <button
              type="button"
              onClick={() => setPdfNotice('')}
              className="text-[11px] font-bold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 8 Clean Cost Summary Cards */}
        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F8FAFC]">
          <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1">
              <Wallet className="w-3 h-3" aria-hidden="true" />
              Total Estimated Trip Budget
            </p>
            <p className="text-base font-extrabold text-[#1D4ED8] mt-1 tabular-nums">
              {formatINR(grandTotal)}
            </p>
            <p className="text-[10px] text-[#1E40AF] tabular-nums">
              {formatINR(totals.estimatedCostPerTraveller)} / pax
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Plane className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              Airfare
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {totals.airfareEstimate !== null
                ? formatINR(totals.airfareEstimate)
                : 'Not Calculated'}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {totals.airfareEstimatedLegsCount}/{totals.airfareTotalLegsCount} flights
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <BedDouble className="w-3 h-3 text-[#7C3AED]" aria-hidden="true" />
              Accommodation
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {formatINR(totals.accommodationEstimate)}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {budgetBreakdown.totalNights} night(s)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Utensils className="w-3 h-3 text-[#0F766E]" aria-hidden="true" />
              Food
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {formatINR(totals.foodEstimate)}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {budgetBreakdown.totalFoodDays} day(s)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Car className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
              Local Transport
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {totals.localTransportEstimate !== null
                ? formatINR(totals.localTransportEstimate)
                : 'Not Calculated'}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {transportBreakdown?.totals?.estimatedCitiesCount || 0} city route(s)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Ticket className="w-3 h-3 text-[#0284C7]" aria-hidden="true" />
              Attraction Tickets
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {totals.attractionTicketsEstimate !== null
                ? formatINR(totals.attractionTicketsEstimate)
                : 'Not Available'}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {ticketBreakdown?.totalSelectedUnique || 0} selected stop(s)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Briefcase className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
              Additional Expenses
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {formatINR(totals.miscEstimate ?? 0)}
            </p>
            <p className="text-[10px] text-[#64748B]">
              Optional trip budget
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1">
              <ShieldAlert className="w-3 h-3 text-[#DC2626]" aria-hidden="true" />
              Contingency ({totals.contingencyPct ?? 10}%)
            </p>
            <p className="text-base font-extrabold text-[#B45309] mt-1 tabular-nums">
              {formatINR(totals.contingencyEstimate ?? 0)}
            </p>
            <p className="text-[10px] text-[#92400E]">
              Safety reserve
            </p>
          </div>
        </div>
      </div>

      {/* 2. Target Budget Check */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[#142B4A] flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Budget Target Check
              </h3>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${budgetStyle.pill}`}
              >
                {userBudgetEval.label}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">{userBudgetEval.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#142B4A]">Budget Limit (₹):</span>
              <input
                type="number"
                min="0"
                step="5000"
                placeholder="e.g. 150000"
                value={maxAvailableBudget}
                onChange={(e) => onChangeMaxBudget(e.target.value)}
                className="w-36 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-extrabold text-[#142B4A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </label>
            {[75000, 150000, 300000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeMaxBudget(String(preset))}
                className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] font-bold text-[#142B4A] cursor-pointer tabular-nums"
              >
                {formatINR(preset)}
              </button>
            ))}
          </div>
        </div>

        {userBudgetEval.hasTarget && (
          <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${budgetStyle.bar}`}
              style={{ width: `${Math.min(100, userBudgetEval.utilizationPct || 0)}%` }}
            />
          </div>
        )}
      </div>

      {/* 3. Single Expense Distribution Chart + Breakdown Legend */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-2">
          <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            Expense Distribution by Category
          </h3>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                margin={{ top: 10, right: 12, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 700 }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  tickFormatter={(v) =>
                    v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                  }
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-2">
          {categoryData.map((cat) => {
            const Icon = getCategoryIcon(cat.key);
            return (
              <div
                key={cat.key}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <Icon className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                  <span className="font-bold text-[#142B4A] truncate">{cat.name}</span>
                </span>
                <span className="font-extrabold text-[#142B4A] tabular-nums shrink-0">
                  {cat.available ? `${formatINR(cat.rawAmount)} (${cat.pct}%)` : 'Not Available'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Basic Budget Alerts (when triggered) */}
      {smartAlerts.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            Budget Notices
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {smartAlerts.map((al) => (
              <div
                key={al.id}
                className={`rounded-xl border p-3 text-xs space-y-0.5 ${
                  al.severity === 'error'
                    ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
                    : al.severity === 'warning'
                      ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                }`}
              >
                <p className="font-extrabold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {al.title}
                </p>
                <p>{al.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Alternative Travel Scenarios (Compact 3-Card Comparison) */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#142B4A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              Alternative Travel Tiers
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setShowScenarioDetails((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-1.5 text-xs font-bold text-[#142B4A] cursor-pointer"
          >
            {showScenarioDetails ? 'Hide Breakdown' : 'Show Cost Breakdown'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scenarios.map((sc) => {
            const isLower = sc.differenceFromCurrent < 0;
            const isHigher = sc.differenceFromCurrent > 0;
            return (
              <div
                key={sc.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  sc.isCurrentTierMatch
                    ? 'border-[#2563EB] bg-[#EFF6FF]/50 ring-2 ring-[#BFDBFE]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4
                    className="text-sm font-extrabold"
                    style={{ color: sc.accentHex }}
                  >
                    {sc.label}
                  </h4>
                  {sc.isCurrentTierMatch && (
                    <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                      Current
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-xl font-extrabold text-[#142B4A] tabular-nums">
                    {formatINR(sc.grandTotalEstimate)}
                  </p>
                  <p className="text-xs font-semibold text-[#64748B] tabular-nums">
                    {formatINR(sc.costPerTraveller)} / traveller
                  </p>
                </div>

                {showScenarioDetails && (
                  <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] space-y-1 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Airfare:</span>
                      <span className="font-bold text-[#142B4A]">
                        {sc.airfareEstimate !== null ? formatINR(sc.airfareEstimate) : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Stay:</span>
                      <span className="font-bold text-[#142B4A]">
                        {formatINR(sc.accommodationEstimate)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Food:</span>
                      <span className="font-bold text-[#142B4A]">{formatINR(sc.foodEstimate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Transport:</span>
                      <span className="font-bold text-[#142B4A]">
                        {sc.localTransportEstimate !== null
                          ? formatINR(sc.localTransportEstimate)
                          : 'Unavailable'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-extrabold tabular-nums">
                  <span className="text-[#64748B]">Difference:</span>
                  <span
                    className={
                      isLower
                        ? 'text-[#047857]'
                        : isHigher
                          ? 'text-[#BE123C]'
                          : 'text-[#475569]'
                    }
                  >
                    {sc.differenceFromCurrent === 0
                      ? 'Same as current'
                      : `${isHigher ? '+' : '-'}${formatINR(Math.abs(sc.differenceFromCurrent))}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Collapsible City-Wise Expense Comparison */}
      {cityComparison.cities.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCityComparison((prev) => !prev)}
            className="w-full px-5 py-4 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#F1F5F9]/70 transition-colors"
          >
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#142B4A]">
                City-Wise Expense Breakdown ({cityComparison.cities.length} Destination{cityComparison.cities.length === 1 ? '' : 's'})
              </h3>
              <p className="text-xs text-[#64748B]">
                Compare local stay, food, transport, and attraction tickets per city.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-bold text-[#142B4A]">
              {showCityComparison ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Hide Cities
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  View City Comparison
                </>
              )}
            </span>
          </button>

          {showCityComparison && (
            <div className="p-5 border-t border-[#E2E8F0] space-y-3">
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                {cityComparison.highestCostCity && cityComparison.highestCostCity.cityTotalExpense > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-1 text-[#BE123C]">
                    <TrendingUp className="w-3 h-3" aria-hidden="true" />
                    Highest: {cityComparison.highestCostCity.cityName} ({formatINR(cityComparison.highestCostCity.cityTotalExpense)})
                  </span>
                )}
                {cityComparison.lowestCostCity &&
                  cityComparison.highestCostCity &&
                  cityComparison.lowestCostCity.stopId !== cityComparison.highestCostCity.stopId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1 text-[#047857]">
                      <TrendingDown className="w-3 h-3" aria-hidden="true" />
                      Lowest: {cityComparison.lowestCostCity.cityName} ({formatINR(cityComparison.lowestCostCity.cityTotalExpense)})
                    </span>
                  )}
              </div>

              {cityComparison.cities.map((c) => {
                const totalBarPct =
                  c.cityTotalExpense > 0
                    ? Math.max(4, Math.round((c.cityTotalExpense / maxCityBarSpend) * 100))
                    : 0;
                const accWidth =
                  c.cityTotalExpense > 0
                    ? Math.round((c.accommodationCost / c.cityTotalExpense) * totalBarPct)
                    : 0;
                const foodWidth =
                  c.cityTotalExpense > 0
                    ? Math.round((c.foodCost / c.cityTotalExpense) * totalBarPct)
                    : 0;
                const transWidth =
                  c.cityTotalExpense > 0
                    ? Math.round((c.transportCost / c.cityTotalExpense) * totalBarPct)
                    : 0;
                const ticketsWidth = Math.max(0, totalBarPct - accWidth - foodWidth - transWidth);

                return (
                  <div
                    key={c.stopId}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#142B4A]">
                        #{c.sequenceIndex} {c.cityName} ({c.cityCode})
                      </span>
                      <span className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                        {formatINR(c.cityTotalExpense)}
                      </span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden flex">
                      {accWidth > 0 && (
                        <div className="h-full bg-[#7C3AED]" style={{ width: `${accWidth}%` }} />
                      )}
                      {foodWidth > 0 && (
                        <div className="h-full bg-[#0F766E]" style={{ width: `${foodWidth}%` }} />
                      )}
                      {transWidth > 0 && (
                        <div className="h-full bg-[#D97706]" style={{ width: `${transWidth}%` }} />
                      )}
                      {ticketsWidth > 0 && (
                        <div className="h-full bg-[#0284C7]" style={{ width: `${ticketsWidth}%` }} />
                      )}
                    </div>

                    <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-[#475569] tabular-nums">
                      <span>Stay: {formatINR(c.accommodationCost)}</span>
                      <span>Food: {formatINR(c.foodCost)}</span>
                      <span>
                        Transport: {c.transportAvailable ? formatINR(c.transportCost) : 'Not Calculated'}
                      </span>
                      <span>
                        Tickets: {c.ticketsAvailable ? formatINR(c.ticketsCost) : 'Not Available'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
