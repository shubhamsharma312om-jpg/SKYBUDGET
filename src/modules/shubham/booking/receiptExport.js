/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createQrMatrixV4 } from './BookingQrCode';
import { getAirportByCity, getDemoPaymentStampInfo } from './bookingUtils';
import { formatCatBoostLabel } from '../fare-estimator/fareEstimatorDefaults';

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
    const dt = new Date(val);
    if (Number.isNaN(dt.getTime())) return String(val);
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(val);
  }
}

export function buildReceiptViewModel(booking) {
  if (!booking) return null;
  const origin = getAirportByCity(booking.source_city);
  const dest = getAirportByCity(booking.destination_city);
  const isPaidVerified =
    booking.is_payment_verified === true &&
    booking.payment_status === 'Verified Paid' &&
    booking.booking_status === 'Confirmed';

  const stampInfo = getDemoPaymentStampInfo(booking);

  const qrPayload =
    booking.qr_payload ||
    `SB|${booking.booking_ref || 'BOOKING'}|${
      booking.payment_status === 'Paid' ? 'DEMOPD' : 'PND'
    }|INR${Number(booking.final_amount_inr || 0).toFixed(2)}`;

  const paxDetails = Array.isArray(booking.passenger_details) ? booking.passenger_details : [];
  const leadName =
    booking.organizer_name || paxDetails[0]?.full_name || 'Primary Organizer / Traveller';

  const receiptNumber =
    booking.receipt_number ||
    (booking.id ? `SKY-RCP-${String(booking.id).padStart(5, '0')}` : 'SKY-RCP-DRAFT');

  const receiptMeta = booking.receipt_meta || booking.prediction_snapshot?.receipt_meta || {};
  const additionalBudgetAmount = Number(receiptMeta.additional_budget_inr || 0);

  return {
    bookingRef: booking.booking_ref || `SKY-BK-${booking.id || 'NEW'}`,
    receiptNumber,
    bookingSource: booking.booking_source || 'DIRECT_BOOKING',
    eventName: booking.event_name || null,
    bookingStatus: booking.booking_status || 'Pending Payment',
    paymentStatus: booking.payment_status || 'Not Paid',
    paymentMethod: booking.payment_method || 'Not specified',
    isPaidVerified,
    stampText: stampInfo.stampText,
    stampTone: stampInfo.tone,
    stampDescription: stampInfo.description,
    travelType: booking.travel_type || 'INDIVIDUAL',
    organizerName: leadName,
    organizerEmail: booking.organizer_email || paxDetails[0]?.email || 'Not provided',
    organizerPhone: booking.organizer_phone || paxDetails[0]?.phone || 'Not provided',
    originCity: booking.source_city || 'Origin',
    destinationCity: booking.destination_city || 'Destination',
    originCode: origin.code,
    destCode: dest.code,
    departureDateText: fmtDateAscii(booking.departure_date),
    returnDateText: booking.return_date ? fmtDateAscii(booking.return_date) : null,
    airlineLabel: formatCatBoostLabel(booking.airline || 'Carrier'),
    flightNumber: booking.flight_number || 'N/A',
    travelClass: booking.travel_class || 'Economy',
    departureTime: formatCatBoostLabel(booking.departure_time || 'Scheduled'),
    arrivalTime: formatCatBoostLabel(booking.arrival_time || 'Scheduled'),
    stops: formatCatBoostLabel(booking.stops || 'zero'),
    durationText: booking.duration_hours ? `${booking.duration_hours} hrs` : 'Est.',
    ticketCount: Math.max(1, Number(booking.ticket_count || 1)),
    seatPreferences: Array.isArray(booking.seat_preferences) ? booking.seat_preferences : [],
    passengerDetails: paxDetails,
    predictedFarePerTicket:
      booking.predicted_fare_per_ticket !== null &&
      booking.predicted_fare_per_ticket !== undefined
        ? Number(booking.predicted_fare_per_ticket)
        : null,
    unitFare: Number(booking.unit_fare_inr || 0),
    fareSourceType: booking.fare_source_type || 'CATBOOST_PREDICTED',
    baseFareTotal: Number(booking.base_fare_total_inr || 0),
    discountAmount: Number(booking.discount_amount_inr || 0),
    additionalCharges: Number(booking.additional_charges_inr || 0),
    additionalChargesNote: booking.additional_charges_note || '',
    additionalBudgetAmount,
    finalAmount: Number(booking.final_amount_inr || 0),
    currency: booking.currency || 'INR',
    paymentReference: booking.payment_txn_ref || booking.payment_order_ref || 'Not available (Demonstration Mode)',
    createdAtText: fmtDateAscii(booking.created_at || new Date()),
    generatedAtText: fmtDateAscii(new Date()),
    qrPayload,
  };
}

