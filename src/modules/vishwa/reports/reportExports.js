/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { getLocalTodayIso } from '../expenditure-analysis/expenseUtils';
import { formatINRCurrency } from './reportUtils';

function assertNonEmptyReport(reportDoc) {
  if (!reportDoc || reportDoc.isEmpty || !Array.isArray(reportDoc.rows) || reportDoc.rows.length === 0) {
    throw new Error('Cannot export an empty report. Adjust your filters or add records first.');
  }
}

function slugifyFilename(str) {
  return String(str || 'report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ======================================================
// 1. CSV EXPORT (with formula-injection neutralization)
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

function formatCsvValue(rawVal, col) {
  if (rawVal === null || rawVal === undefined) return '';
  if (col?.format === 'currency') {
    return Number(rawVal || 0).toFixed(2);
  }
  return String(rawVal);
}

export function buildReportCsv(reportDoc) {
  assertNonEmptyReport(reportDoc);

  const lines = [];
  lines.push([`SKYBUDGET - ${reportDoc.title}`, `Generated: ${reportDoc.generatedAtDisplay}`].map(sanitizeCsvCell).join(','));
  lines.push(['Applied Filters', reportDoc.appliedFilterSummary].map(sanitizeCsvCell).join(','));
  if (reportDoc.disclaimer) {
    lines.push(['Notice', reportDoc.disclaimer].map(sanitizeCsvCell).join(','));
  }

  if (reportDoc.summaryMetrics.length > 0) {
    lines.push(
      reportDoc.summaryMetrics
        .flatMap((m) => [m.label, m.value])
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push(reportDoc.columns.map((c) => c.label).map(sanitizeCsvCell).join(','));

  reportDoc.rows.forEach((row) => {
    lines.push(
      reportDoc.columns
        .map((col) => formatCsvValue(row[col.key], col))
        .map(sanitizeCsvCell)
        .join(',')
    );
  });

  return lines.join('\r\n');
}

export function downloadReportCsv(reportDoc) {
  const csv = buildReportCsv(reportDoc);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(
    blob,
    `skybudget-${slugifyFilename(reportDoc.title)}-${getLocalTodayIso()}.csv`
  );
}

// ======================================================
// 2. EXCEL (.XLSX) EXPORT (multi-sheet + column widths + INR formatting)
// ======================================================
function sanitizeExcelString(val) {
  const str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function buildReportWorkbook(reportDoc) {
  assertNonEmptyReport(reportDoc);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Filters
  const summaryRows = [
    ['SKYBUDGET Report Centre', reportDoc.title],
    ['Description', reportDoc.subtitle],
    ['Generated On', reportDoc.generatedAtDisplay],
    ['Total Records', reportDoc.recordCount],
  ];
  if (reportDoc.disclaimer) {
    summaryRows.push(['Price Notice', reportDoc.disclaimer]);
  }
  summaryRows.push([]);
  summaryRows.push(['Applied Filters', 'Value']);
  reportDoc.appliedFilterPairs.forEach((pair) => {
    summaryRows.push([pair.label, sanitizeExcelString(pair.value)]);
  });

  if (reportDoc.summaryMetrics.length > 0) {
    summaryRows.push([]);
    summaryRows.push(['Summary Metric', 'Value']);
    reportDoc.summaryMetrics.forEach((m) => {
      summaryRows.push([m.label, sanitizeExcelString(m.value)]);
    });
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 62 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Sheet 2: Report Data
  const headers = reportDoc.columns.map((c) => c.label);
  const aoa = [headers];

  reportDoc.rows.forEach((row) => {
    aoa.push(
      reportDoc.columns.map((col) => {
        const val = row[col.key];
        if (col.format === 'currency') {
          return Number(val) || 0;
        }
        if (typeof val === 'number' && Number.isFinite(val)) {
          return val;
        }
        return sanitizeExcelString(val ?? '');
      })
    );
  });

  const wsData = XLSX.utils.aoa_to_sheet(aoa);

  // Format currency cells natively in INR and compute readable column widths
  const colWidths = reportDoc.columns.map((col, colIdx) => {
    let maxLen = String(col.label).length + 3;
    reportDoc.rows.forEach((row, rowIdx) => {
      const cellRef = XLSX.utils.encode_cell({ r: rowIdx + 1, c: colIdx });
      const cell = wsData[cellRef];
      if (cell && col.format === 'currency' && typeof cell.v === 'number') {
        cell.z = '[$₹-4009]#,##0.00';
      }
      const displayStr =
        col.format === 'currency'
          ? formatINRCurrency(row[col.key])
          : String(row[col.key] ?? '');
      if (displayStr.length + 2 > maxLen) {
        maxLen = displayStr.length + 2;
      }
    });
    return { wch: Math.min(46, Math.max(col.excelWidth || 14, maxLen)) };
  });

  wsData['!cols'] = colWidths;
  XLSX.utils.book_append_sheet(wb, wsData, 'Report Data');

  return wb;
}

export function buildReportXlsxBytes(reportDoc) {
  const wb = buildReportWorkbook(reportDoc);
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(out);
}

export function downloadReportXlsx(reportDoc) {
  const bytes = buildReportXlsxBytes(reportDoc);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(
    blob,
    `skybudget-${slugifyFilename(reportDoc.title)}-${getLocalTodayIso()}.xlsx`
  );
}

// ======================================================
// 3. MULTI-PAGE BINARY PDF 1.4 EXPORT (SKYBUDGET branded)
// ======================================================
function toPdfAscii(val, maxLen = 64) {
  const cleaned = String(val ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/→/g, '->')
    .replace(/–/g, '-')
    .replace(/·/g, '|')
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

function formatPdfCell(val, col) {
  if (val === null || val === undefined) return '-';
  if (col.format === 'currency') return formatPdfInr(val);
  return toPdfAscii(String(val), 40);
}

export function buildReportPdfBytes(reportDoc) {
  assertNonEmptyReport(reportDoc);

  // Landscape A4
  const pageWidth = 842;
  const pageHeight = 595;
  const marginX = 34;
  const usableWidth = pageWidth - marginX * 2; // 774pt

  // Compute proportional column widths inside usableWidth
  const rawWeights = reportDoc.columns.map((c) => Math.max(10, c.excelWidth || 16));
  const weightSum = rawWeights.reduce((s, w) => s + w, 0);
  const colPositions = [];
  let cursorX = marginX;
  reportDoc.columns.forEach((col, i) => {
    const w = (rawWeights[i] / weightSum) * usableWidth;
    colPositions.push({
      col,
      x: cursorX,
      width: w,
      maxChars: Math.max(6, Math.floor((w - 8) / 4.4)),
    });
    cursorX += w;
  });

  // Paginate rows across pages (page 1 reserves extra room for summary metrics strip)
  const PAGE1_CAPACITY = 16;
  const OTHER_PAGE_CAPACITY = 20;

  const pageBuckets = [];
  let rowIndex = 0;
  while (rowIndex < reportDoc.rows.length) {
    const cap = pageBuckets.length === 0 ? PAGE1_CAPACITY : OTHER_PAGE_CAPACITY;
    pageBuckets.push(reportDoc.rows.slice(rowIndex, rowIndex + cap));
    rowIndex += cap;
  }
  if (pageBuckets.length === 0) pageBuckets.push([]);

  const totalPages = pageBuckets.length;

  const pageStreams = pageBuckets.map((pageRows, pageIdx) => {
    const cmds = [];
    const drawText = (x, y, size, fontKey, text) => {
      cmds.push(`BT /${fontKey} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(text)}) Tj ET`);
    };

    // Header Banner
    cmds.push('0.078 0.169 0.290 rg'); // #142B4A
    cmds.push(`${marginX} ${pageHeight - 86} ${usableWidth} 56 re f`);

    cmds.push('1 1 1 rg');
    drawText(marginX + 14, pageHeight - 50, 14, 'F2', `SKYBUDGET | ${toPdfAscii(reportDoc.title, 70)}`);
    drawText(
      marginX + 14,
      pageHeight - 68,
      8.2,
      'F1',
      `Generated: ${reportDoc.generatedAtDisplay}   |   Records: ${reportDoc.recordCount}   |   Filters: ${toPdfAscii(
        reportDoc.appliedFilterSummary,
        78
      )}`
    );

    let yCursor = pageHeight - 102;

    if (reportDoc.disclaimer) {
      cmds.push('0.996 0.953 0.780 rg'); // subtle amber banner
      cmds.push(`${marginX} ${yCursor - 14} ${usableWidth} 18 re f`);
      cmds.push('0.573 0.251 0.055 rg');
      drawText(marginX + 10, yCursor - 8, 8.2, 'F2', `IMPORTANT NOTICE: ${toPdfAscii(reportDoc.disclaimer, 100)}`);
      yCursor -= 24;
    }

    // Page 1 Summary Metrics Strip
    if (pageIdx === 0 && reportDoc.summaryMetrics.length > 0) {
      const stripItems = reportDoc.summaryMetrics.slice(0, 4);
      const boxW = (usableWidth - (stripItems.length - 1) * 8) / stripItems.length;
      stripItems.forEach((metric, mIdx) => {
        const bx = marginX + mIdx * (boxW + 8);
        cmds.push('0.965 0.973 0.988 rg');
        cmds.push(`${bx.toFixed(1)} ${(yCursor - 38).toFixed(1)} ${boxW.toFixed(1)} 36 re f`);
        cmds.push('0.392 0.455 0.545 rg');
        drawText(bx + 8, yCursor - 14, 7.5, 'F1', toPdfAscii(metric.label, 28));
        cmds.push('0.090 0.125 0.200 rg');
        drawText(bx + 8, yCursor - 29, 9.5, 'F2', toPdfAscii(metric.value, 24));
      });
      yCursor -= 50;
    }

    // Table Header Bar
    cmds.push('0.910 0.933 0.965 rg');
    cmds.push(`${marginX} ${(yCursor - 18).toFixed(1)} ${usableWidth} 20 re f`);
    cmds.push('0.078 0.169 0.290 rg');
    colPositions.forEach(({ col, x, maxChars }) => {
      drawText(x + 4, yCursor - 12, 7.8, 'F2', toPdfAscii(col.label, maxChars));
    });
    yCursor -= 24;

    // Table Data Rows
    pageRows.forEach((row, rIdx) => {
      const rowHeight = 18;
      if (rIdx % 2 === 1) {
        cmds.push('0.973 0.980 0.992 rg');
        cmds.push(`${marginX} ${(yCursor - rowHeight + 4).toFixed(1)} ${usableWidth} ${rowHeight} re f`);
      }
      cmds.push('0.090 0.125 0.200 rg');
      colPositions.forEach(({ col, x, maxChars }) => {
        const txt = toPdfAscii(formatPdfCell(row[col.key], col), maxChars);
        drawText(x + 4, yCursor - 9, 7.6, 'F1', txt);
      });
      yCursor -= rowHeight;
    });

    // Footer with Page Number
    cmds.push('0.886 0.910 0.941 RG 0.6 w');
    cmds.push(`${marginX} 38 m ${pageWidth - marginX} 38 l S`);
    cmds.push('0.392 0.455 0.545 rg');
    drawText(
      marginX,
      24,
      8,
      'F1',
      `SKYBUDGET Reports & Export Centre (INR)   |   ${toPdfAscii(reportDoc.title, 55)}`
    );
    drawText(pageWidth - marginX - 75, 24, 8, 'F2', `Page ${pageIdx + 1} of ${totalPages}`);

    return cmds.join('\n');
  });

  // Assemble PDF 1.4 objects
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

export function downloadReportPdf(reportDoc) {
  const bytes = buildReportPdfBytes(reportDoc);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  triggerBlobDownload(
    blob,
    `skybudget-${slugifyFilename(reportDoc.title)}-${getLocalTodayIso()}.pdf`
  );
}
