/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const MAX_BUDGET_AMOUNT = 999999999.99;

export const BUDGET_TYPE_OPTIONS = [
  { value: 'EVENT', label: 'Event Budget' },
  { value: 'INDIVIDUAL', label: 'Individual Budget' },
];

export const BUDGET_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'healthy', label: 'On Track (< 75%)' },
  { value: 'warning_75', label: 'Warning (75%–89.9%)' },
  { value: 'critical_90', label: 'Critical (90%–100%)' },
  { value: 'overspent', label: 'Overspent (> 100%)' },
  { value: 'at_risk', label: 'All Alerts (>= 75% or Overspent)' },
];

export const BUDGET_SORT_OPTIONS = [
  { value: 'created_at', label: 'Created Date' },
  { value: 'allocated_amount', label: 'Allocated Amount' },
  { value: 'actual_expenses', label: 'Actual Expenses' },
  { value: 'remaining_balance', label: 'Remaining Balance' },
  { value: 'utilization_pct', label: 'Utilization %' },
  { value: 'budget_name', label: 'Budget Name' },
  { value: 'id', label: 'Budget ID' },
];

export function formatBudgetCode(id) {
  const num = Number(id);
  if (!Number.isFinite(num) || num <= 0) return 'BDG----';
  return `BDG${String(num).padStart(4, '0')}`;
}

export function formatINRCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.abs(num - Math.trunc(num)) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(num);
}

/**
 * Computes exact per-budget financial metrics from genuine database records.
 * Handles zero budgets and negative remaining balances cleanly without NaN/Infinity.
 */
export function calculateBudgetMetrics(budget, linkedExpensesList = null) {
  const allocated = Math.round((Number(budget?.allocated_amount) || 0) * 100) / 100;
  const actualExpenses = Array.isArray(linkedExpensesList)
    ? Math.round(
        linkedExpensesList.reduce((sum, item) => sum + (Number(item?.amount) || 0), 0) * 100
      ) / 100
    : Math.round((Number(budget?.actual_expenses) || 0) * 100) / 100;

  const expensesCount = Array.isArray(linkedExpensesList)
    ? linkedExpensesList.length
    : Number(budget?.expenses_count || 0);

  const remainingBalance = Math.round((allocated - actualExpenses) * 100) / 100;

  let utilizationPct = 0;
  if (allocated > 0) {
    utilizationPct = Math.round((actualExpenses / allocated) * 1000) / 10;
  } else if (actualExpenses > 0) {
    utilizationPct = null;
  }

  const isOverspent = actualExpenses > allocated;

  let alertLevel = 'none';
  let status = 'On Track';
  if (isOverspent) {
    alertLevel = 'overspent';
    status = 'Overspent';
  } else if (utilizationPct !== null && utilizationPct >= 90) {
    alertLevel = 'critical_90';
    status = 'Critical (90%+)';
  } else if (utilizationPct !== null && utilizationPct >= 75) {
    alertLevel = 'warning_75';
    status = 'Warning (75%+)';
  }

  return {
    allocated,
    actualExpenses,
    expensesCount,
    remainingBalance,
    utilizationPct,
    isOverspent,
    alertLevel,
    status,
  };
}

export function getBudgetStatusVariant(alertLevel) {
  switch (alertLevel) {
    case 'overspent':
      return 'error';
    case 'critical_90':
      return 'warning';
    case 'warning_75':
      return 'warning';
    default:
      return 'success';
  }
}

export function getUtilizationBarColor(alertLevel) {
  switch (alertLevel) {
    case 'overspent':
      return 'bg-[#DC2626]';
    case 'critical_90':
      return 'bg-[#EA580C]';
    case 'warning_75':
      return 'bg-[#D97706]';
    default:
      return 'bg-[#16A34A]';
  }
}

/**
 * Computes top-level Budget Dashboard KPIs strictly from genuine database budgets and expenses.
 */
