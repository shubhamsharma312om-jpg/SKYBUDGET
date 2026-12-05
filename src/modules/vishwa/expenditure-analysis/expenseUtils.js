/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Plane,
  Hotel,
  Utensils,
  Car,
  FileCheck2,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { formatINRCurrency } from '../budget-management/budgetUtils';

export const MAX_EXPENSE_AMOUNT = 999999999.99;

export const EXPENSE_CATEGORY_OPTIONS = [
  { value: 'Flight Tickets', label: 'Flight Tickets' },
  { value: 'Accommodation', label: 'Accommodation' },
  { value: 'Food', label: 'Food' },
  { value: 'Local Transport', label: 'Local Transport' },
  { value: 'Visa and Documentation', label: 'Visa and Documentation' },
  { value: 'Travel Insurance', label: 'Travel Insurance' },
  { value: 'Other', label: 'Other' },
];

export const EXPENSE_SORT_OPTIONS = [
  { value: 'expense_date', label: 'Expense Date' },
  { value: 'amount', label: 'Amount (INR)' },
  { value: 'category', label: 'Category' },
  { value: 'created_at', label: 'Recorded Timestamp' },
  { value: 'id', label: 'Expense ID' },
];

const CATEGORY_META_MAP = {
  'Flight Tickets': { icon: Plane, color: '#2563EB', variant: 'info' },
  Airfare: { icon: Plane, color: '#2563EB', variant: 'info' },
  Accommodation: { icon: Hotel, color: '#142B4A', variant: 'navy' },
  Food: { icon: Utensils, color: '#D97706', variant: 'warning' },
  Meals: { icon: Utensils, color: '#D97706', variant: 'warning' },
  'Local Transport': { icon: Car, color: '#0EA5E9', variant: 'info' },
  'Ground Transport': { icon: Car, color: '#0EA5E9', variant: 'info' },
  'Visa and Documentation': { icon: FileCheck2, color: '#7C3AED', variant: 'info' },
  'Travel Insurance': { icon: ShieldCheck, color: '#16A34A', variant: 'success' },
  'Visa & Insurance': { icon: ShieldCheck, color: '#16A34A', variant: 'success' },
  Other: { icon: Receipt, color: '#64748B', variant: 'neutral' },
};

export function getCategoryMeta(category) {
  return CATEGORY_META_MAP[category] || CATEGORY_META_MAP.Other;
}

export function formatExpenseCode(id) {
  const num = Number(id);
  if (!Number.isFinite(num) || num <= 0) return 'EXP----';
  return `EXP${String(num).padStart(4, '0')}`;
}

export { formatINRCurrency };

export function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidCalendarIsoDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(utc.getTime()) &&
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d &&
    isoDate >= '1900-01-01' &&
    isoDate <= '2100-12-31'
  );
}

/**
 * Computes the 6 Expense Dashboard KPIs strictly from genuine TiDB expense rows.
 */
export function computeExpenseDashboardStats(allExpenses = [], referenceTodayIso = null) {
  const todayIso = referenceTodayIso || getLocalTodayIso();
  const currentMonthPrefix = todayIso.slice(0, 7);

  let totalExpenses = 0;
  let currentMonthExpenses = 0;
  let todayExpenses = 0;
  let highestExpenseRow = null;

  allExpenses.forEach((exp) => {
    const amt = Number(exp?.amount) || 0;
    const dateStr = String(exp?.expense_date || '').slice(0, 10);

    totalExpenses += amt;
    if (dateStr.startsWith(currentMonthPrefix)) {
      currentMonthExpenses += amt;
    }
    if (dateStr === todayIso) {
      todayExpenses += amt;
    }
    if (!highestExpenseRow || amt > (Number(highestExpenseRow.amount) || 0)) {
      highestExpenseRow = exp;
    }
  });

  const recordCount = allExpenses.length;
  const roundedTotal = Math.round(totalExpenses * 100) / 100;
  const averageExpense = recordCount > 0 ? Math.round((roundedTotal / recordCount) * 100) / 100 : 0;

  return {
    totalExpenses: roundedTotal,
    currentMonthExpenses: Math.round(currentMonthExpenses * 100) / 100,
    todayExpenses: Math.round(todayExpenses * 100) / 100,
    averageExpense,
    highestExpense: highestExpenseRow ? Math.round((Number(highestExpenseRow.amount) || 0) * 100) / 100 : 0,
    highestExpenseRow,
    recordCount,
  };
}

