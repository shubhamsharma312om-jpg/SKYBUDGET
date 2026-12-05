/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  calculateBudgetMetrics,
  formatBudgetCode,
  formatINRCurrency,
} from '../budget-management/budgetUtils';
import {
  formatExpenseCode,
  getCategoryMeta,
  getLocalTodayIso,
} from '../expenditure-analysis/expenseUtils';

export { formatINRCurrency };

export const MONTH_OPTIONS = [
  { value: '', label: 'All Months' },
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export const BUDGET_TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All Budget Types' },
  { value: 'EVENT', label: 'Event Budgets' },
  { value: 'INDIVIDUAL', label: 'Individual Budgets' },
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

export function extractAvailableYears(budgets = [], expenses = [], events = []) {
  const years = new Set();
  const addFromIso = (val) => {
    const s = String(val || '').slice(0, 4);
    if (/^\d{4}$/.test(s)) years.add(s);
  };
  budgets.forEach((b) => addFromIso(b.created_at));
  expenses.forEach((e) => addFromIso(e.expense_date));
  events.forEach((ev) => addFromIso(ev.departure_date));
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

export function hasTimePeriodFilter(filters) {
  return Boolean(filters?.dateFrom || filters?.dateTo || filters?.month || filters?.year);
}

export function describeActiveFilters(filters = {}, { events = [], passengers = [] } = {}) {
  const parts = [];
  if (filters.dateFrom || filters.dateTo) {
    parts.push(`Range: ${filters.dateFrom || 'Start'} to ${filters.dateTo || 'Latest'}`);
  }
  if (filters.year) parts.push(`Year: ${filters.year}`);
  if (filters.month) {
    const found = MONTH_OPTIONS.find((m) => m.value === filters.month);
    parts.push(`Month: ${found ? found.label : filters.month}`);
  }
  if (filters.budgetType) {
    parts.push(`Budget Type: ${filters.budgetType === 'EVENT' ? 'Event' : 'Individual'}`);
  }
  if (filters.eventId) {
    const evt = events.find((e) => Number(e.id) === Number(filters.eventId));
    parts.push(`Event: ${evt ? `${evt.event_code} - ${evt.event_name}` : `#${filters.eventId}`}`);
  }
  if (filters.passengerId) {
    const pax = passengers.find((p) => Number(p.id) === Number(filters.passengerId));
    parts.push(`Passenger: ${pax ? `${pax.passenger_code} - ${pax.full_name}` : `#${filters.passengerId}`}`);
  }
  return parts.length > 0 ? parts.join(' | ') : 'All Recorded Data (No Active Filters)';
}

function matchesDateFilters(isoDateRaw, filters) {
  const iso = String(isoDateRaw || '').slice(0, 10);
  if (!iso) return !hasTimePeriodFilter(filters);
  if (filters.dateFrom && iso < filters.dateFrom) return false;
  if (filters.dateTo && iso > filters.dateTo) return false;
  if (filters.year && iso.slice(0, 4) !== String(filters.year)) return false;
  if (filters.month && iso.slice(5, 7) !== String(filters.month)) return false;
  return true;
}

/**
 * Core Financial Analytics computation engine.
 * - Strictly separates lifetime/scoped budget allocations from time-period filtered expenses.
 * - Prevents double-counting across events, passengers, and budgets.
 * - Guards against division-by-zero and negative remaining balances.
 */
export function computeFinancialAnalyticsSnapshot(
  { budgets = [], expenses = [], events = [], passengers = [] },
  filters = {}
) {
  const budgetById = new Map();
  budgets.forEach((b) => budgetById.set(Number(b.id), b));

  const timeFilterActive = hasTimePeriodFilter(filters);

  // 1. Structural filtering of Budgets (Event, Passenger, Budget Type)
  // Note: Time-period filters never erase lifetime budgets; we distinguish period expenses from active budgets.
  const scopedBudgets = budgets.filter((b) => {
    if (filters.budgetType && b.budget_type !== filters.budgetType) return false;
    if (filters.eventId && Number(b.event_id) !== Number(filters.eventId)) return false;
    if (filters.passengerId) {
      if (b.budget_type !== 'INDIVIDUAL' || Number(b.passenger_id) !== Number(filters.passengerId)) {
        return false;
      }
    }
    return true;
  });

  // 2. Structural + Time-Period filtering of Expenses (zero duplicate counting)
  const scopedStructuralExpenses = expenses.filter((exp) => {
    const linkedBudget = exp.budget_id ? budgetById.get(Number(exp.budget_id)) : null;

    if (filters.budgetType) {
      if (!linkedBudget || linkedBudget.budget_type !== filters.budgetType) return false;
    }
    if (filters.eventId) {
      const targetEventId = Number(filters.eventId);
      const directEventMatch = Number(exp.event_id) === targetEventId;
      const budgetEventMatch = linkedBudget && Number(linkedBudget.event_id) === targetEventId;
      if (!directEventMatch && !budgetEventMatch) return false;
    }
    if (filters.passengerId) {
      const targetPaxId = Number(filters.passengerId);
      const directPaxMatch = Number(exp.passenger_id) === targetPaxId;
      const indivBudgetMatch =
        linkedBudget &&
        linkedBudget.budget_type === 'INDIVIDUAL' &&
        Number(linkedBudget.passenger_id) === targetPaxId;
      if (!directPaxMatch && !indivBudgetMatch) return false;
    }
    return true;
  });

  const periodExpenses = scopedStructuralExpenses.filter((exp) =>
    matchesDateFilters(exp.expense_date, filters)
  );

  // 3. Overview KPIs
  const totalAllocatedBudget = round2(
    scopedBudgets.reduce((sum, b) => sum + (Number(b.allocated_amount) || 0), 0)
  );
  const totalActualExpenses = round2(
    periodExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
  const lifetimeExpensesForScope = round2(
    scopedStructuralExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  );
  const totalRemainingBudget = round2(totalAllocatedBudget - totalActualExpenses);
  const lifetimeRemainingBudget = round2(totalAllocatedBudget - lifetimeExpensesForScope);

  let overallUtilizationPct = 0;
  if (totalAllocatedBudget > 0) {
    overallUtilizationPct = round1((totalActualExpenses / totalAllocatedBudget) * 100);
  } else if (totalActualExpenses > 0) {
    overallUtilizationPct = null;
  }

  const overview = {
    totalAllocatedBudget,
    totalActualExpenses,
    totalRemainingBudget,
    lifetimeExpensesForScope,
    lifetimeRemainingBudget,
    overallUtilizationPct,
    totalBudgetsCount: scopedBudgets.length,
    totalExpenseRecordsCount: periodExpenses.length,
    timeFilterActive,
  };

  // 4. Budget-level rows using filtered period expenses (reusing calculateBudgetMetrics)
  const periodExpensesByBudget = new Map();
  periodExpenses.forEach((exp) => {
    if (!exp.budget_id) return;
    const bid = Number(exp.budget_id);
    if (!periodExpensesByBudget.has(bid)) periodExpensesByBudget.set(bid, []);
    periodExpensesByBudget.get(bid).push(exp);
  });

  const budgetComparisons = scopedBudgets.map((b) => {
    const linkedPeriodExps = periodExpensesByBudget.get(Number(b.id)) || [];
    const periodMetrics = calculateBudgetMetrics(b, linkedPeriodExps);
    const lifetimeMetrics = calculateBudgetMetrics(b);
    return {
      ...b,
      budget_code: b.budget_code || formatBudgetCode(b.id),
      shortName: b.budget_name.length > 18 ? `${b.budget_name.slice(0, 16)}…` : b.budget_name,
      allocated: periodMetrics.allocated,
      actual: periodMetrics.actualExpenses,
      remaining: periodMetrics.remainingBalance,
      utilizationPct: periodMetrics.utilizationPct,
      isOverspent: periodMetrics.isOverspent,
      alertLevel: periodMetrics.alertLevel,
      status: periodMetrics.status,
      lifetimeMetrics,
    };
  });

  // 5. Event Financial Performance (without double-counting)
  const filteredEventsList = events.filter((evt) => {
    if (filters.eventId && Number(evt.id) !== Number(filters.eventId)) return false;
    return true;
  });

  const eventPerformance = filteredEventsList
    .map((evt) => {
      const evtId = Number(evt.id);
      const evtBudgets = scopedBudgets.filter((b) => Number(b.event_id) === evtId);
      const allocatedBudget = round2(
        evtBudgets.reduce((sum, b) => sum + (Number(b.allocated_amount) || 0), 0)
      );
      const evtBudgetIds = new Set(evtBudgets.map((b) => Number(b.id)));

      // Single-pass attribution per expense row -> zero double counting
      const evtExpenses = periodExpenses.filter(
        (exp) =>
          Number(exp.event_id) === evtId ||
          (exp.budget_id && evtBudgetIds.has(Number(exp.budget_id)))
      );
      const actualExpenses = round2(
        evtExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
      );
      const remainingBalance = round2(allocatedBudget - actualExpenses);
      const utilizationPct =
        allocatedBudget > 0
          ? round1((actualExpenses / allocatedBudget) * 100)
          : actualExpenses > 0
          ? null
          : 0;
      const isOverspent = actualExpenses > allocatedBudget;
      const passengerCount =
        Number(evt.assigned_passengers_count) > 0
          ? Number(evt.assigned_passengers_count)
          : Number(evt.passenger_count || 0);

      let status = 'On Track';
      if (isOverspent) status = 'Overspent';
      else if (utilizationPct !== null && utilizationPct >= 90) status = 'Critical (90%+)';
      else if (utilizationPct !== null && utilizationPct >= 75) status = 'Warning (75%+)';
      else if (allocatedBudget === 0 && actualExpenses === 0) status = 'No Activity';

      return {
        event: evt,
        id: evtId,
        eventCode: evt.event_code,
        eventName: evt.event_name,
        shortName: evt.event_name.length > 18 ? `${evt.event_name.slice(0, 16)}…` : evt.event_name,
        travelType: evt.travel_type,
        departureDate: evt.departure_date,
        allocatedBudget,
        actualExpenses,
        remainingBalance,
        utilizationPct,
        isOverspent,
        passengerCount,
        expensesCount: evtExpenses.length,
        budgetsCount: evtBudgets.length,
        status,
      };
    })
    .filter((row) => {
      // When passenger filter or budgetType=INDIVIDUAL is active, only retain events with matching scoped activity unless eventId explicitly chosen
      if (filters.eventId) return true;
      if (filters.budgetType === 'INDIVIDUAL' || filters.passengerId) {
        return row.allocatedBudget > 0 || row.actualExpenses > 0;
      }
      return true;
    });

  // 6. Passenger Financial Performance (strictly individual budgets & passenger-attributed expenses)
  const filteredPassengersList = passengers.filter((p) => {
    if (filters.passengerId && Number(p.id) !== Number(filters.passengerId)) return false;
    return true;
  });

  const passengerPerformance = filteredPassengersList
    .map((pax) => {
      const paxId = Number(pax.id);
      const indivBudgets = scopedBudgets.filter(
        (b) => b.budget_type === 'INDIVIDUAL' && Number(b.passenger_id) === paxId
      );
      const individualBudget = round2(
        indivBudgets.reduce((sum, b) => sum + (Number(b.allocated_amount) || 0), 0)
      );
      const indivBudgetIds = new Set(indivBudgets.map((b) => Number(b.id)));

      // Only expenses directly attributed to this passenger or linked to their INDIVIDUAL budget
      const paxExpenses = periodExpenses.filter(
        (exp) =>
          Number(exp.passenger_id) === paxId ||
          (exp.budget_id && indivBudgetIds.has(Number(exp.budget_id)))
      );
      const actualExpenses = round2(
        paxExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
      );
      const remainingBalance = round2(individualBudget - actualExpenses);
      const utilizationPct =
        individualBudget > 0
          ? round1((actualExpenses / individualBudget) * 100)
          : actualExpenses > 0
          ? null
          : 0;
      const isOverspent =
        individualBudget > 0 ? actualExpenses > individualBudget : actualExpenses > 0;

      return {
        id: paxId,
        passengerCode: pax.passenger_code,
        passengerName: pax.full_name,
        shortName: pax.full_name.length > 18 ? `${pax.full_name.slice(0, 16)}…` : pax.full_name,
        email: pax.email || null,
        individualBudget,
        actualExpenses,
        remainingBalance,
        utilizationPct,
        isOverspent,
        associatedEventsCount: Number(pax.assigned_events_count || 0),
        expensesCount: paxExpenses.length,
        indivBudgetsCount: indivBudgets.length,
      };
    })
    .filter((row) => {
      if (filters.passengerId) return true;
      if (filters.budgetType === 'EVENT' || filters.eventId) {
        return row.individualBudget > 0 || row.actualExpenses > 0;
      }
      return true;
    });

  // 7. Expense Deep-Dive Aggregations (Category, Monthly, Event, Passenger, Budget)
  const categoryMap = new Map();
  periodExpenses.forEach((exp) => {
    const cat = String(exp.category || 'Other');
    const prev = categoryMap.get(cat) || { category: cat, total: 0, count: 0 };
    prev.total += Number(exp.amount) || 0;
    prev.count += 1;
    categoryMap.set(cat, prev);
  });

  const byCategory = Array.from(categoryMap.values())
    .map((item) => {
      const total = round2(item.total);
      const sharePct =
        totalActualExpenses > 0 ? round1((total / totalActualExpenses) * 100) : 0;
      return {
        ...item,
        total,
        sharePct,
        color: getCategoryMeta(item.category).color,
      };
    })
    .sort((a, b) => b.total - a.total);

  // 8. Monthly Financial Trends (distinguishing expenses vs new budget allocations)
  const monthlyExpenseMap = new Map();
  periodExpenses.forEach((exp) => {
    const monthKey = String(exp.expense_date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    const prev = monthlyExpenseMap.get(monthKey) || { total: 0, count: 0 };
    prev.total += Number(exp.amount) || 0;
    prev.count += 1;
    monthlyExpenseMap.set(monthKey, prev);
  });

  const monthlyAllocationMap = new Map();
  scopedBudgets.forEach((b) => {
    const monthKey = String(b.created_at || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
    // Respect year/month/date filters if user wants a matching window on creation month
    if (filters.year && monthKey.slice(0, 4) !== String(filters.year)) return;
    if (filters.month && monthKey.slice(5, 7) !== String(filters.month)) return;
    monthlyAllocationMap.set(
      monthKey,
      (monthlyAllocationMap.get(monthKey) || 0) + (Number(b.allocated_amount) || 0)
    );
  });

  const allMonths = Array.from(
    new Set([...monthlyExpenseMap.keys(), ...monthlyAllocationMap.keys()])
  ).sort((a, b) => a.localeCompare(b));

  let cumulativeAllocated = 0;
  let cumulativeExpenses = 0;
  let prevSpendingMonthTotal = null;

  const monthlyTrends = allMonths.map((monthKey) => {
    const [y, m] = monthKey.split('-').map(Number);
    const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const expEntry = monthlyExpenseMap.get(monthKey) || { total: 0, count: 0 };
    const monthlyExpenses = round2(expEntry.total);
    const monthlyAllocations = round2(monthlyAllocationMap.get(monthKey) || 0);

    cumulativeAllocated = round2(cumulativeAllocated + monthlyAllocations);
    cumulativeExpenses = round2(cumulativeExpenses + monthlyExpenses);

    // Meaningful cumulative remaining balance only when cumulative allocations > 0
    const cumulativeRemaining =
      cumulativeAllocated > 0 ? round2(cumulativeAllocated - cumulativeExpenses) : null;

    let momChangeAmt = null;
    let momChangePct = null;
    if (prevSpendingMonthTotal !== null && prevSpendingMonthTotal > 0 && monthlyExpenses > 0) {
      momChangeAmt = round2(monthlyExpenses - prevSpendingMonthTotal);
      momChangePct = round1((momChangeAmt / prevSpendingMonthTotal) * 100);
    }
    if (monthlyExpenses > 0) {
      prevSpendingMonthTotal = monthlyExpenses;
    }

    return {
      month: monthKey,
      label,
      monthlyExpenses,
      expensesCount: expEntry.count,
      monthlyAllocations,
      cumulativeAllocated,
      cumulativeExpenses,
      cumulativeRemaining,
      momChangeAmt,
      momChangePct,
    };
  });

  const eventExpenseBars = eventPerformance
    .filter((e) => e.actualExpenses > 0 || e.allocatedBudget > 0)
    .sort((a, b) => b.actualExpenses - a.actualExpenses)
    .slice(0, 8);

  const passengerExpenseBars = passengerPerformance
    .filter((p) => p.actualExpenses > 0 || p.individualBudget > 0)
    .sort((a, b) => b.actualExpenses - a.actualExpenses)
    .slice(0, 8);

  const budgetComparisonBars = [...budgetComparisons]
    .sort((a, b) => b.allocated - a.allocated)
    .slice(0, 8);

  // 9. Overall Budget vs Actual summary series
  const overallComparisonData =
    totalAllocatedBudget > 0 || totalActualExpenses > 0
      ? [
          { name: 'Allocated Budget', amount: totalAllocatedBudget, fill: '#142B4A' },
          { name: 'Actual Expenses', amount: totalActualExpenses, fill: '#2563EB' },
          {
            name: totalRemainingBudget >= 0 ? 'Remaining Budget' : 'Overspend Deficit',
            amount: Math.abs(totalRemainingBudget),
            fill: totalRemainingBudget >= 0 ? '#16A34A' : '#DC2626',
          },
        ]
      : [];

  // 10. Rule-Based Genuine Financial Insights (never invented when data is absent)
  const insights = buildRuleBasedInsights({
    byCategory,
    monthlyTrends,
    eventPerformance,
    budgetComparisons,
    passengerPerformance,
  });

  return {
    overview,
    scopedBudgets,
    periodExpenses,
    budgetComparisons,
    overallComparisonData,
    monthlyTrends,
    byCategory,
    eventPerformance,
    passengerPerformance,
    eventExpenseBars,
    passengerExpenseBars,
    budgetComparisonBars,
    insights,
  };
}

function buildRuleBasedInsights({
  byCategory,
  monthlyTrends,
  eventPerformance,
  budgetComparisons,
  passengerPerformance,
}) {
  const insights = [];

  if (byCategory.length > 0) {
    const topCat = byCategory[0];
    insights.push({
      id: 'highest-category',
      variant: 'info',
      title: `Highest Expense Category: ${topCat.category}`,
      detail: `${formatINRCurrency(topCat.total)} recorded across ${topCat.count} transaction${
        topCat.count === 1 ? '' : 's'
      } (${topCat.sharePct}% of filtered spend).`,
    });
  }

  const spendingMonths = monthlyTrends.filter((m) => m.monthlyExpenses > 0);
  if (spendingMonths.length > 0) {
    const peakMonth = [...spendingMonths].sort((a, b) => b.monthlyExpenses - a.monthlyExpenses)[0];
    insights.push({
      id: 'highest-month',
      variant: 'info',
      title: `Highest Spending Month: ${peakMonth.label}`,
      detail: `${formatINRCurrency(peakMonth.monthlyExpenses)} recorded across ${
        peakMonth.expensesCount
      } expense${peakMonth.expensesCount === 1 ? '' : 's'}.`,
    });
  }

  const overspentEvents = eventPerformance.filter(
    (e) => e.allocatedBudget > 0 && e.actualExpenses > e.allocatedBudget
  );
  if (overspentEvents.length > 0) {
    const topOver = [...overspentEvents].sort(
      (a, b) => b.actualExpenses - b.allocatedBudget - (a.actualExpenses - a.allocatedBudget)
    )[0];
    insights.push({
      id: 'overspent-events',
      variant: 'error',
      title: `${overspentEvents.length} Event${
        overspentEvents.length === 1 ? '' : 's'
      } Exceeded Allocated Budget`,
      detail: `${topOver.eventCode} (${topOver.eventName}) spent ${formatINRCurrency(
        topOver.actualExpenses
      )} against a ${formatINRCurrency(topOver.allocatedBudget)} cap (over by ${formatINRCurrency(
        topOver.actualExpenses - topOver.allocatedBudget
      )}).`,
    });
  }

  const approachingBudgets = budgetComparisons.filter(
    (b) => b.alertLevel === 'warning_75' || b.alertLevel === 'critical_90'
  );
  if (approachingBudgets.length > 0) {
    const highestRisk = [...approachingBudgets].sort(
      (a, b) => (b.utilizationPct ?? 0) - (a.utilizationPct ?? 0)
    )[0];
    insights.push({
      id: 'approaching-budgets',
      variant: 'warning',
      title: `${approachingBudgets.length} Budget${
        approachingBudgets.length === 1 ? '' : 's'
      } Approaching Limit (>= 75%)`,
      detail: `${highestRisk.budget_name} is at ${highestRisk.utilizationPct}% utilization (${formatINRCurrency(
        highestRisk.remaining
      )} remaining).`,
    });
  }

  const spendingPassengers = passengerPerformance
    .filter((p) => p.actualExpenses > 0)
    .sort((a, b) => b.actualExpenses - a.actualExpenses);
  if (spendingPassengers.length > 0) {
    const topPax = spendingPassengers[0];
    insights.push({
      id: 'highest-passenger',
      variant: 'info',
      title: `Highest Recorded Passenger Spend: ${topPax.passengerName}`,
      detail: `${topPax.passengerCode} recorded ${formatINRCurrency(topPax.actualExpenses)} across ${
        topPax.expensesCount
      } expense${topPax.expensesCount === 1 ? '' : 's'}.`,
    });
  }

  if (spendingMonths.length >= 2) {
    const latest = spendingMonths[spendingMonths.length - 1];
    const previous = spendingMonths[spendingMonths.length - 2];
    if (previous.monthlyExpenses > 0) {
      const delta = round2(latest.monthlyExpenses - previous.monthlyExpenses);
      const pct = round1((delta / previous.monthlyExpenses) * 100);
      const direction = delta > 0 ? 'increased' : delta < 0 ? 'decreased' : 'remained unchanged';
      insights.push({
        id: 'period-spending-change',
        variant: delta > 0 ? 'warning' : 'success',
        title: `Monthly Spend Trend (${previous.label} → ${latest.label})`,
        detail:
          delta === 0
            ? `Spending remained steady at ${formatINRCurrency(latest.monthlyExpenses)}.`
            : `Recorded expenditure ${direction} by ${formatINRCurrency(Math.abs(delta))} (${
                pct > 0 ? `+${pct}%` : `${pct}%`
              }) from ${formatINRCurrency(previous.monthlyExpenses)} to ${formatINRCurrency(
                latest.monthlyExpenses
              )}.`,
      });
    }
  }

  return insights;
}

// ======================================================
// CSV EXPORTS (with spreadsheet formula injection protection)
// ======================================================
function sanitizeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename, csvContent) {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildFilteredAnalyticsCsv(snapshot, filterLabel) {
  const lines = [];
  lines.push(['SKYBUDGET Financial Analytics Report', filterLabel].map(sanitizeCsvCell).join(','));
  lines.push(
    [
      'Total Allocated Budget (INR)',
      snapshot.overview.totalAllocatedBudget.toFixed(2),
      'Total Actual Expenses (INR)',
      snapshot.overview.totalActualExpenses.toFixed(2),
      'Total Remaining Budget (INR)',
      snapshot.overview.totalRemainingBudget.toFixed(2),
      'Utilization %',
      snapshot.overview.overallUtilizationPct ?? 'N/A',
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );
  lines.push('');
  lines.push(
    [
      'Expense ID',
      'Date',
      'Category',
      'Description',
      'Amount (INR)',
      'Budget',
      'Event',
      'Passenger',
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );
  snapshot.periodExpenses.forEach((exp) => {
    lines.push(
      [
        exp.expense_code || formatExpenseCode(exp.id),
        String(exp.expense_date || '').slice(0, 10),
        exp.category,
        exp.description,
        Number(exp.amount || 0).toFixed(2),
        exp.budget_name || 'Unlinked',
        exp.event_name ? `${exp.event_code ? `${exp.event_code} - ` : ''}${exp.event_name}` : 'Unlinked',
        exp.passenger_name
          ? `${exp.passenger_code ? `${exp.passenger_code} - ` : ''}${exp.passenger_name}`
          : 'Unlinked',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  return lines.join('\r\n');
}

export function downloadFilteredAnalyticsCsv(snapshot, filterLabel) {
  const csv = buildFilteredAnalyticsCsv(snapshot, filterLabel);
  triggerCsvDownload(`skybudget-financial-analytics-${getLocalTodayIso()}.csv`, csv);
}

export function buildEventFinancialsCsv(eventRows = [], filterLabel = '') {
  const lines = [];
  if (filterLabel) {
    lines.push(['SKYBUDGET Event Financial Performance', filterLabel].map(sanitizeCsvCell).join(','));
  }
  lines.push(
    [
      'Event Code',
      'Event Name',
      'Travel Type',
      'Departure Date',
      'Passengers',
      'Allocated Budget (INR)',
      'Actual Expenses (INR)',
      'Remaining Balance (INR)',
      'Utilization %',
      'Status',
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );
  eventRows.forEach((row) => {
    lines.push(
      [
        row.eventCode,
        row.eventName,
        row.travelType,
        String(row.departureDate || '').slice(0, 10),
        row.passengerCount,
        row.allocatedBudget.toFixed(2),
        row.actualExpenses.toFixed(2),
        row.remainingBalance.toFixed(2),
        row.utilizationPct === null ? 'N/A' : `${row.utilizationPct}%`,
        row.status,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  return lines.join('\r\n');
}

export function downloadEventFinancialsCsv(eventRows = [], filterLabel = '') {
  const csv = buildEventFinancialsCsv(eventRows, filterLabel);
  triggerCsvDownload(`skybudget-event-financials-${getLocalTodayIso()}.csv`, csv);
}

export function buildPassengerFinancialsCsv(passengerRows = [], filterLabel = '') {
  const lines = [];
  if (filterLabel) {
    lines.push(
      ['SKYBUDGET Passenger Financial Performance', filterLabel].map(sanitizeCsvCell).join(',')
    );
  }
  lines.push(
    [
      'Passenger Code',
      'Passenger Name',
      'Email',
      'Associated Events',
      'Individual Budget (INR)',
      'Actual Expenses (INR)',
      'Remaining Balance (INR)',
      'Utilization %',
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );
  passengerRows.forEach((row) => {
    lines.push(
      [
        row.passengerCode,
        row.passengerName,
        row.email || '',
        row.associatedEventsCount,
        row.individualBudget.toFixed(2),
        row.actualExpenses.toFixed(2),
        row.remainingBalance.toFixed(2),
        row.utilizationPct === null ? 'N/A' : `${row.utilizationPct}%`,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  });
  return lines.join('\r\n');
}

export function downloadPassengerFinancialsCsv(passengerRows = [], filterLabel = '') {
  const csv = buildPassengerFinancialsCsv(passengerRows, filterLabel);
  triggerCsvDownload(`skybudget-passenger-financials-${getLocalTodayIso()}.csv`, csv);
}

// ======================================================
// BINARY PDF 1.4 FINANCIAL SUMMARY EXPORT
// ======================================================
function toPdfAscii(val, maxLen = 48) {
  const cleaned = String(val ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLen - 3))}...`;
}

function pdfEscape(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatPdfInr(num) {
  const n = Number(num) || 0;
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}`;
}

export function buildFinancialSummaryPdfBytes(snapshot, filterLabel = 'All Recorded Data') {
  const pageWidth = 842;
  const pageHeight = 595;
  const generatedLabel = `${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`;

  const lines = [];
  const addLine = (font, size, text, color = 'dark') => {
    lines.push({ font, size, text, color });
  };

  addLine('F2', 11, '1. Financial Overview');
  addLine(
    'F1',
    9.5,
    `Total Allocated Budget: ${formatPdfInr(
      snapshot.overview.totalAllocatedBudget
    )}   |   Total Actual Expenses: ${formatPdfInr(
      snapshot.overview.totalActualExpenses
    )}   |   Remaining: ${formatPdfInr(snapshot.overview.totalRemainingBudget)}`
  );
  addLine(
    'F1',
    9.5,
    `Utilization: ${
      snapshot.overview.overallUtilizationPct === null
        ? 'Zero Cap'
        : `${snapshot.overview.overallUtilizationPct}%`
    }   |   Budgets: ${snapshot.overview.totalBudgetsCount}   |   Expense Records: ${
      snapshot.overview.totalExpenseRecordsCount
    }`
  );
  addLine('F1', 6, '');

  addLine('F2', 11, '2. Expenses by Category');
  if (snapshot.byCategory.length === 0) {
    addLine('F1', 9, 'No expenses recorded for the selected filters.');
  } else {
    snapshot.byCategory.forEach((c) => {
      addLine(
        'F1',
        9,
        `${toPdfAscii(c.category, 26)} : ${formatPdfInr(c.total)} (${c.sharePct}% | ${c.count} txns)`
      );
    });
  }
  addLine('F1', 6, '');

  addLine('F2', 11, '3. Event Financial Performance');
  if (snapshot.eventPerformance.length === 0) {
    addLine('F1', 9, 'No event financial records available.');
  } else {
    snapshot.eventPerformance.slice(0, 15).forEach((ev) => {
      addLine(
        'F1',
        9,
        `${toPdfAscii(`${ev.eventCode} ${ev.eventName}`, 34)} | Pax: ${
          ev.passengerCount
        } | Cap: ${formatPdfInr(ev.allocatedBudget)} | Spent: ${formatPdfInr(
          ev.actualExpenses
        )} | Rem: ${formatPdfInr(ev.remainingBalance)} (${
          ev.utilizationPct === null ? 'N/A' : `${ev.utilizationPct}%`
        })`
      );
    });
  }
  addLine('F1', 6, '');

  addLine('F2', 11, '4. Passenger Financial Performance');
  if (snapshot.passengerPerformance.length === 0) {
    addLine('F1', 9, 'No passenger financial records available.');
  } else {
    snapshot.passengerPerformance.slice(0, 15).forEach((px) => {
      addLine(
        'F1',
        9,
        `${toPdfAscii(`${px.passengerCode} ${px.passengerName}`, 32)} | Events: ${
          px.associatedEventsCount
        } | Indiv Cap: ${formatPdfInr(px.individualBudget)} | Spent: ${formatPdfInr(
          px.actualExpenses
        )} | Rem: ${formatPdfInr(px.remainingBalance)}`
      );
    });
  }

  const linesPerPage = 24;
  const pages = [];
  for (let i = 0; i < Math.max(1, lines.length); i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }

  const pageStreams = pages.map((pageLines, idx) => {
    const cmds = [];
    const drawText = (x, y, size, fontKey, text) => {
      cmds.push(`BT /${fontKey} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET`);
    };

    cmds.push('0.078 0.169 0.290 rg');
    cmds.push(`36 ${pageHeight - 84} ${pageWidth - 72} 52 re f`);
    cmds.push('1 1 1 rg');
    drawText(50, pageHeight - 54, 14, 'F2', 'SKYBUDGET - Financial Analytics Summary');
    drawText(
      50,
      pageHeight - 72,
      8.5,
      'F1',
      `Generated: ${generatedLabel}   |   Filters: ${toPdfAscii(filterLabel, 75)}`
    );

    let y = pageHeight - 112;
    pageLines.forEach((ln) => {
      if (ln.text) {
        cmds.push(ln.font === 'F2' ? '0.078 0.169 0.290 rg' : '0.090 0.125 0.200 rg');
        drawText(40, y, ln.size, ln.font, toPdfAscii(ln.text, 125));
      }
      y -= ln.size + 7;
    });

    cmds.push('0.392 0.455 0.545 rg');
    drawText(
      36,
      26,
      8,
      'F1',
      `SKYBUDGET Financial Analytics (INR)  -  Page ${idx + 1} of ${pages.length}`
    );
    return cmds.join('\n');
  });

  const objects = [];
  const pageObjectIds = pageStreams.map((_, idx) => 5 + idx * 2);
  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`
  );

  pageStreams.forEach((streamText, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    const streamLen = new TextEncoder().encode(streamText).length;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamText}\nendstream\nendobj\n`
    );
  });

  const encoder = new TextEncoder();
  const chunks = [];
  const headerBytes = encoder.encode('%PDF-1.4\n');
  chunks.push(headerBytes);
  let byteOffset = headerBytes.length;

  const offsets = [0];
  objects.forEach((objStr) => {
    offsets.push(byteOffset);
    const bytes = encoder.encode(objStr);
    chunks.push(bytes);
    byteOffset += bytes.length;
  });

  const xrefOffset = byteOffset;
  let xrefStr = `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xrefStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(encoder.encode(xrefStr));

  const totalBytes = chunks.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalBytes);
  let pos = 0;
  chunks.forEach((arr) => {
    result.set(arr, pos);
    pos += arr.length;
  });
  return result;
}

export function downloadFinancialSummaryPdf(snapshot, filterLabel) {
  const bytes = buildFinancialSummaryPdfBytes(snapshot, filterLabel);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skybudget-financial-summary-${getLocalTodayIso()}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