export function computeBudgetDashboardStats(allBudgets = [], allExpenses = []) {
  const totalAllocated =
    Math.round(
      allBudgets.reduce((sum, b) => sum + (Number(b?.allocated_amount) || 0), 0) * 100
    ) / 100;

  const totalAllExpenses =
    Math.round(allExpenses.reduce((sum, e) => sum + (Number(e?.amount) || 0), 0) * 100) / 100;

  const budgetLinkedExpenses =
    Math.round(
      allExpenses
        .filter((e) => e?.budget_id !== null && e?.budget_id !== undefined)
        .reduce((sum, e) => sum + (Number(e?.amount) || 0), 0) * 100
    ) / 100;

  const unlinkedExpenses = Math.round((totalAllExpenses - budgetLinkedExpenses) * 100) / 100;
  const remainingBudget = Math.round((totalAllocated - totalAllExpenses) * 100) / 100;

  let overallUtilizationPct = 0;
  if (totalAllocated > 0) {
    overallUtilizationPct = Math.round((totalAllExpenses / totalAllocated) * 1000) / 10;
  } else if (totalAllExpenses > 0) {
    overallUtilizationPct = null;
  }

  let eventBudgetsCount = 0;
  let individualBudgetsCount = 0;
  let overspentBudgetsCount = 0;
  let critical90Count = 0;
  let warning75Count = 0;

  allBudgets.forEach((b) => {
    if (b.budget_type === 'EVENT') {
      eventBudgetsCount += 1;
    } else if (b.budget_type === 'INDIVIDUAL') {
      individualBudgetsCount += 1;
    }
    const metrics = calculateBudgetMetrics(b);
    if (metrics.alertLevel === 'overspent') overspentBudgetsCount += 1;
    else if (metrics.alertLevel === 'critical_90') critical90Count += 1;
    else if (metrics.alertLevel === 'warning_75') warning75Count += 1;
  });

  return {
    totalAllocated,
    totalAllExpenses,
    budgetLinkedExpenses,
    unlinkedExpenses,
    remainingBudget,
    overallUtilizationPct,
    activeBudgetsCount: allBudgets.length,
    eventBudgetsCount,
    individualBudgetsCount,
    overspentBudgetsCount,
    critical90Count,
    warning75Count,
    totalExpensesCount: allExpenses.length,
  };
}

/**
 * Generates genuine threshold alerts (75%, 90%, overspent) strictly from real budget records.
 */
export function buildBudgetAlerts(allBudgets = []) {
  const alerts = [];

  allBudgets.forEach((b) => {
    const metrics = calculateBudgetMetrics(b);
    const code = b.budget_code || formatBudgetCode(b.id);
    const ownerLabel =
      b.budget_type === 'EVENT'
        ? b.event_name
          ? `${b.event_code} · ${b.event_name}`
          : 'Event Budget'
        : b.passenger_name
        ? `${b.passenger_code} · ${b.passenger_name}`
        : 'Individual Budget';

    if (metrics.alertLevel === 'overspent') {
      const exceededBy = Math.abs(metrics.remainingBalance);
      alerts.push({
        id: `budget-overspent-${b.id}`,
        budgetId: b.id,
        budget: b,
        severityRank: 3,
        variant: 'error',
        title: `Overspent: ${b.budget_name} (${code})`,
        message: `${ownerLabel} — Expenses (${formatINRCurrency(
          metrics.actualExpenses
        )}) exceed allocated budget (${formatINRCurrency(
          metrics.allocated
        )}) by ${formatINRCurrency(exceededBy)}${
          metrics.utilizationPct !== null ? ` (${metrics.utilizationPct}% utilized)` : ''
        }.`,
      });
    } else if (metrics.alertLevel === 'critical_90') {
      alerts.push({
        id: `budget-critical-${b.id}`,
        budgetId: b.id,
        budget: b,
        severityRank: 2,
        variant: 'warning',
        title: `90%+ Utilization Alert: ${b.budget_name} (${code})`,
        message: `${ownerLabel} — ${metrics.utilizationPct}% of ${formatINRCurrency(
          metrics.allocated
        )} utilized. Only ${formatINRCurrency(metrics.remainingBalance)} remaining.`,
      });
    } else if (metrics.alertLevel === 'warning_75') {
      alerts.push({
        id: `budget-warning-${b.id}`,
        budgetId: b.id,
        budget: b,
        severityRank: 1,
        variant: 'warning',
        title: `75%+ Utilization Notice: ${b.budget_name} (${code})`,
        message: `${ownerLabel} — ${metrics.utilizationPct}% of ${formatINRCurrency(
          metrics.allocated
        )} utilized (${formatINRCurrency(metrics.remainingBalance)} remaining).`,
      });
    }
  });

  return alerts.sort((a, b) => b.severityRank - a.severityRank);
}