/**
 * Generates a self-contained pure-JS PDF 1.4 corporate receipt with embedded vector QR matrix.
 * Stamp strictly matches manual/verified payment status and never misrepresents QR as settlement proof.
 */
export function buildReceiptPdfBytes(booking) {
  const vm = buildReceiptViewModel(booking);
  if (!vm) throw new Error('Booking record is required for receipt generation.');

  const ops = [];
  const W = 595;
  const H = 842;

  const text = (x, y, size, str, font = 'F1', rgb = [0.09, 0.13, 0.2]) => {
    ops.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x} ${y} Tm (${pdfEscape(
        str
      )}) Tj ET`
    );
  };
  const rectFill = (x, y, w, h, rgb) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x} ${y} ${w} ${h} re f`);
  };
  const rectStroke = (x, y, w, h, rgb, lw = 0.8) => {
    ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x} ${y} ${w} ${h} re S`);
  };
  const hLine = (x1, x2, y, rgb = [0.88, 0.91, 0.94], lw = 0.8) => {
    ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1} ${y} m ${x2} ${y} l S`);
  };

  // Navy Corporate Header
  rectFill(0, H - 102, W, 102, [0.078, 0.169, 0.29]);
  text(42, H - 36, 18, 'SKYBUDGET', 'F2', [1, 1, 1]);
  text(42, H - 54, 9.5, 'Corporate Travel & Booking Financial Receipt', 'F1', [0.75, 0.86, 0.99]);
  text(42, H - 72, 8.5, `Receipt No: ${vm.receiptNumber}   |   Issued: ${vm.generatedAtText}`, 'F1', [0.9, 0.94, 0.98]);

  text(W - 215, H - 36, 8.5, 'BOOKING REFERENCE', 'F2', [0.58, 0.77, 0.99]);
  text(W - 215, H - 52, 13, vm.bookingRef, 'F2', [1, 1, 1]);
  text(W - 215, H - 70, 8.5, `Status: ${vm.bookingStatus} | Pay: ${vm.paymentStatus}`, 'F1', [1, 1, 1]);

  // Booking Information Block
  rectFill(42, H - 230, W - 84, 110, [0.97, 0.98, 0.99]);
  rectStroke(42, H - 230, W - 84, 110, [0.86, 0.89, 0.93]);
  text(56, H - 142, 10, 'BOOKING INFORMATION', 'F2', [0.08, 0.17, 0.29]);
  if (vm.eventName) {
    text(56, H - 158, 9.5, `Event: ${vm.eventName} (${vm.bookingSource})`, 'F2', [0.145, 0.388, 0.922]);
  }
  const routeY = vm.eventName ? H - 175 : H - 162;
  text(56, routeY, 13, `${vm.originCity} (${vm.originCode})  ->  ${vm.destinationCity} (${vm.destCode})`, 'F2', [0.08, 0.17, 0.29]);
  text(56, routeY - 17, 9, `Departure: ${vm.departureDateText}   |   Carrier: ${vm.airlineLabel} (${vm.flightNumber})   |   Class: ${vm.travelClass}`, 'F1');
  text(56, routeY - 33, 9, `Organizer: ${vm.organizerName}   |   Passengers / Tickets: ${vm.ticketCount}`, 'F1');

  // Seat Preferences Block
  const seatsStr = vm.seatPreferences.length > 0 ? vm.seatPreferences.join(', ') : 'No specific seats requested';
  text(42, H - 252, 9.5, `Selected Seat Preferences (${vm.seatPreferences.length}/${vm.ticketCount}): ${seatsStr.slice(0, 74)}`, 'F2', [0.18, 0.24, 0.32]);
  if (seatsStr.length > 74) {
    text(42, H - 266, 8.5, seatsStr.slice(74, 165), 'F1', [0.35, 0.42, 0.5]);
  }

  // Financial Summary
  const fTop = H - 294;
  text(42, fTop, 10.5, 'FINANCIAL SUMMARY (INR)', 'F2', [0.08, 0.17, 0.29]);
  hLine(42, W - 42, fTop - 6);

  const finRows = [
    [
      vm.predictedFarePerTicket !== null
        ? 'Predicted Fare Per Passenger'
        : 'Fare Per Passenger',
      fmtINR(vm.unitFare),
    ],
    ['Number of Tickets', String(vm.ticketCount)],
    ['Total Base Airfare', fmtINR(vm.baseFareTotal)],
    ['Discount', vm.discountAmount > 0 ? `- ${fmtINR(vm.discountAmount)}` : fmtINR(0)],
    ['Additional Charges', fmtINR(vm.additionalCharges)],
  ];
  if (vm.additionalBudgetAmount > 0) {
    finRows.push(['Additional Event Budget Allocations', fmtINR(vm.additionalBudgetAmount)]);
  }

  let ry = fTop - 24;
  finRows.forEach(([label, val]) => {
    text(46, ry, 9.5, label, 'F1', [0.32, 0.39, 0.48]);
    text(W - 190, ry, 9.5, val, 'F2');
    ry -= 18;
  });

  rectFill(42, ry - 14, W - 84, 30, [0.937, 0.965, 1]);
  rectStroke(42, ry - 14, W - 84, 30, [0.58, 0.77, 0.99]);
  text(52, ry - 4, 11, 'FINAL BOOKING TOTAL', 'F2', [0.08, 0.17, 0.29]);
  text(W - 190, ry - 4, 12, fmtINR(vm.finalAmount), 'F2', [0.145, 0.388, 0.922]);

  // Payment Information & Stamp
  const pTop = ry - 40;
  text(42, pTop, 10.5, 'PAYMENT INFORMATION & BOOKING QR REFERENCE', 'F2', [0.08, 0.17, 0.29]);
  hLine(42, W - 42, pTop - 6);

  text(42, pTop - 26, 9.5, `Payment Method: ${vm.paymentMethod}`, 'F1');
  text(42, pTop - 44, 9.5, `Payment Status: ${vm.paymentStatus}`, 'F2');
  text(42, pTop - 62, 8.5, `Reference: ${vm.paymentReference}`, 'F1', [0.35, 0.42, 0.5]);

  const stampRgb =
    vm.stampTone === 'success'
      ? [0.08, 0.5, 0.24]
      : vm.stampTone === 'error'
      ? [0.75, 0.15, 0.15]
      : [0.7, 0.35, 0.04];

  rectStroke(42, pTop - 108, 250, 28, stampRgb, 1.4);
  text(52, pTop - 98, 9.5, vm.stampText, 'F2', stampRgb);

  // Vector Booking Reference QR on Bottom Right
  const qrMatrix = createQrMatrixV4(vm.qrPayload);
  const modSize = 2.9;
  const qrOriginX = W - 162;
  const qrOriginY = pTop - 122;
  rectFill(qrOriginX - 6, qrOriginY - 6, qrMatrix.length * modSize + 12, qrMatrix.length * modSize + 12, [1, 1, 1]);
  rectStroke(qrOriginX - 6, qrOriginY - 6, qrMatrix.length * modSize + 12, qrMatrix.length * modSize + 12, [0.85, 0.88, 0.92]);
  ops.push('0.08 0.17 0.29 rg');
  for (let r = 0; r < qrMatrix.length; r++) {
    for (let c = 0; c < qrMatrix.length; c++) {
      if (qrMatrix[r][c]) {
        const px = (qrOriginX + c * modSize).toFixed(2);
        const py = (qrOriginY + (qrMatrix.length - 1 - r) * modSize).toFixed(2);
        ops.push(`${px} ${py} ${modSize} ${modSize} re f`);
      }
    }
  }
  text(qrOriginX - 8, qrOriginY - 18, 7.5, 'BOOKING REFERENCE QR ONLY', 'F2', [0.35, 0.42, 0.5]);

  // Footer
  hLine(42, W - 42, 56);
  text(
    42,
    40,
    7.5,
    'Disclaimer: AI predicted fares are historical estimates and not live airline tickets. QR identifies this booking reference only.',
    'F1',
    [0.42, 0.48, 0.56]
  );
  text(
    42,
    27,
    7.5,
    `SKYBUDGET | ${vm.receiptNumber} | ${vm.bookingRef} | Generated ${vm.generatedAtText}`,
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

export function downloadReceiptPdf(booking) {
  const vm = buildReceiptViewModel(booking);
  if (!vm) return false;
  const bytes = buildReceiptPdfBytes(booking);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `SKYBUDGET-Receipt-${vm.bookingRef}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return true;
}

export function downloadReceiptHtmlFallback(booking) {
  const vm = buildReceiptViewModel(booking);
  if (!vm) return false;
  const stampColors =
    vm.stampTone === 'success'
      ? 'color:#166534;border-color:#16A34A;background:#F0FDF4;'
      : vm.stampTone === 'error'
      ? 'color:#991B1B;border-color:#DC2626;background:#FEF2F2;'
      : 'color:#92400E;border-color:#D97706;background:#FFFBEB;';

  const safeHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>SKYBUDGET Receipt — ${vm.bookingRef}</title>
<style>
  body { font-family: Arial, sans-serif; color: #172033; max-width: 780px; margin: 28px auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; }
  .header { background: #142B4A; color: #fff; padding: 18px 22px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
  .section { margin-top: 16px; padding: 14px; border: 1px solid #e2e8f0; border-radius: 8px; }
  .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
  .total { background: #eff6ff; font-weight: bold; padding: 10px; border-radius: 6px; margin-top: 8px; display: flex; justify-content: space-between; }
  .stamp { display:inline-block; margin-top:12px; padding:6px 12px; border:2px solid; border-radius:6px; font-weight:800; font-size:12px; ${stampColors} }
</style>
</head>
<body>
  <div class="header">
    <div><h2 style="margin:0;">SKYBUDGET Corporate Receipt</h2><div style="font-size:12px;opacity:.85;">Receipt: ${vm.receiptNumber} · Issued ${vm.generatedAtText}</div></div>
    <div style="text-align:right;"><div style="font-size:11px;">BOOKING REFERENCE</div><strong>${vm.bookingRef}</strong><div style="font-size:11px;">${vm.bookingStatus} · ${vm.paymentStatus}</div></div>
  </div>
  <div class="section">
    <strong>Booking Information</strong>
    ${vm.eventName ? `<div class="row"><span>Event Name</span><span>${vm.eventName}</span></div>` : ''}
    <div class="row"><span>Primary Organizer</span><span>${vm.organizerName} (${vm.organizerEmail})</span></div>
    <div class="row"><span>Route</span><span>${vm.originCity} (${vm.originCode}) → ${vm.destinationCity} (${vm.destCode})</span></div>
    <div class="row"><span>Departure Date</span><span>${vm.departureDateText}</span></div>
    <div class="row"><span>Airline & Flight</span><span>${vm.airlineLabel} (${vm.flightNumber}) · ${vm.travelClass}</span></div>
    <div class="row"><span>Passengers / Tickets</span><span>${vm.ticketCount}</span></div>
    <div class="row"><span>Selected Seats</span><span>${vm.seatPreferences.join(', ') || 'None specified'}</span></div>
  </div>
  <div class="section">
    <strong>Financial Summary</strong>
    <div class="row"><span>Predicted Fare Per Passenger</span><span>${fmtINR(vm.unitFare)}</span></div>
    <div class="row"><span>Base Airfare (${vm.ticketCount} tickets)</span><span>${fmtINR(vm.baseFareTotal)}</span></div>
    <div class="row"><span>Discount</span><span>- ${fmtINR(vm.discountAmount)}</span></div>
    <div class="row"><span>Additional Charges</span><span>${fmtINR(vm.additionalCharges)}</span></div>
    ${vm.additionalBudgetAmount > 0 ? `<div class="row"><span>Additional Event Budget Allocations</span><span>${fmtINR(vm.additionalBudgetAmount)}</span></div>` : ''}
    <div class="total"><span>Final Total</span><span>${fmtINR(vm.finalAmount)}</span></div>
  </div>
  <div class="section">
    <strong>Payment Information</strong>
    <div class="row"><span>Payment Method</span><span>${vm.paymentMethod}</span></div>
    <div class="row"><span>Payment Status</span><span>${vm.paymentStatus}</span></div>
    <div class="row"><span>Reference</span><span>${vm.paymentReference}</span></div>
    <div class="row"><span>Booking Reference QR Payload</span><span>${vm.qrPayload}</span></div>
    <div class="stamp">${vm.stampText}</div>
  </div>
</body>
</html>`;
  const blob = new Blob([safeHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `SKYBUDGET-Receipt-${vm.bookingRef}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return true;
}