/**
 * Builds 5 genuine chart datasets strictly from real expense and budget records.
 */
export function buildExpenseAnalyticsData(expenses = [], budgets = []) {
  if (!expenses.length) {
    return {
      byCategory: [],
      monthlyTrends: [],
      byEvent: [],
      byPassenger: [],
      byBudget: [],
    };
  }

  const categoryMap = new Map();
  const monthMap = new Map();
  const eventMap = new Map();
  const passengerMap = new Map();
  const budgetMap = new Map();

  const budgetLookup = new Map();
  budgets.forEach((b) => budgetLookup.set(Number(b.id), b));

  expenses.forEach((exp) => {
    const amt = Number(exp?.amount) || 0;
    const category = String(exp?.category || 'Other');
    const dateIso = String(exp?.expense_date || '').slice(0, 10);
    const monthKey = dateIso.length >= 7 ? dateIso.slice(0, 7) : 'Unknown';

    // Category
    const catItem = categoryMap.get(category) || { category, total: 0, count: 0 };
    catItem.total += amt;
    catItem.count += 1;
    categoryMap.set(category, catItem);

    // Monthly Trends
    if (monthKey !== 'Unknown') {
      const mItem = monthMap.get(monthKey) || { month: monthKey, total: 0, count: 0 };
      mItem.total += amt;
      mItem.count += 1;
      monthMap.set(monthKey, mItem);
    }

    // Event-wise
    if (exp?.event_id) {
      const eid = Number(exp.event_id);
      const label = exp.event_code
        ? `${exp.event_code} · ${exp.event_name || 'Event'}`
        : exp.event_name || `Event #${eid}`;
      const shortLabel = label.length > 20 ? `${label.slice(0, 18)}…` : label;
      const evItem = eventMap.get(eid) || { id: eid, name: shortLabel, fullName: label, total: 0, count: 0 };
      evItem.total += amt;
      evItem.count += 1;
      eventMap.set(eid, evItem);
    }

    // Passenger-wise
    if (exp?.passenger_id) {
      const pid = Number(exp.passenger_id);
      const label = exp.passenger_code
        ? `${exp.passenger_code} · ${exp.passenger_name || 'Passenger'}`
        : exp.passenger_name || `Passenger #${pid}`;
      const shortLabel = label.length > 20 ? `${label.slice(0, 18)}…` : label;
      const pItem = passengerMap.get(pid) || { id: pid, name: shortLabel, fullName: label, total: 0, count: 0 };
      pItem.total += amt;
      pItem.count += 1;
      passengerMap.set(pid, pItem);
    }

    // Budget-wise
    if (exp?.budget_id) {
      const bid = Number(exp.budget_id);
      const linkedBudget = budgetLookup.get(bid);
      const fullName = exp.budget_name || linkedBudget?.budget_name || `Budget #${bid}`;
      const shortName = fullName.length > 18 ? `${fullName.slice(0, 16)}…` : fullName;
      const allocated = Number(linkedBudget?.allocated_amount ?? exp.budget_allocated_amount ?? 0);
      const bItem = budgetMap.get(bid) || {
        id: bid,
        name: shortName,
        fullName,
        spent: 0,
        allocated,
        count: 0,
      };
      bItem.spent += amt;
      bItem.count += 1;
      budgetMap.set(bid, bItem);
    }
  });

  const round2 = (n) => Math.round(n * 100) / 100;

  const byCategory = Array.from(categoryMap.values())
    .map((item) => ({
      ...item,
      total: round2(item.total),
      color: getCategoryMeta(item.category).color,
    }))
    .sort((a, b) => b.total - a.total);

  const monthlyTrends = Array.from(monthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((item) => {
      const [y, m] = item.month.split('-').map(Number);
      const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      return {
        ...item,
        label,
        total: round2(item.total),
      };
    });

  const byEvent = Array.from(eventMap.values())
    .map((item) => ({ ...item, total: round2(item.total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const byPassenger = Array.from(passengerMap.values())
    .map((item) => ({ ...item, total: round2(item.total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const byBudget = Array.from(budgetMap.values())
    .map((item) => ({
      ...item,
      spent: round2(item.spent),
      allocated: round2(item.allocated),
    }))
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 8);

  return { byCategory, monthlyTrends, byEvent, byPassenger, byBudget };
}

export function validateExpenseForm(form) {
  const category = String(form?.category || '').trim();
  if (!category) return 'Expense Category is required.';

  const description = String(form?.description || '').trim();
  if (!description) return 'Expense Description is required.';
  if (description.length < 2) return 'Description must be at least 2 characters.';
  if (description.length > 500) return 'Description cannot exceed 500 characters.';

  const rawAmount = String(form?.amount ?? '').trim();
  if (!rawAmount) return 'Amount (INR) is required.';
  const amount = Number(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Expense Amount must be greater than ₹0.';
  }
  if (amount > MAX_EXPENSE_AMOUNT) {
    return 'Expense Amount cannot exceed ₹99,99,99,999.99.';
  }

  const dateStr = String(form?.expense_date || '').trim();
  if (!isValidCalendarIsoDate(dateStr)) {
    return 'Please select a valid Expense Date (YYYY-MM-DD).';
  }

  return null;
}

// ======================================================
// CSV EXPORT (with spreadsheet formula injection guard)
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

export function buildExpensesCsvContent(expenses = []) {
  const headers = [
    'Expense ID',
    'Expense Date',
    'Category',
    'Description',
    'Amount (INR)',
    'Associated Budget',
    'Associated Event',
    'Associated Passenger',
  ];

  const rows = expenses.map((exp) => {
    const budgetLabel = exp.budget_name
      ? exp.budget_name
      : exp.budget_id
      ? `Budget #${exp.budget_id}`
      : 'Unlinked';
    const eventLabel = exp.event_name
      ? `${exp.event_code ? `${exp.event_code} - ` : ''}${exp.event_name}`
      : exp.event_id
      ? `Event #${exp.event_id}`
      : 'Unlinked';
    const passengerLabel = exp.passenger_name
      ? `${exp.passenger_code ? `${exp.passenger_code} - ` : ''}${exp.passenger_name}`
      : exp.passenger_id
      ? `Passenger #${exp.passenger_id}`
      : 'Unlinked';

    return [
      exp.expense_code || formatExpenseCode(exp.id),
      String(exp.expense_date || '').slice(0, 10),
      exp.category,
      exp.description,
      Number(exp.amount || 0).toFixed(2),
      budgetLabel,
      eventLabel,
      passengerLabel,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  const totalAmount = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const summaryRow = [
    'TOTAL',
    `${expenses.length} record(s)`,
    '',
    'Filtered Expense Total',
    totalAmount.toFixed(2),
    '',
    '',
    '',
  ]
    .map(sanitizeCsvCell)
    .join(',');

  return [headers.map(sanitizeCsvCell).join(','), ...rows, summaryRow].join('\r\n');
}

export function downloadExpensesCsv(expenses = []) {
  const csv = `\uFEFF${buildExpensesCsvContent(expenses)}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skybudget-expenses-${getLocalTodayIso()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ======================================================
// REAL BINARY PDF 1.4 EXPORT (A4 Landscape, Multi-page)
// ======================================================
function toPdfAscii(val, maxLen = 40) {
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
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return `INR ${formatted}`;
}

export function buildExpensesPdfBytes(expenses = [], filterSummary = 'All Recorded Expenses') {
  const pageWidth = 842; // A4 Landscape
  const pageHeight = 595;
  const rowsPerPage = 20;
  const totalAmount = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const generatedLabel = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  const pages = [];
  for (let i = 0; i < Math.max(1, expenses.length); i += rowsPerPage) {
    pages.push(expenses.slice(i, i + rowsPerPage));
  }

  const pageStreams = pages.map((pageRows, pageIdx) => {
    const cmds = [];
    const drawText = (x, y, size, fontKey, text) => {
      cmds.push(`BT /${fontKey} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET`);
    };

    // Navy Header Band
    cmds.push('0.078 0.169 0.290 rg');
    cmds.push(`36 ${pageHeight - 86} ${pageWidth - 72} 54 re f`);

    // Header Text
    cmds.push('1 1 1 rg');
    drawText(50, pageHeight - 54, 15, 'F2', 'SKYBUDGET - Expense Management Report');
    drawText(
      50,
      pageHeight - 72,
      9,
      'F1',
      `Generated: ${generatedLabel}   |   Scope: ${toPdfAscii(filterSummary, 68)}`
    );

    // Summary Bar
    cmds.push('0.090 0.125 0.200 rg');
    drawText(
      36,
      pageHeight - 104,
      10,
      'F2',
      `Records: ${expenses.length}    Total Filtered Expenditure: ${formatPdfInr(
        totalAmount
      )}    Page ${pageIdx + 1} of ${pages.length}`
    );

    // Table Header Background
    const headerY = pageHeight - 130;
    cmds.push('0.945 0.960 0.988 rg');
    cmds.push(`36 ${headerY - 6} ${pageWidth - 72} 20 re f`);
    cmds.push('0.20 0.25 0.33 rg');

    const cols = [
      { x: 42, label: 'ID' },
      { x: 102, label: 'Date' },
      { x: 170, label: 'Category' },
      { x: 292, label: 'Description' },
      { x: 472, label: 'Budget' },
      { x: 582, label: 'Event / Passenger' },
      { x: 720, label: 'Amount (INR)' },
    ];
    cols.forEach((c) => drawText(c.x, headerY, 9, 'F2', c.label));

    // Table Rows
    let cursorY = headerY - 22;
    if (pageRows.length === 0) {
      drawText(42, cursorY, 10, 'F1', 'No expense records match the active filters.');
    } else {
      pageRows.forEach((exp, idx) => {
        if (idx % 2 === 1) {
          cmds.push('0.975 0.982 0.992 rg');
          cmds.push(`36 ${cursorY - 5} ${pageWidth - 72} 18 re f`);
        }
        cmds.push('0.090 0.125 0.200 rg');
        const idText = toPdfAscii(exp.expense_code || formatExpenseCode(exp.id), 10);
        const dateText = toPdfAscii(String(exp.expense_date || '').slice(0, 10), 12);
        const catText = toPdfAscii(exp.category, 20);
        const descText = toPdfAscii(exp.description, 32);
        const budgetText = toPdfAscii(exp.budget_name || '-', 18);
        const assocParts = [
          exp.event_code || exp.event_name,
          exp.passenger_code || exp.passenger_name,
        ].filter(Boolean);
        const assocText = toPdfAscii(assocParts.length ? assocParts.join(' / ') : '-', 22);
        const amtText = formatPdfInr(exp.amount);

        drawText(42, cursorY, 8.5, 'F1', idText);
        drawText(102, cursorY, 8.5, 'F1', dateText);
        drawText(170, cursorY, 8.5, 'F1', catText);
        drawText(292, cursorY, 8.5, 'F1', descText);
        drawText(472, cursorY, 8.5, 'F1', budgetText);
        drawText(582, cursorY, 8.5, 'F1', assocText);
        drawText(720, cursorY, 8.5, 'F2', amtText);
        cursorY -= 19;
      });
    }

    // Footer
    cmds.push('0.392 0.455 0.545 rg');
    drawText(36, 26, 8, 'F1', 'SKYBUDGET Financial Management - Real TiDB Expense Records (INR)');
    return cmds.join('\n');
  });

  // Assemble PDF Objects
  const objects = [];
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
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

export function downloadExpensesPdf(expenses = [], filterSummary = 'All Recorded Expenses') {
  const bytes = buildExpensesPdfBytes(expenses, filterSummary);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skybudget-expenses-${getLocalTodayIso()}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
