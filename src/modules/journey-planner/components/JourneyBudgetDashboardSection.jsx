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
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  ExternalLink,
  Info,
  Lightbulb,
  PieChart as PieChartIcon,
  Plane,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate, formatINR } from '../../../shared/utilities/formatters';
import {
  buildCategoryDistributionData,
  buildCityComparisonData,
  computeBudgetScenarios,
  evaluateUserBudgetStatus,
  generateOptimizationInsights,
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
  const [expandedCityIds, setExpandedCityIds] = useState(() => new Set());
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

  const nonZeroPieData = useMemo(
    () => categoryData.filter((c) => c.value > 0),
    [categoryData]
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

  const insights = useMemo(
    () =>
      generateOptimizationInsights({
        budgetBreakdown,
        transportBreakdown,
        cityComparison,
        scenarios,
      }),
    [budgetBreakdown, transportBreakdown, cityComparison, scenarios]
  );

  if (!summary || !budgetBreakdown) return null;

  const toggleCityExpand = (stopId) => {
    setExpandedCityIds((prev) => {
      const next = new Set(prev);
      if (next.has(stopId)) next.delete(stopId);
      else next.add(stopId);
      return next;
    });
  };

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
      aria-label="Smart Complete Journey Financial Dashboard"
      className="space-y-6"
    >
      {/* 1. Executive Financial Hero Card & Summary KPIs */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-[#0F172A] via-[#142B4A] to-[#0F4C5C] text-[#FFFFFF] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E0F2FE]">
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                Smart Complete Journey Financial Dashboard
              </span>
              <span className="rounded-full bg-[#F59E0B]/20 border border-[#FBBF24]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#FEF3C7]">
                Planning Estimates Only · Not Live Quotations
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Complete Multi-City Journey Budget &amp; Financial Insights
            </h2>
            <p className="text-xs text-[#CBD5E1] max-w-3xl">
              Consolidates live CatBoost airfare predictions, city-wise hotel planning assumptions, dining totals, and Phase 4 ground transport into one decision-ready view.
            </p>
          </div>

          {/* Primary KPI Callouts + Report Export Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="rounded-xl bg-[#FFFFFF]/10 border border-[#FFFFFF]/20 px-4 py-2.5 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#CBD5E1]">
                Est. Cost / Traveller
              </p>
              <p className="text-lg sm:text-xl font-extrabold text-[#FFFFFF] tabular-nums">
                {formatINR(totals.estimatedCostPerTraveller)}
              </p>
            </div>

            <div className="rounded-xl bg-[#2563EB] border border-[#60A5FA] px-5 py-2.5 text-right shadow-md">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#DBEAFE]">
                Overall Estimated Total
              </p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tabular-nums">
                {formatINR(grandTotal)}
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

        {/* Executive Overview KPI Cards */}
        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 bg-[#F8FAFC]">
          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Plane className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              Airfare
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {totals.airfareEstimate !== null
                ? formatINR(totals.airfareEstimate)
                : 'Unavailable'}
            </p>
            <p className="text-[10px] text-[#64748B]">
              {totals.airfareEstimatedLegsCount}/{totals.airfareTotalLegsCount} CatBoost legs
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
              Food &amp; Dining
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
                : 'Unavailable'}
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
              Miscellaneous
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {formatINR(totals.miscEstimate ?? 0)}
            </p>
            <p className="text-[10px] text-[#64748B]">
              Shopping, snacks &amp; extras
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
              Reserve on available base
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Compass className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              Cities &amp; Pax
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {summary.uniqueCitiesCount} Cities · {summary.travellers} Pax
            </p>
            <p className="text-[10px] text-[#64748B]">
              {budgetBreakdown.recommendedRooms} base room(s)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#0F766E]" aria-hidden="true" />
              Journey Span
            </p>
            <p className="text-base font-extrabold text-[#142B4A] mt-1 tabular-nums">
              {summary.journeyDurationDays} Days
            </p>
            <p className="text-[10px] text-[#64748B] truncate">
              {summary.startDate ? formatDate(summary.startDate) : 'TBD'}
            </p>
          </div>

          <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1">
              <Users className="w-3 h-3" aria-hidden="true" />
              Grand Total / Pax
            </p>
            <p className="text-base font-extrabold text-[#1D4ED8] mt-1 tabular-nums">
              {formatINR(grandTotal)}
            </p>
            <p className="text-[10px] font-bold text-[#1E40AF] tabular-nums">
              {formatINR(totals.estimatedCostPerTraveller)} / traveller
            </p>
          </div>
        </div>
      </div>

      {/* 2. User-Defined Budget Cap Monitor */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[#142B4A] flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Personal / Family Budget Fit Check
              </h3>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${budgetStyle.pill}`}
              >
                {userBudgetEval.label}
              </span>
            </div>
            <p className="text-xs text-[#64748B]">{userBudgetEval.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#142B4A]">Max Budget (₹):</span>
              <input
                type="number"
                min="0"
                step="5000"
                placeholder="e.g. 150000"
                value={maxAvailableBudget}
                onChange={(e) => onChangeMaxBudget(e.target.value)}
                className="w-36 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-extrabold text-[#142B4A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
            {maxAvailableBudget !== '' && (
              <button
                type="button"
                onClick={() => onChangeMaxBudget('')}
                className="text-[11px] font-bold text-[#64748B] hover:text-[#BE123C] px-2 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {userBudgetEval.isConfigured && (
          <div className="space-y-2 pt-1">
            <div className="w-full h-3 rounded-full bg-[#F1F5F9] overflow-hidden border border-[#E2E8F0]">
              <div
                className={`h-full transition-all duration-300 ${budgetStyle.bar}`}
                style={{ width: `${Math.min(100, userBudgetEval.utilizationPct)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tabular-nums">
              <span className="text-[#475569]">
                Utilization: <strong className="text-[#142B4A]">{userBudgetEval.utilizationPct}%</strong> of {formatINR(userBudgetEval.maxBudget)}
              </span>
              <span
                className={
                  userBudgetEval.remainingBudget < 0 ? 'font-extrabold text-[#BE123C]' : 'font-extrabold text-[#047857]'
                }
              >
                {userBudgetEval.remainingBudget < 0
                  ? `Over Budget by ${formatINR(Math.abs(userBudgetEval.remainingBudget))}`
                  : `Remaining Buffer: ${formatINR(userBudgetEval.remainingBudget)}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Category-Wise Visualizations (Recharts Donut + Bar Charts + Table) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Donut Chart */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              Expense Distribution by Category
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Percentage share of your currently estimated journey cost.
            </p>
          </div>

          {nonZeroPieData.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-xs text-[#64748B]">
              No non-zero estimated expenses calculated yet.
            </div>
          ) : (
            <div className="h-[220px] w-full my-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {nonZeroPieData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Category Share Legend List */}
          <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
            {categoryData.map((cat) => {
              const Icon = getCategoryIcon(cat.key);
              return (
                <div
                  key={cat.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <Icon className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                    <span className="font-bold text-[#142B4A] truncate">{cat.name}</span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    {cat.available ? (
                      <span className="font-extrabold text-[#142B4A]">
                        {formatINR(cat.rawAmount)}{' '}
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          ({cat.pct}%)
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-[#B45309]">
                        Unavailable
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bar Chart Comparing Expense Categories */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
              Category Cost Comparison (INR)
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Side-by-side comparison across airfare, lodging, dining, and ground transit.
            </p>
          </div>

          <div className="h-[260px] w-full my-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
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
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-2 border-t border-[#E2E8F0]">
            <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
            Categories showing &ldquo;Unavailable&rdquo; are not charged as ₹0 guarantees — calculate fares or local routes above to include them.
          </p>
        </div>
      </div>

      {/* 4. City-Wise Expense Comparison Dashboard */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#142B4A]">
              City-Wise Non-Airfare Expense Comparison ({cityComparison.cities.length} Destination{cityComparison.cities.length === 1 ? '' : 's'})
            </h3>
            <p className="text-xs text-[#64748B]">
              Compares Accommodation + Food + Local Transport across only your selected journey cities.
            </p>
          </div>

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
        </div>

        <div className="space-y-3">
          {cityComparison.cities.map((c) => {
            const expanded = expandedCityIds.has(c.stopId);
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
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#142B4A]">
                      #{c.sequenceIndex} {c.cityName} ({c.cityCode})
                    </span>
                    <span className="rounded-full bg-[#FFFFFF] border border-[#CBD5E1] px-2 py-0.5 text-[10px] font-bold text-[#475569] tabular-nums">
                      {c.pctOfNonAirfare}% of city spend
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                      {formatINR(c.cityTotalExpense)}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCityExpand(c.stopId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      <span>{expanded ? 'Hide Details' : 'Details'}</span>
                      {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Stacked Horizontal Comparison Bar */}
                <div className="w-full h-3 rounded-full bg-[#E2E8F0] overflow-hidden flex">
                  {accWidth > 0 && (
                    <div
                      className="h-full bg-[#7C3AED]"
                      style={{ width: `${accWidth}%` }}
                      title={`Accommodation: ${formatINR(c.accommodationCost)}`}
                    />
                  )}
                  {foodWidth > 0 && (
                    <div
                      className="h-full bg-[#0F766E]"
                      style={{ width: `${foodWidth}%` }}
                      title={`Food: ${formatINR(c.foodCost)}`}
                    />
                  )}
                  {transWidth > 0 && (
                    <div
                      className="h-full bg-[#D97706]"
                      style={{ width: `${transWidth}%` }}
                      title={`Local Transport: ${formatINR(c.transportCost)}`}
                    />
                  )}
                  {ticketsWidth > 0 && (
                    <div
                      className="h-full bg-[#0284C7]"
                      style={{ width: `${ticketsWidth}%` }}
                      title={`Attraction Tickets: ${formatINR(c.ticketsCost)}`}
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-[#475569] tabular-nums">
                  <span>
                    <strong className="text-[#7C3AED]">Lodging:</strong> {formatINR(c.accommodationCost)}
                  </span>
                  <span>
                    <strong className="text-[#0F766E]">Food:</strong> {formatINR(c.foodCost)}
                  </span>
                  <span>
                    <strong className="text-[#D97706]">Local Transport:</strong>{' '}
                    {c.transportAvailable ? formatINR(c.transportCost) : 'Unavailable'}
                  </span>
                  <span>
                    <strong className="text-[#0284C7]">Tickets:</strong>{' '}
                    {c.ticketsAvailable ? formatINR(c.ticketsCost) : 'Not Avail / ₹0'}
                  </span>
                </div>

                {expanded && (
                  <div className="pt-2.5 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px] text-[#475569]">
                    <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5">
                      <p className="font-bold text-[#7C3AED]">Accommodation Details</p>
                      <p>
                        {c.nights} night(s) &times; {c.rooms} room(s) &times; {formatINR(c.roomRate)}/night
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        {c.accommodationDetails?.nightsBasisLabel}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5">
                      <p className="font-bold text-[#0F766E]">Dining Details</p>
                      <p>
                        {c.foodDays} day(s) &times; {summary.travellers} pax &times; {formatINR(c.foodRate)}/day
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        {c.foodDetails?.formulaExplanation}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5">
                      <p className="font-bold text-[#D97706]">Ground Transport Details</p>
                      <p>
                        Mode: {c.transportMode} · {c.roadKm > 0 ? `${c.roadKm.toFixed(1)} km road` : 'No road route'}
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        {c.transportAvailable ? c.transportDetails?.assumptionNote : 'Route unoptimized or distance unavailable'}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] p-2.5">
                      <p className="font-bold text-[#0284C7]">Attraction Tickets</p>
                      <p>
                        {c.ticketItems?.length || 0} selected ·{' '}
                        {c.ticketsAvailable ? formatINR(c.ticketsCost) : 'Not Available'}
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        {c.ticketsUnavailableCount > 0
                          ? `${c.ticketsUnavailableCount} attraction fee(s) Not Available`
                          : 'Verified/manual fees summed cleanly'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Smart Budget Alerts & Cost Optimization Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Alerts */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            Smart Budget Alerts
          </h3>
          {smartAlerts.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              No budget threshold warnings triggered for your current journey configuration.
            </p>
          ) : (
            <div className="space-y-2.5">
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
          )}
        </div>

        {/* Optimization Insights */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Cost Optimization Insights (Non-Binding)
          </h3>
          {insights.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Select destinations and calculate routes to view alternative budget comparison insights.
            </p>
          ) : (
            <div className="space-y-2.5">
              {insights.map((ins) => (
                <div
                  key={ins.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold text-[#142B4A]">{ins.title}</p>
                    <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold text-[#047857] tabular-nums">
                      {ins.metricBadge}
                    </span>
                  </div>
                  <p className="text-[#475569] leading-relaxed">{ins.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. Interactive Travel Budget Scenarios Comparison (Budget vs Standard vs Premium) */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#142B4A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              Compare Alternative Travel Scenarios (Preserves Current Selections)
            </h3>
            <p className="text-xs text-[#64748B]">
              Models Budget, Standard, and Premium hospitality + local transport tiers using existing CatBoost airfare and Phase 4 road routes without extra API calls.
            </p>
          </div>
          <span className="text-xs font-bold text-[#142B4A] tabular-nums">
            Current Total: {formatINR(grandTotal)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scenarios.map((sc) => {
            const isLower = sc.differenceFromCurrent < 0;
            const isHigher = sc.differenceFromCurrent > 0;
            return (
              <div
                key={sc.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  sc.isCurrentTierMatch
                    ? 'border-[#2563EB] bg-[#EFF6FF]/50 ring-2 ring-[#BFDBFE]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4
                      className="text-sm font-extrabold"
                      style={{ color: sc.accentHex }}
                    >
                      {sc.label}
                    </h4>
                    <p className="text-[11px] text-[#64748B]">{sc.tagline}</p>
                  </div>
                  {sc.isCurrentTierMatch && (
                    <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF]">
                      Matches Current
                    </span>
                  )}
                </div>

                <div className="pt-1">
                  <p className="text-xl font-extrabold text-[#142B4A] tabular-nums">
                    {formatINR(sc.grandTotalEstimate)}
                  </p>
                  <p className="text-xs font-semibold text-[#475569] tabular-nums">
                    {formatINR(sc.costPerTraveller)} / traveller
                  </p>
                </div>

                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">CatBoost Airfare (reused):</span>
                    <span className="font-bold text-[#142B4A]">
                      {sc.airfareEstimate !== null ? formatINR(sc.airfareEstimate) : 'Unavailable'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Accommodation:</span>
                    <span className="font-bold text-[#142B4A]">
                      {formatINR(sc.accommodationEstimate)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Food &amp; Dining:</span>
                    <span className="font-bold text-[#142B4A]">{formatINR(sc.foodEstimate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Local Transport:</span>
                    <span className="font-bold text-[#142B4A]">
                      {sc.localTransportEstimate !== null
                        ? formatINR(sc.localTransportEstimate)
                        : 'Unavailable'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Tickets &amp; Misc:</span>
                    <span className="font-bold text-[#142B4A]">
                      {formatINR((sc.attractionTicketsEstimate ?? 0) + (sc.miscEstimate ?? 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Contingency ({budgetBreakdown.totals.contingencyPct ?? 10}%):</span>
                    <span className="font-bold text-[#B45309]">
                      {formatINR(sc.contingencyEstimate ?? 0)}
                    </span>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between text-xs font-extrabold tabular-nums">
                  <span className="text-[#64748B]">vs Current Estimate:</span>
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
                      ? '₹0 (Same)'
                      : `${isHigher ? '+' : '-'}${formatINR(Math.abs(sc.differenceFromCurrent))} (${isHigher ? '+' : '-'}${formatINR(Math.abs(sc.differencePerTraveller))}/px)`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Explicit Estimation Disclaimer */}
      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Estimation Disclosure:</strong> Airfare values come from SKYBUDGET&apos;s CatBoost Regressor prediction API; accommodation, food, and ground transport costs reflect indicative planning assumptions rather than live airline, hotel, dining, or cab quotations.
        </p>
      </div>
    </section>
  );
}
