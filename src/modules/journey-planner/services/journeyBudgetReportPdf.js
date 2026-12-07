/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

function pdfEscape(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7E]/g, (ch) => {
      if (ch === '₹') return 'INR ';
      if (ch === '→') return '->';
      if (ch === '—' || ch === '–') return '-';
      if (ch === '·' || ch === '•') return '|';
      return ' ';
    })
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fmtInrPdf(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return 'Unavailable';
  }
  return `INR ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amount)))}`;
}

function fmtDatePdf(iso) {
  if (!iso) return 'Not set';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return String(iso);
}

function wrapTextLines(text, maxChars = 88) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const JOURNEY_REPORT_DISCLAIMER =
  'IMPORTANT PLANNING ESTIMATE NOTICE: All airfare (CatBoost Regressor), accommodation, food, local ground transportation, attraction ticket, miscellaneous, and contingency figures in this report are indicative planning estimates ONLY—not live airline GDS quotations, confirmed hotel tariffs, official ticket bookings, restaurant bills, or payment receipts.';

/**
 * Generates a multi-page vector A4 PDF 1.4 Complete Journey Budget Report.
 */
export function buildJourneyBudgetPdfBytes({
  summary,
  validationResult,
  budgetBreakdown,
  transportBreakdown,
  flightPredictionState,
  ticketBreakdown = null,
  miscBreakdown = null,
  categoryData = [],
  cityComparison = { cities: [] },
  userBudgetEval = null,
  scenarios = [],
  timelineDays = [],
}) {
  const W = 595.28;
  const H = 841.89;
  const MARGIN_X = 40;
  const BOTTOM_SAFE_Y = 64;

  const pagesOps = [[]];
  let curOps = pagesOps[0];
  let y = H - 40;

  const pushOp = (op) => curOps.push(op);
  const startNewPage = () => {
    const nextOps = [];
    pagesOps.push(nextOps);
    curOps = nextOps;
    y = H - 46;
    // Subtle running header on continuation pages
    pushOp(
      `0.42 0.48 0.56 rg BT /F2 8.5 Tf ${MARGIN_X} ${H - 28} Td (${pdfEscape(
        'SKYBUDGET - Multi-City Smart Journey Budget Report (Continued)'
      )}) Tj ET`
    );
    pushOp(`0.86 0.89 0.93 RG 0.6 w ${MARGIN_X} ${H - 35} m ${W - MARGIN_X} ${H - 35} l S`);
  };

  const ensureSpace = (neededHeight) => {
    if (y - neededHeight < BOTTOM_SAFE_Y) {
      startNewPage();
    }
  };

  const drawText = (x, yy, size, txt, font = 'F1', rgb = [0.08, 0.17, 0.29]) => {
    pushOp(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg BT /${font} ${size} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${pdfEscape(
        txt
      )}) Tj ET`
    );
  };

  const fillRect = (x, yy, w, h, rgb) => {
    pushOp(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeLine = (x1, y1, x2, y2, rgb = [0.85, 0.88, 0.92], width = 0.6) => {
    pushOp(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const drawSectionHeader = (title) => {
    ensureSpace(34);
    y -= 8;
    fillRect(MARGIN_X, y - 5, W - MARGIN_X * 2, 20, [0.94, 0.96, 0.99]);
    drawText(MARGIN_X + 8, y + 1, 10, title, 'F2', [0.08, 0.17, 0.29]);
    y -= 20;
  };

  // 1. Page 1 Header Banner
  fillRect(MARGIN_X, H - 96, W - MARGIN_X * 2, 56, [0.08, 0.17, 0.29]);
  drawText(MARGIN_X + 14, H - 64, 15, 'SKYBUDGET - SMART COMPLETE JOURNEY BUDGET REPORT', 'F2', [1, 1, 1]);
  const routeCodes = (validationResult?.cityWindows || []).map((c) => c.cityCode).join(' -> ');
  drawText(
    MARGIN_X + 14,
    H - 82,
    8.8,
    `Route: ${routeCodes || 'N/A'} | Dates: ${fmtDatePdf(summary?.startDate)} to ${fmtDatePdf(summary?.endDate)} (${summary?.journeyDurationDays || 1} Days) | Travellers: ${summary?.travellers || 1}`,
    'F1',
    [0.82, 0.89, 0.98]
  );
  y = H - 114;

  // 2. Executive Financial Overview Box
  const totals = budgetBreakdown?.totals || {};
  drawSectionHeader('1. EXECUTIVE FINANCIAL OVERVIEW (INDICATIVE ESTIMATES)');
  const overviewRows = [
    ['Overall Grand Estimated Budget', fmtInrPdf(totals.grandTotalEstimate)],
    ['Estimated Cost Per Traveller', fmtInrPdf(totals.estimatedCostPerTraveller)],
    ['Applicable Base & Contingency', `${fmtInrPdf(totals.applicableExpensesBase)} base + ${totals.contingencyPct ?? 10}% contingency (${fmtInrPdf(totals.contingencyEstimate)})`],
    ['Journey Span & Scope', `${summary?.uniqueCitiesCount || 0} Cities | ${summary?.flightLegsCount || 0} Flights | ${summary?.travellers || 1} Pax | ${budgetBreakdown?.totalNights ?? 0} Nights`],
    ['User Budget Target Status', userBudgetEval?.isConfigured ? `${fmtInrPdf(userBudgetEval.maxBudget)} Target | ${userBudgetEval.label} (${userBudgetEval.utilizationPct}% used | Rem: ${fmtInrPdf(userBudgetEval.remainingBudget)})` : 'No maximum budget target configured'],
  ];
  overviewRows.forEach(([k, v], i) => {
    ensureSpace(20);
    if (i % 2 === 0) fillRect(MARGIN_X, y - 4, W - MARGIN_X * 2, 18, [0.985, 0.99, 0.995]);
    drawText(MARGIN_X + 8, y, 8.8, k, 'F2', [0.32, 0.39, 0.48]);
    drawText(MARGIN_X + 195, y, 9, v, i === 0 ? 'F2' : 'F1', i === 0 ? [0.14, 0.38, 0.85] : [0.08, 0.17, 0.29]);
    y -= 18;
  });

  // 3. Category-Wise Expenditure Breakdown
  drawSectionHeader('2. CATEGORY-WISE EXPENDITURE BREAKDOWN');
  categoryData.forEach((cat, i) => {
    ensureSpace(20);
    if (i % 2 === 0) fillRect(MARGIN_X, y - 4, W - MARGIN_X * 2, 18, [0.985, 0.99, 0.995]);
    drawText(MARGIN_X + 8, y, 8.8, cat.name, 'F2', [0.1, 0.18, 0.3]);
    drawText(MARGIN_X + 165, y, 8.2, cat.statusNote, 'F1', [0.4, 0.46, 0.54]);
    drawText(
      MARGIN_X + 410,
      y,
      8.8,
      cat.available ? `${fmtInrPdf(cat.rawAmount)} (${cat.pct}%)` : 'Unavailable',
      'F2',
      cat.available ? [0.08, 0.17, 0.29] : [0.65, 0.2, 0.2]
    );
    y -= 18;
  });

  // 4. Flight Connections Breakdown (CatBoost Regressor)
  const legs = validationResult?.legs || [];
  if (legs.length > 0) {
    drawSectionHeader('3. FLIGHT CONNECTIONS (CATBOOST REGRESSOR ESTIMATES)');
    const estMap = flightPredictionState?.estimatesByLegId || {};
    legs.forEach((leg, i) => {
      ensureSpace(20);
      const est = estMap[leg.legId];
      if (i % 2 === 0) fillRect(MARGIN_X, y - 4, W - MARGIN_X * 2, 18, [0.985, 0.99, 0.995]);
      drawText(
        MARGIN_X + 8,
        y,
        8.5,
        `Leg ${leg.legIndex}: ${leg.sourceCity} (${leg.originHub?.code}) -> ${leg.destinationCity} (${leg.destHub?.code})`,
        'F2'
      );
      drawText(
        MARGIN_X + 235,
        y,
        8.2,
        `${fmtDatePdf(leg.departureDate)} | ${leg.airline} | ${leg.classType}`,
        'F1',
        [0.4, 0.46, 0.54]
      );
      drawText(
        MARGIN_X + 425,
        y,
        8.5,
        est?.status === 'ESTIMATED' ? fmtInrPdf(est.totalFare) : 'Unavailable',
        'F2',
        est?.status === 'ESTIMATED' ? [0.14, 0.38, 0.85] : [0.65, 0.2, 0.2]
      );
      y -= 18;
    });
  }

  // 5. City-Wise Accommodation, Food & Local Transport Breakdown
  drawSectionHeader('4. CITY-WISE ACCOMMODATION, FOOD & TRANSPORT BREAKDOWN');
  (cityComparison?.cities || []).forEach((c) => {
    ensureSpace(48);
    fillRect(MARGIN_X, y - 34, W - MARGIN_X * 2, 44, [0.98, 0.988, 0.996]);
    strokeLine(MARGIN_X, y - 34, W - MARGIN_X, y - 34, [0.85, 0.88, 0.92], 0.5);
    drawText(
      MARGIN_X + 8,
      y - 2,
      9.2,
      `#${c.sequenceIndex} ${c.cityName} (${c.cityCode}) - City Total: ${fmtInrPdf(c.cityTotalExpense)} (${c.pctOfNonAirfare}% of city spend)`,
      'F2'
    );
    drawText(
      MARGIN_X + 8,
      y - 16,
      8.1,
      `Accommodation: ${c.nights}n x ${c.rooms}r x ${fmtInrPdf(c.roomRate)} = ${fmtInrPdf(c.accommodationCost)} | Food: ${c.foodDays}d x ${summary?.travellers || 1}pax x ${fmtInrPdf(c.foodRate)} = ${fmtInrPdf(c.foodCost)}`,
      'F1',
      [0.3, 0.37, 0.45]
    );
    drawText(
      MARGIN_X + 8,
      y - 28,
      8.1,
      `Transport (${c.transportMode}): ${c.roadKm > 0 ? `${c.roadKm.toFixed(1)} km` : 'No route'} -> ${c.transportAvailable ? fmtInrPdf(c.transportCost) : 'Unavailable'} | Tickets: ${c.ticketsAvailable ? fmtInrPdf(c.ticketsCost) : 'Unavail/None'}`,
      'F1',
      [0.06, 0.46, 0.43]
    );
    y -= 50;
  });

  // 6. Attraction Entry Tickets Breakdown
  drawSectionHeader('5. ATTRACTION ENTRY TICKETS & ACTIVITIES BREAKDOWN');
  const ticketCities = (ticketBreakdown?.cityTicketBreakdowns || []).filter(
    (tc) => tc.selectedCount > 0
  );
  if (ticketCities.length === 0) {
    ensureSpace(20);
    drawText(MARGIN_X + 8, y, 8.5, 'No attractions selected for ticket/activity estimation.', 'F1', [0.42, 0.48, 0.56]);
    y -= 18;
  } else {
    ticketCities.forEach((tc) => {
      ensureSpace(20);
      drawText(
        MARGIN_X + 8,
        y,
        8.8,
        `${tc.cityName} (${tc.cityCode}) - City Ticket Total: ${tc.citySubtotal !== null ? fmtInrPdf(tc.citySubtotal) : 'Not Available'}`,
        'F2'
      );
      y -= 16;
      tc.items.forEach((item) => {
        ensureSpace(18);
        const tag =
          item.status === 'VERIFIED_FREE'
            ? 'Verified Free'
            : item.status === 'VERIFIED_TARIFF'
              ? 'Verified Tariff'
              : item.status === 'USER_OVERRIDE'
                ? 'User Estimate'
                : 'Not Available';
        drawText(MARGIN_X + 16, y, 8.1, `- ${item.name} [${tag}]`, 'F1', [0.22, 0.29, 0.38]);
        drawText(
          MARGIN_X + 350,
          y,
          8.1,
          item.isAvailable
            ? `${fmtInrPdf(item.feePerPerson)}/px x ${item.travellers} = ${fmtInrPdf(item.groupTotal)}`
            : 'Not Available',
          'F2',
          item.isAvailable ? [0.08, 0.17, 0.29] : [0.68, 0.32, 0.05]
        );
        y -= 15;
      });
    });
  }

  // 7. Miscellaneous & Contingency Breakdown
  drawSectionHeader('6. MISCELLANEOUS EXPENSES & EMERGENCY CONTINGENCY');
  const activeMiscRows = (miscBreakdown?.allRows || []).filter((r) => r.total > 0);
  if (activeMiscRows.length === 0) {
    ensureSpace(18);
    drawText(MARGIN_X + 8, y, 8.5, 'Miscellaneous Expenses: INR 0 (no allowances configured)', 'F1', [0.42, 0.48, 0.56]);
    y -= 16;
  } else {
    activeMiscRows.forEach((r, idx) => {
      ensureSpace(18);
      if (idx % 2 === 0) fillRect(MARGIN_X, y - 3, W - MARGIN_X * 2, 16, [0.985, 0.99, 0.995]);
      drawText(MARGIN_X + 8, y, 8.4, r.label, 'F2');
      drawText(
        MARGIN_X + 205,
        y,
        8.1,
        r.billingType === 'PER_PERSON'
          ? `${fmtInrPdf(r.unitAmount)}/person x ${r.multiplier} pax`
          : 'Fixed group allowance',
        'F1',
        [0.4, 0.46, 0.54]
      );
      drawText(MARGIN_X + 425, y, 8.4, fmtInrPdf(r.total), 'F2');
      y -= 16;
    });
  }
  ensureSpace(20);
  drawText(
    MARGIN_X + 8,
    y - 2,
    8.6,
    `Emergency Contingency (${totals.contingencyPct ?? 10}% of ${fmtInrPdf(totals.applicableExpensesBase)} available expenses):`,
    'F2',
    [0.7, 0.35, 0.04]
  );
  drawText(MARGIN_X + 425, y - 2, 8.8, fmtInrPdf(totals.contingencyEstimate), 'F2', [0.7, 0.35, 0.04]);
  y -= 20;

  // 8. Alternative Budget Scenarios Table
  if (scenarios.length > 0) {
    drawSectionHeader('7. ALTERNATIVE TRAVEL SCENARIOS (AIRFARE CONSTANT)');
    scenarios.forEach((sc, i) => {
      ensureSpace(20);
      if (i % 2 === 0) fillRect(MARGIN_X, y - 4, W - MARGIN_X * 2, 18, [0.985, 0.99, 0.995]);
      drawText(MARGIN_X + 8, y, 8.6, sc.label, 'F2');
      drawText(
        MARGIN_X + 115,
        y,
        7.9,
        `Stay: ${fmtInrPdf(sc.accommodationEstimate)} | Food: ${fmtInrPdf(sc.foodEstimate)} | Trans: ${fmtInrPdf(sc.localTransportEstimate)} | Buf: ${fmtInrPdf(sc.contingencyEstimate)}`,
        'F1',
        [0.38, 0.45, 0.54]
      );
      drawText(MARGIN_X + 420, y, 8.5, `${fmtInrPdf(sc.grandTotalEstimate)} (${fmtInrPdf(sc.costPerTraveller)}/px)`, 'F2', [0.08, 0.17, 0.29]);
      y -= 18;
    });
  }

  // 8. Day-by-Day Intelligent Itinerary Summary
  if (Array.isArray(timelineDays) && timelineDays.length > 0) {
    drawSectionHeader('8. DAY-BY-DAY INTELLIGENT ITINERARY SUMMARY');
    timelineDays.forEach((day, dIdx) => {
      const stopNames = (day.sightseeingStops || [])
        .map((s) => `${s.sequence}. ${s.place?.name} (${s.arrivalTimeText}-${s.departureTimeText})`)
        .join(', ');
      const flightEvs = (day.events || [])
        .filter((e) => e.type === 'FLIGHT_LEG')
        .map((e) => `${e.title} [${e.timeLabel}]`)
        .join('; ');
      const detailSummary = [
        flightEvs ? `Flights: ${flightEvs}` : null,
        stopNames ? `Sightseeing: ${stopNames}` : 'No scheduled sightseeing stops yet',
        day.totalRoadDistanceKm > 0 ? `Road: ${day.totalRoadDistanceKm.toFixed(1)} km` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      const lines = wrapTextLines(detailSummary, 90);
      const warnCount = (day.warnings || []).filter((w) => w.severity === 'warning').length;
      const boxH = 22 + lines.length * 11 + (warnCount > 0 ? 12 : 0);
      ensureSpace(boxH + 6);
      if (dIdx % 2 === 0) {
        fillRect(MARGIN_X, y - boxH + 8, W - MARGIN_X * 2, boxH, [0.985, 0.99, 0.995]);
      }
      drawText(
        MARGIN_X + 6,
        y,
        8.8,
        `Day ${day.dayNumber} (${day.date !== 'Unscheduled' ? fmtDatePdf(day.date) : 'Unscheduled'}) - ${day.citiesLabel || 'Journey'}`,
        'F2',
        [0.08, 0.17, 0.29]
      );
      drawText(
        MARGIN_X + 395,
        y,
        8.5,
        `Day Est: ${fmtInrPdf(day.dailyCosts?.totalDailyEstimate ?? 0)}`,
        'F2',
        [0.06, 0.45, 0.3]
      );
      y -= 13;
      lines.forEach((ln) => {
        drawText(MARGIN_X + 10, y, 7.8, ln, 'F1', [0.3, 0.36, 0.45]);
        y -= 11;
      });
      if (warnCount > 0) {
        drawText(
          MARGIN_X + 10,
          y,
          7.6,
          `Advisory Alerts: ${warnCount} timing or schedule warning(s) flagged in interactive planner.`,
          'F2',
          [0.7, 0.35, 0.04]
        );
        y -= 12;
      }
      y -= 5;
    });
  }

  // 9. Assumptions & Disclaimer Box
  const discLines = wrapTextLines(JOURNEY_REPORT_DISCLAIMER, 92);
  const discBoxH = 26 + discLines.length * 12;
  ensureSpace(discBoxH + 14);
  y -= 8;
  const boxBottom = y - discBoxH;
  fillRect(MARGIN_X, boxBottom, W - MARGIN_X * 2, discBoxH, [1.0, 0.98, 0.92]);
  strokeLine(MARGIN_X, boxBottom, W - MARGIN_X, boxBottom, [0.85, 0.65, 0.25], 0.8);
  drawText(MARGIN_X + 10, y - 14, 8.5, 'ASSUMPTIONS & ESTIMATION DISCLAIMER', 'F2', [0.7, 0.35, 0.04]);
  discLines.forEach((ln, idx) => {
    drawText(MARGIN_X + 10, y - 28 - idx * 12, 8.0, ln, 'F1', [0.35, 0.25, 0.12]);
  });

  // Add page footer to every page
  const totalPages = pagesOps.length;
  pagesOps.forEach((opsArr, idx) => {
    opsArr.push(`0.86 0.89 0.93 RG 0.5 w ${MARGIN_X} 44 m ${W - MARGIN_X} 44 l S`);
    opsArr.push(
      `0.42 0.48 0.56 rg BT /F1 7.5 Tf ${MARGIN_X} 31 Td (${pdfEscape(
        `SKYBUDGET Smart Complete Journey Budget Report | Generated ${new Date().toLocaleDateString('en-IN')} | Page ${idx + 1} of ${totalPages}`
      )}) Tj ET`
    );
  });

  // Assemble multi-page PDF 1.4 objects cleanly
  const objects = [];
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, then per page: Page obj + Contents stream
  const firstPageObjNum = 5;
  const pageKidsRefs = [];
  for (let i = 0; i < totalPages; i++) {
    pageKidsRefs.push(`${firstPageObjNum + i * 2} 0 R`);
  }

  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  objects.push(`2 0 obj << /Type /Pages /Kids [${pageKidsRefs.join(' ')}] /Count ${totalPages} >> endobj\n`);
  objects.push('3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n');
  objects.push('4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n');

  for (let i = 0; i < totalPages; i++) {
    const pageObjNum = firstPageObjNum + i * 2;
    const streamObjNum = pageObjNum + 1;
    const streamStr = pagesOps[i].join('\n');
    objects.push(
      `${pageObjNum} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjNum} 0 R >> endobj\n`
    );
    objects.push(
      `${streamObjNum} 0 obj << /Length ${streamStr.length} >> stream\n${streamStr}\nendstream\nendobj\n`
    );
  }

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

export function downloadJourneyBudgetPdf(reportPayload) {
  const bytes = buildJourneyBudgetPdfBytes(reportPayload);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const routeCodes = (reportPayload.validationResult?.cityWindows || [])
    .map((c) => c.cityCode)
    .join('-');
  const dateTag = String(reportPayload.summary?.startDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  const a = document.createElement('a');
  a.href = url;
  a.download = `SKYBUDGET-Journey-Budget-${routeCodes || 'Plan'}-${dateTag}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function openJourneyBudgetPdf(reportPayload) {
  const bytes = buildJourneyBudgetPdfBytes(reportPayload);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    return downloadJourneyBudgetPdf(reportPayload);
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