export function buildBudgetChartData(budgets = []) {
  const comparisonRows = budgets.slice(0, 8).map((b) => {
    const metrics = calculateBudgetMetrics(b);
    const shortName =
      b.budget_name.length > 18 ? `${b.budget_name.slice(0, 16)}…` : b.budget_name;
    return {
      id: b.id,
      name: shortName,
      fullName: b.budget_name,
      allocated: metrics.allocated,
      actual: metrics.actualExpenses,
      remaining: metrics.remainingBalance,
      utilizationPct: metrics.utilizationPct ?? 0,
      isOverspent: metrics.isOverspent,
    };
  });

  let eventAllocated = 0;
  let eventSpent = 0;
  let individualAllocated = 0;
  let individualSpent = 0;

  budgets.forEach((b) => {
    const m = calculateBudgetMetrics(b);
    if (b.budget_type === 'EVENT') {
      eventAllocated += m.allocated;
      eventSpent += m.actualExpenses;
    } else {
      individualAllocated += m.allocated;
      individualSpent += m.actualExpenses;
    }
  });

  const scopeData = [
    {
      scope: 'Event Budgets',
      allocated: Math.round(eventAllocated * 100) / 100,
      actual: Math.round(eventSpent * 100) / 100,
    },
    {
      scope: 'Individual Budgets',
      allocated: Math.round(individualAllocated * 100) / 100,
      actual: Math.round(individualSpent * 100) / 100,
    },
  ].filter((item) => item.allocated > 0 || item.actual > 0);

  return { comparisonRows, scopeData };
}

export function validateBudgetForm(form, { isEditing = false } = {}) {
  const name = String(form?.budget_name || '').trim();
  if (!name) return 'Budget Name is required.';
  if (name.length < 2) return 'Budget Name must be at least 2 characters.';
  if (name.length > 200) return 'Budget Name cannot exceed 200 characters.';

  if (!isEditing) {
    if (form.budget_type !== 'EVENT' && form.budget_type !== 'INDIVIDUAL') {
      return 'Budget Type must be Event or Individual.';
    }
    if (form.budget_type === 'EVENT' && !form.event_id) {
      return 'Please select an existing Event for an Event Budget.';
    }
    if (form.budget_type === 'INDIVIDUAL' && !form.passenger_id) {
      return 'Please select an existing Passenger for an Individual Budget.';
    }
  }

  const rawAmount = String(form?.allocated_amount ?? '').trim();
  if (!rawAmount) return 'Allocated Amount (INR) is required.';
  const amount = Number(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Allocated Amount must be a valid number greater than ₹0.';
  }
  if (amount > MAX_BUDGET_AMOUNT) {
    return 'Allocated Amount cannot exceed ₹99,99,99,999.99.';
  }

  const currency = String(form?.currency || 'INR').trim().toUpperCase();
  if (currency !== 'INR') {
    return 'All budgets in SKYBUDGET must use INR (₹).';
  }

  return null;
}
