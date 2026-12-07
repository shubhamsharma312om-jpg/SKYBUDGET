/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatCatBoostLabel } from './fareEstimatorDefaults.js';
import { getAirportByCity } from '../booking/bookingUtils.js';

function pdfEscape(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === '₹') return 'INR ';
      if (ch === '→') return '->';
      if (ch === '—' || ch === '–') return '-';
      if (ch === '·') return '|';
      return ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fmtINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'INR 0.00';
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)}`;
}

function fmtDateAscii(val) {
  if (!val) return 'Not specified';
  try {
    const iso = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(val);
  }
}

export const FARE_PREDICTION_DISCLAIMER =
  'This fare is an AI-generated estimate based on historical data and the selected flight parameters. It is not a confirmed airline quotation or guaranteed booking price.';

function wrapLines(text, maxChars = 84) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Builds a clean, standalone A4 PDF 1.4 vector Fare Prediction Report.
 * Exclusively formats verified prediction parameters — never prints webpage chrome or booking receipts.
 */
export function buildFarePredictionPdfBytes({
  predictionResult,
  submittedSnapshot,
  predictionMeta,
  modelInfo,
}) {
  if (
    !predictionResult ||
    !submittedSnapshot ||
    typeof predictionResult.predicted_price !== 'number' ||
    !Number.isFinite(predictionResult.predicted_price)
  ) {
    throw new Error('A verified successful prediction is required before generating the PDF report.');
  }

  const originInfo = getAirportByCity(submittedSnapshot.source_city);
  const destInfo = getAirportByCity(submittedSnapshot.destination_city);
  const predId =
    predictionResult.prediction_id || predictionResult.id || predictionMeta?.predictionId || 'Session-Verified';
  const generatedAt =
    predictionMeta?.predictedAt ||
    new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const departureDateText = fmtDateAscii(predictionMeta?.departureDate);
  const modelLabel = `${predictionResult.model || modelInfo?.model_name || 'CatBoost Regressor'}${
    predictionResult.model_version ? ` v${predictionResult.model_version}` : ''
  }`;

  const ops = [];
  const W = 595;
  const H = 842;

  const setFill = (r, g, b) => ops.push(`${r} ${g} ${b} rg`);
  const setStroke = (r, g, b) => ops.push(`${r} ${g} ${b} RG`);
  const rectFill = (x, y, w, h, rgb) => {
    setFill(...rgb);
    ops.push(`${x} ${y} ${w} ${h} re f`);
  };
  const rectStroke = (x, y, w, h, rgb, lw = 0.8) => {
    setStroke(...rgb);
    ops.push(`${lw} w ${x} ${y} ${w} ${h} re S`);
  };
  const text = (x, y, size, str, font = 'F1', rgb = [0.09, 0.13, 0.2]) => {
    setFill(...rgb);
    ops.push(`BT /${font} ${size} Tf ${x} ${y} Td (${pdfEscape(str)}) Tj ET`);
  };
  const hLine = (x1, x2, y, rgb = [0.87, 0.85, 0.79], lw = 0.75) => {
    setStroke(...rgb);
    ops.push(`${lw} w ${x1} ${y} m ${x2} ${y} l S`);
  };

  // Creamy background accent strip + deep navy header banner
  rectFill(42, H - 122, W - 84, 80, [0.078, 0.169, 0.29]);
  rectStroke(42, H - 122, W - 84, 80, [0.22, 0.44, 0.72], 1.0);
  text(60, H - 72, 19, 'SKYBUDGET', 'F2', [1, 1, 1]);
  text(60, H - 90, 11.5, 'AI Fare Prediction Report', 'F2', [0.75, 0.86, 0.99]);
  text(60, H - 106, 8.5, 'Domestic Indian Airfare Estimation Engine | Not a Booking Receipt', 'F1', [0.82, 0.88, 0.96]);

  text(355, H - 72, 8, 'PREDICTION REFERENCE', 'F2', [0.75, 0.86, 0.99]);
  text(355, H - 88, 10.5, predId, 'F2', [1, 1, 1]);
  text(355, H - 105, 8, `Generated: ${generatedAt}`, 'F1', [0.86, 0.9, 0.95]);

  // Prominent Predicted Fare Box
  const fareBoxY = H - 224;
  rectFill(42, fareBoxY, W - 84, 84, [0.97, 0.96, 0.93]);
  rectStroke(42, fareBoxY, W - 84, 84, [0.85, 0.82, 0.76], 0.9);
  text(60, fareBoxY + 62, 8.5, 'AI PREDICTED AIRFARE ESTIMATE (ONE PASSENGER)', 'F2', [0.145, 0.388, 0.922]);
  text(60, fareBoxY + 32, 24, fmtINR(predictionResult.predicted_price), 'F2', [0.078, 0.169, 0.29]);
  text(
    60,
    fareBoxY + 13,
    8.5,
    `${submittedSnapshot.source_city} (${originInfo.code}) -> ${submittedSnapshot.destination_city} (${destInfo.code}) | ${departureDateText} | ${submittedSnapshot.days_left} days before departure`,
    'F1',
    [0.36, 0.42, 0.5]
  );

  // Selected Flight Parameters & Prediction Metadata Table
  let y = H - 258;
  text(42, y, 10.5, 'Flight & Model Parameters', 'F2', [0.078, 0.169, 0.29]);
  y -= 10;
  hLine(42, W - 42, y, [0.145, 0.388, 0.922], 1.1);

  const rows = [
    ['Prediction Reference ID', predId],
    ['Source City', `${submittedSnapshot.source_city} (${originInfo.code})`],
    ['Destination City', `${submittedSnapshot.destination_city} (${destInfo.code})`],
    ['Departure Date', departureDateText],
    ['Airline', formatCatBoostLabel(submittedSnapshot.airline)],
    ['Flight Number', submittedSnapshot.flight || 'AI-505'],
    ['Departure Time Window', formatCatBoostLabel(submittedSnapshot.departure_time)],
    ['Arrival Time Window', formatCatBoostLabel(submittedSnapshot.arrival_time)],
    ['Travel Class', submittedSnapshot.class || 'Economy'],
    ['Stops', formatCatBoostLabel(submittedSnapshot.stops)],
    ['Flight Duration', `${submittedSnapshot.duration} hours`],
    ['Lead Window (Days Left)', `${submittedSnapshot.days_left} days`],
    ['Predicted Fare (INR)', fmtINR(predictionResult.predicted_price)],
    ['Prediction Model', modelLabel],
    ['Prediction Generation Date', generatedAt],
  ];

  y -= 20;
  rows.forEach(([label, value], idx) => {
    if (idx % 2 === 0) {
      rectFill(42, y - 6, W - 84, 21, [0.985, 0.982, 0.97]);
    }
    hLine(42, W - 42, y - 6, [0.91, 0.89, 0.84], 0.5);
    text(54, y, 9, label, 'F2', [0.36, 0.42, 0.5]);
    text(265, y, 9.2, value, 'F1', [0.09, 0.13, 0.2]);
    y -= 22;
  });

  // Explicit Disclaimer Box
  const discTop = y - 16;
  const wrapped = wrapLines(FARE_PREDICTION_DISCLAIMER, 86);
  const discHeight = 28 + wrapped.length * 13;
  const discBottom = discTop - discHeight;
  rectFill(42, discBottom, W - 84, discHeight, [1.0, 0.98, 0.92]);
  rectStroke(42, discBottom, W - 84, discHeight, [0.85, 0.65, 0.25], 0.8);
  text(54, discTop - 16, 8.5, 'ESTIMATE DISCLAIMER', 'F2', [0.7, 0.35, 0.04]);
  wrapped.forEach((line, i) => {
    text(54, discTop - 30 - i * 13, 8.2, line, 'F1', [0.35, 0.25, 0.12]);
  });

  // Footer
  hLine(42, W - 42, 48);
  text(
    42,
    33,
    7.5,
    `SKYBUDGET Intelligent Airfare Prediction Report | Ref: ${predId} | Currency: ${predictionResult.currency || 'INR'}`,
    'F1',
    [0.42, 0.48, 0.56]
  );

  const streamBody = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n`,
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n',
    `6 0 obj << /Length ${streamBody.length} >> stream\n${streamBody}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function downloadFarePredictionPdf(reportData) {
  const bytes = buildFarePredictionPdfBytes(reportData);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const routeSlug = `${reportData.submittedSnapshot.source_city}-${reportData.submittedSnapshot.destination_city}`
    .replace(/[^A-Za-z0-9-]/g, '');
  const dateSlug = String(reportData.predictionMeta?.departureDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `SKYBUDGET-Fare-Prediction-${routeSlug}-${dateSlug}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function openPrintableFarePredictionPdf(reportData) {
  const bytes = buildFarePredictionPdfBytes(reportData);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    // Clean fallback download if popup blocker prevents new tab
    return downloadFarePredictionPdf(reportData);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
