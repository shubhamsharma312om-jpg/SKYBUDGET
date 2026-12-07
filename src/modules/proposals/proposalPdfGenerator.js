/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatDate } from '../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../shubham/fare-estimator/fareEstimatorDefaults';
import { getAirportByCity } from '../shubham/booking/bookingUtils';
import { formatAirlineLabel } from '../sai/travellers/components/passengerUtils';
import {
  DEFAULT_PROPOSAL_TERMS,
  PROPOSAL_TEMPLATE_MAP,
  formatProposalInr,
} from './proposalTemplates';

const A4_W = 595.28;
const A4_H = 841.89;
const MARGIN_X = 40;
const USABLE_W = A4_W - MARGIN_X * 2; // 515.28 pt
const BOTTOM_SAFE_Y = 58;

// Approximate Helvetica glyph width factors for crisp line wrapping & right alignment
const CHAR_WIDTH_NORMAL = 0.52;
const CHAR_WIDTH_BOLD = 0.56;

function toPdfAscii(val, maxLen = 4000) {
  return String(val ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/→/g, '->')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .slice(0, maxLen);
}

function pdfEscape(str) {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function hexToRgb(hex) {
  const clean = String(hex || '#142B4A').replace('#', '');
  if (clean.length !== 6) return [0.08, 0.17, 0.29];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))];
}

function estimateTextWidth(text, size, font = 'F1') {
  const factor = font === 'F2' ? CHAR_WIDTH_BOLD : CHAR_WIDTH_NORMAL;
  return String(text || '').length * size * factor;
}

function wrapParagraphs(text, maxWidthPt, fontSize, font = 'F1') {
  const raw = toPdfAscii(text || '', 6000);
  if (!raw.trim()) return [];
  const paragraphs = raw.split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (estimateTextWidth(candidate, fontSize, font) <= maxWidthPt) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Hard split overly long tokens
        if (estimateTextWidth(w, fontSize, font) > maxWidthPt) {
          const maxChars = Math.max(8, Math.floor(maxWidthPt / (fontSize * CHAR_WIDTH_NORMAL)));
          let rem = w;
          while (rem.length > maxChars) {
            lines.push(rem.slice(0, maxChars));
            rem = rem.slice(maxChars);
          }
          current = rem;
        } else {
          current = w;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Normalize either a saved EventProposal (with snapshot) or live form+event context
 * into one unified view model consumed identically by Live Preview and PDF Exporter.
 */
export function buildProposalViewModel(proposalOrContext, eventFallback = null, formOverrides = null) {
  const snap = proposalOrContext?.snapshot && typeof proposalOrContext.snapshot === 'object'
    ? proposalOrContext.snapshot
    : null;

  const ev = snap?.event || eventFallback || {};
  const header = snap?.header || {};
  const customer = snap?.customer || {};
  const flight = snap?.flight || eventFallback?.planner_metadata?.flight_schedule || eventFallback?.linked_booking || {};
  const fare = snap?.fare_breakdown || {};
  const budget = snap?.budget_breakdown || {};
  const linkedBk = eventFallback?.linked_booking || {};
  const meta = eventFallback?.planner_metadata || {};
  const fareMeta = meta.fare_summary || {};
  const budgetMeta = meta.budget_overview || {};
  const predMeta = meta.prediction_context || {};

  const templateKey =
    formOverrides?.template_key ||
    proposalOrContext?.template_key ||
    header.template_key ||
    'EXECUTIVE';

  const template = PROPOSAL_TEMPLATE_MAP[templateKey] || PROPOSAL_TEMPLATE_MAP.EXECUTIVE;

  const paxCount = Math.max(
    1,
    Number(ev.passenger_count || fare.passenger_count || linkedBk.ticket_count || 1)
  );

  const passengers = Array.isArray(snap?.passengers)
    ? snap.passengers
    : Array.isArray(eventFallback?.passengers) && eventFallback.passengers.length > 0
    ? eventFallback.passengers
    : Array.isArray(linkedBk.passenger_details)
    ? linkedBk.passenger_details
    : Array.isArray(meta.passenger_details)
    ? meta.passenger_details
    : [];

  const seatPreferences = Array.isArray(flight.seat_preferences)
    ? flight.seat_preferences
    : Array.isArray(linkedBk.seat_preferences)
    ? linkedBk.seat_preferences
    : [];

  const unitFare = Number(
    fare.base_fare_per_passenger ??
      linkedBk.unit_fare_inr ??
      fareMeta.activeFarePerPassenger ??
      predMeta.predicted_price ??
      0
  );
  const groupFare = Number(
    fare.estimated_group_fare ??
      linkedBk.base_fare_total_inr ??
      fareMeta.estimatedTotalGroupFare ??
      unitFare * paxCount
  );
  const discountAmount = Number(
    fare.discount_amount_inr ?? linkedBk.discount_amount_inr ?? fareMeta.appliedDiscountTotal ?? 0
  );
  const finalAirfare = Number(
    fare.final_airfare_total ??
      fareMeta.finalEstimatedTotal ??
      Math.max(0, groupFare - discountAmount)
  );
  const additionalCharges = Number(
    fare.additional_charges_inr ??
      linkedBk.additional_charges_inr ??
      fareMeta.additionalChargesAmount ??
      0
  );
  const quotedTotal = Number(
    proposalOrContext?.quoted_total_inr ??
      fare.quoted_total_inr ??
      linkedBk.final_amount_inr ??
      budgetMeta.totalPlannedExpenditure ??
      (finalAirfare + additionalCharges)
  );
  const avgPerPax = paxCount > 0 ? quotedTotal / paxCount : 0;

  const allocs = budgetMeta.allocations || {};
  const accommodationAlloc = Number(
    budget.accommodation_allocation ?? allocs.accommodation ?? 0
  );
  const foodAlloc = Number(budget.food_allocation ?? allocs.food ?? 0);
  const transportAlloc = Number(
    budget.local_transport_allocation ?? allocs.local_transport ?? 0
  );
  const visaAlloc = Number(
    budget.visa_documentation_allocation ?? allocs.visa_documentation ?? 0
  );
  const insuranceAlloc = Number(
    budget.travel_insurance_allocation ?? allocs.travel_insurance ?? 0
  );
  const otherAlloc = Number(
    budget.other_expenses_allocation ?? allocs.other_expenses ?? 0
  );
  const otherPlannedTotal =
    Number(
      budget.other_planned_total ??
        accommodationAlloc + foodAlloc + transportAlloc + visaAlloc + insuranceAlloc + otherAlloc
    ) || 0;
  const totalAllocatedBudget = Number(
    budget.total_allocated_budget ??
      budgetMeta.totalEventBudget ??
      eventFallback?.financial_summary?.allocated_budget ??
      0
  );

  const sourceCity = ev.source_city || linkedBk.source_city || 'Delhi';
  const destinationCity = ev.destination_city || linkedBk.destination_city || 'Mumbai';

  const paymentStatus =
    eventFallback?.payment_status === 'Paid' ||
    proposalOrContext?.proposal_status === 'Confirmed / Paid'
      ? 'Paid'
      : header.payment_status || eventFallback?.payment_status || 'Not Paid';

  const proposalStatus =
    paymentStatus === 'Paid'
      ? 'Confirmed / Paid'
      : formOverrides?.proposal_status ||
        proposalOrContext?.proposal_status ||
        header.proposal_status ||
        'Proposal Generated';

  return {
    proposalRef:
      proposalOrContext?.proposal_ref || header.proposal_ref || 'SKY-PRP-DRAFT',
    version: Number(proposalOrContext?.version || header.version || 1),
    generatedAt:
      proposalOrContext?.created_at || header.generated_at || new Date().toISOString(),
    validUntil:
      formOverrides?.valid_until !== undefined
        ? formOverrides.valid_until
        : proposalOrContext?.valid_until || header.valid_until || '',
    templateKey,
    template,
    proposalStatus,
    paymentStatus,
    customer: {
      name:
        formOverrides?.customer_name ??
        customer.customer_name ??
        proposalOrContext?.customer_name ??
        linkedBk.organizer_name ??
        ev.organizer_name ??
        'Valued Client',
      email:
        formOverrides?.customer_email ??
        customer.customer_email ??
        proposalOrContext?.customer_email ??
        linkedBk.organizer_email ??
        '',
      phone:
        formOverrides?.customer_phone ??
        customer.customer_phone ??
        proposalOrContext?.customer_phone ??
        linkedBk.organizer_phone ??
        '',
    },
    event: {
      id: ev.id || eventFallback?.id || null,
      eventCode: ev.event_code || eventFallback?.event_code || 'EVT-NEW',
      eventName: ev.event_name || eventFallback?.event_name || 'SKYBUDGET Travel Proposal',
      eventType: ev.event_type || eventFallback?.event_type || 'Corporate',
      travelType: ev.travel_type || eventFallback?.travel_type || 'INDIVIDUAL',
      sourceCity,
      destinationCity,
      sourceCode: getAirportByCity(sourceCity).code,
      destinationCode: getAirportByCity(destinationCity).code,
      departureDate: ev.departure_date || eventFallback?.departure_date || '',
      returnDate: ev.return_date || eventFallback?.return_date || '',
      passengerCount: paxCount,
      bookingRef: ev.booking_ref || linkedBk.booking_ref || null,
    },
    flight: {
      airline: flight.airline || linkedBk.airline || predMeta.airline || 'Airline TBD',
      airlineLabel: formatCatBoostLabel(
        flight.airline || linkedBk.airline || predMeta.airline || 'Carrier'
      ),
      flightNumber: flight.flight_number || linkedBk.flight_number || predMeta.flight || 'TBD',
      travelClass: flight.travel_class || linkedBk.travel_class || predMeta.class || 'Economy',
      departureTime: flight.departure_time || linkedBk.departure_time || predMeta.departure_time || '',
      arrivalTime: flight.arrival_time || linkedBk.arrival_time || predMeta.arrival_time || '',
      stops: flight.stops || linkedBk.stops || predMeta.stops || '',
      durationHours: flight.duration_hours ?? linkedBk.duration_hours ?? predMeta.duration ?? null,
      seatPreferences,
    },
    fare: {
      fareSourceType: fare.fare_source_type || linkedBk.fare_source_type || 'CATBOOST_PREDICTED',
      predictionId: fare.prediction_id || predMeta.prediction_id || null,
      unitFare,
      groupFare,
      discountAmount,
      finalAirfare,
      additionalCharges,
      additionalChargesNote:
        fare.additional_charges_note || linkedBk.additional_charges_note || '',
      quotedTotal,
      avgPerPax,
    },
    budget: {
      totalAllocatedBudget,
      airfareAllocation: Number(budget.airfare_allocation ?? finalAirfare),
      accommodationAlloc,
      foodAlloc,
      transportAlloc,
      visaAlloc,
      insuranceAlloc,
      otherAlloc,
      otherPlannedTotal,
      hasExtendedBudget: otherPlannedTotal > 0 || totalAllocatedBudget > 0,
    },
    passengers: passengers.map((p, idx) => ({
      index: idx + 1,
      code: p.passenger_code || `PAX-${String(idx + 1).padStart(2, '0')}`,
      fullName: p.full_name || 'Traveller',
      airline: formatAirlineLabel(p.preferred_airline || flight.airline || 'Standard'),
      travelClass: p.preferred_class || flight.travel_class || 'Economy',
      seat: p.seat_preference || seatPreferences[idx] || '-',
    })),
    personalMessage:
      formOverrides?.personal_message ??
      snap?.personal_message ??
      proposalOrContext?.personal_message ??
      '',
    termsAndConditions:
      formOverrides?.terms_and_conditions ??
      snap?.terms_and_conditions ??
      proposalOrContext?.terms_and_conditions ??
      DEFAULT_PROPOSAL_TERMS,
  };
}

class ProposalPdfCanvas {
  constructor(vm) {
    this.vm = vm;
    this.pages = [];
    this.ops = null;
    this.y = A4_H;
    this.primaryRgb = hexToRgb(vm.template.colors.primary);
    this.secondaryRgb = hexToRgb(vm.template.colors.secondary);
    this.highlightRgb = hexToRgb(vm.template.colors.highlight || vm.template.colors.secondary);
    this.softBgRgb = hexToRgb(vm.template.colors.accentSoft);
    this.tintBgRgb = hexToRgb(vm.template.colors.tintBg);
    this.borderRgb = hexToRgb(vm.template.colors.border);
    this.darkTextRgb = hexToRgb(vm.template.colors.textDark);
    this.mutedTextRgb = hexToRgb(vm.template.colors.textMuted);
  }

  fillRect(x, y, w, h, rgb) {
    this.ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  strokeRect(x, y, w, h, rgb, lw = 0.8) {
    this.ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }

  line(x1, y1, x2, y2, rgb, lw = 0.8) {
    this.ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  text(x, y, size, str, font = 'F1', rgb = this.darkTextRgb) {
    const clean = toPdfAscii(str, 240);
    if (!clean) return;
    this.ops.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscape(clean)}) Tj ET`
    );
  }

  textRight(rightX, y, size, str, font = 'F1', rgb = this.darkTextRgb) {
    const clean = toPdfAscii(str, 240);
    if (!clean) return;
    const w = estimateTextWidth(clean, size, font);
    this.text(Math.max(MARGIN_X, rightX - w), y, size, clean, font, rgb);
  }

  // Vector SKYBUDGET wing/compass geometric logo badge
  drawVectorBrandMark(x, y, size = 28, primary = [1, 1, 1], accent = this.secondaryRgb) {
    // Rounded shield/frame box
    this.strokeRect(x, y, size, size, accent, 1.2);
    // Stylized geometric wings / delta vector
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    this.ops.push(
      `${accent[0]} ${accent[1]} ${accent[2]} rg ` +
        `${(x + size * 0.16).toFixed(2)} ${(y + size * 0.24).toFixed(2)} m ` +
        `${(x + size * 0.86).toFixed(2)} ${(y + size * 0.62).toFixed(2)} l ` +
        `${(x + size * 0.56).toFixed(2)} ${(y + size * 0.78).toFixed(2)} l ` +
        `${(x + size * 0.44).toFixed(2)} ${(y + size * 0.48).toFixed(2)} l f`
    );
    this.ops.push(
      `${primary[0]} ${primary[1]} ${primary[2]} rg ` +
        `${(x + size * 0.24).toFixed(2)} ${(y + size * 0.74).toFixed(2)} m ` +
        `${(cx + size * 0.04).toFixed(2)} ${(cy - size * 0.06).toFixed(2)} l ` +
        `${(x + size * 0.80).toFixed(2)} ${(y + size * 0.26).toFixed(2)} l ` +
        `${(x + size * 0.46).toFixed(2)} ${(y + size * 0.30).toFixed(2)} l f`
    );
  }

  // Vector Rupee symbol path for KPI showcase box
  drawVectorRupeeGlyph(x, y, size = 12, rgb = this.secondaryRgb) {
    const h = size;
    const w = size * 0.68;
    const lw = Math.max(1.1, size * 0.11);
    this.ops.push(`${lw.toFixed(2)} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG`);
    // Top bar
    this.ops.push(`${x.toFixed(2)} ${(y + h).toFixed(2)} m ${(x + w).toFixed(2)} ${(y + h).toFixed(2)} l S`);
    // Mid bar
    this.ops.push(`${x.toFixed(2)} ${(y + h * 0.72).toFixed(2)} m ${(x + w).toFixed(2)} ${(y + h * 0.72).toFixed(2)} l S`);
    // Curve right loop + diagonal leg
    this.ops.push(
      `${(x + w * 0.2).toFixed(2)} ${(y + h).toFixed(2)} m ` +
        `${(x + w * 0.76).toFixed(2)} ${(y + h * 0.88).toFixed(2)} ${(x + w * 0.76).toFixed(2)} ${(y + h * 0.48).toFixed(2)} ${(x + w * 0.12).toFixed(2)} ${(y + h * 0.44).toFixed(2)} c S`
    );
    this.ops.push(
      `${(x + w * 0.12).toFixed(2)} ${(y + h * 0.44).toFixed(2)} m ${(x + w * 0.78).toFixed(2)} ${y.toFixed(2)} l S`
    );
  }

  // Draw small vector airplane facing right
  drawVectorPlane(cx, cy, rgb) {
    this.ops.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg ` +
        `${(cx - 10).toFixed(2)} ${(cy + 2).toFixed(2)} m ` +
        `${(cx + 10).toFixed(2)} ${cy.toFixed(2)} l ` +
        `${(cx - 10).toFixed(2)} ${(cy - 2).toFixed(2)} l ` +
        `${(cx - 5).toFixed(2)} ${cy.toFixed(2)} l f`
    );
    // Wings
    this.ops.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} rg ` +
        `${(cx - 3).toFixed(2)} ${(cy + 9).toFixed(2)} m ` +
        `${(cx + 3).toFixed(2)} ${cy.toFixed(2)} l ` +
        `${(cx - 3).toFixed(2)} ${(cy - 9).toFixed(2)} l ` +
        `${(cx - 5).toFixed(2)} ${cy.toFixed(2)} l f`
    );
  }

  startPage(isCover = false) {
    this.ops = [];
    this.pages.push(this.ops);

    const k = this.vm.templateKey;
    if (k === 'EXECUTIVE') {
      // Crisp outer double navy + gold border
      this.strokeRect(18, 18, A4_W - 36, A4_H - 36, this.primaryRgb, 1.3);
      this.strokeRect(23, 23, A4_W - 46, A4_H - 46, this.secondaryRgb, 0.7);
      if (!isCover) {
        this.fillRect(23, A4_H - 70, A4_W - 46, 47, this.primaryRgb);
        this.line(23, A4_H - 70, A4_W - 23, A4_H - 70, this.secondaryRgb, 1.8);
      }
    } else if (k === 'PREMIUM_TRAVEL') {
      this.strokeRect(18, 18, A4_W - 36, A4_H - 36, this.borderRgb, 0.9);
      // Signature teal vertical architectural bar
      this.fillRect(18, 18, 10, A4_H - 36, this.secondaryRgb);
      if (!isCover) {
        this.fillRect(28, A4_H - 68, A4_W - 46, 50, this.tintBgRgb);
        this.line(28, A4_H - 68, A4_W - 18, A4_H - 68, this.secondaryRgb, 1.5);
      }
    } else {
      // VIBRANT_JOURNEY
      this.strokeRect(18, 18, A4_W - 36, A4_H - 36, this.borderRgb, 1.0);
      // Tri-accent top stripe
      const segW = (A4_W - 36) / 3;
      this.fillRect(18, A4_H - 25, segW, 7, this.secondaryRgb);
      this.fillRect(18 + segW, A4_H - 25, segW, 7, this.highlightRgb);
      this.fillRect(18 + segW * 2, A4_H - 25, segW, 7, this.primaryRgb);
      if (!isCover) {
        this.fillRect(18, A4_H - 70, A4_W - 36, 45, this.tintBgRgb);
        this.line(18, A4_H - 70, A4_W - 18, A4_H - 70, this.secondaryRgb, 1.4);
      }
    }

    if (!isCover) {
      const hdrTextRgb = k === 'EXECUTIVE' ? [1, 1, 1] : this.primaryRgb;
      const subTextRgb = k === 'EXECUTIVE' ? [0.85, 0.89, 0.96] : this.mutedTextRgb;
      this.text(MARGIN_X, A4_H - 44, 10, 'SKYBUDGET  |  CUSTOMER TRAVEL PROPOSAL', 'F2', hdrTextRgb);
      this.text(
        MARGIN_X,
        A4_H - 58,
        7.8,
        `${this.vm.event.eventName} (${this.vm.event.eventCode})`,
        'F1',
        subTextRgb
      );
      this.textRight(
        A4_W - MARGIN_X,
        A4_H - 44,
        9.2,
        this.vm.proposalRef,
        'F2',
        k === 'EXECUTIVE' ? this.secondaryRgb : this.primaryRgb
      );
      this.textRight(
        A4_W - MARGIN_X,
        A4_H - 58,
        7.5,
        `Template: ${this.vm.template.label}`,
        'F1',
        subTextRgb
      );
      this.y = A4_H - 90;
    } else {
      this.y = A4_H - 28;
    }
  }

  ensureSpace(heightNeeded) {
    if (this.y - heightNeeded < BOTTOM_SAFE_Y) {
      this.startPage(false);
      return true;
    }
    return false;
  }

  drawSectionHeader(title) {
    this.ensureSpace(46);
    const k = this.vm.templateKey;
    if (k === 'EXECUTIVE') {
      this.fillRect(MARGIN_X, this.y - 20, USABLE_W, 20, this.softBgRgb);
      this.fillRect(MARGIN_X, this.y - 20, 4, 20, this.secondaryRgb);
      this.line(MARGIN_X, this.y - 20, MARGIN_X + USABLE_W, this.y - 20, this.primaryRgb, 0.8);
      this.text(MARGIN_X + 10, this.y - 13.5, 9.2, title, 'F2', this.primaryRgb);
    } else if (k === 'PREMIUM_TRAVEL') {
      this.fillRect(MARGIN_X, this.y - 20, USABLE_W, 20, this.secondaryRgb);
      this.text(MARGIN_X + 10, this.y - 13.5, 9.2, title, 'F2', [1, 1, 1]);
    } else {
      this.fillRect(MARGIN_X, this.y - 20, USABLE_W, 20, this.tintBgRgb);
      this.fillRect(MARGIN_X, this.y - 20, 5, 20, this.secondaryRgb);
      this.line(MARGIN_X, this.y - 20, MARGIN_X + USABLE_W, this.y - 20, this.highlightRgb, 1.0);
      this.text(MARGIN_X + 11, this.y - 13.5, 9.2, title, 'F2', this.primaryRgb);
    }
    this.y -= 26;
  }

  drawCoverPage() {
    this.startPage(true);
    const { vm } = this;
    const k = vm.templateKey;
    const isExecutive = k === 'EXECUTIVE';
    const isVibrant = k === 'VIBRANT_JOURNEY';
    const highContrastAccent = isExecutive
      ? hexToRgb('#F3D37A')
      : isVibrant
      ? hexToRgb('#FCD34D')
      : hexToRgb('#99F6E4');

    // 1. Cover Top Banner / Brand Section
    if (isExecutive) {
      this.fillRect(23, A4_H - 180, A4_W - 46, 157, this.primaryRgb);
      this.line(23, A4_H - 180, A4_W - 23, A4_H - 180, this.secondaryRgb, 2.2);
      this.drawVectorBrandMark(MARGIN_X, A4_H - 82, 34, [1, 1, 1], this.secondaryRgb);
      this.text(MARGIN_X + 44, A4_H - 60, 20, 'SKYBUDGET', 'F2', [1, 1, 1]);
      this.text(
        MARGIN_X + 44,
        A4_H - 76,
        8.2,
        'EXECUTIVE CORPORATE TRAVEL & AVIATION',
        'F1',
        highContrastAccent
      );

      // Right Metadata Box
      this.strokeRect(A4_W - MARGIN_X - 186, A4_H - 122, 186, 74, this.secondaryRgb, 0.9);
      this.text(A4_W - MARGIN_X - 176, A4_H - 64, 7.5, 'PROPOSAL REFERENCE', 'F2', this.secondaryRgb);
      this.text(A4_W - MARGIN_X - 176, A4_H - 78, 9.5, vm.proposalRef, 'F2', [1, 1, 1]);
      this.text(
        A4_W - MARGIN_X - 176,
        A4_H - 95,
        8,
        `Issued: ${formatDate(vm.generatedAt)}`,
        'F1',
        [0.85, 0.89, 0.96]
      );
      this.text(
        A4_W - MARGIN_X - 176,
        A4_H - 109,
        8,
        vm.validUntil ? `Valid Until: ${formatDate(vm.validUntil)}` : 'Validity: Upon Confirmation',
        'F1',
        this.secondaryRgb
      );

      this.text(MARGIN_X, A4_H - 140, 18, 'CUSTOMER TRAVEL PROPOSAL', 'F2', [1, 1, 1]);
      this.text(
        MARGIN_X,
        A4_H - 160,
        9.5,
        `Event Reference: ${vm.event.eventCode}   |   Status: ${vm.proposalStatus}   |   Payment: ${vm.paymentStatus}`,
        'F1',
        [0.86, 0.9, 0.97]
      );
      this.y = A4_H - 202;
    } else if (k === 'PREMIUM_TRAVEL') {
      this.fillRect(28, A4_H - 164, A4_W - 46, 146, this.tintBgRgb);
      this.line(28, A4_H - 164, A4_W - 18, A4_H - 164, this.secondaryRgb, 2.0);
      this.drawVectorBrandMark(MARGIN_X + 6, A4_H - 78, 32, this.primaryRgb, this.secondaryRgb);
      this.text(MARGIN_X + 48, A4_H - 58, 19, 'SKYBUDGET', 'F2', this.primaryRgb);
      this.text(
        MARGIN_X + 48,
        A4_H - 73,
        8.5,
        'PREMIUM TRAVEL CONCIERGE & CURATED ITINERARIES',
        'F2',
        this.secondaryRgb
      );

      this.fillRect(A4_W - MARGIN_X - 190, A4_H - 110, 190, 66, [1, 1, 1]);
      this.strokeRect(A4_W - MARGIN_X - 190, A4_H - 110, 190, 66, this.borderRgb, 0.9);
      this.text(A4_W - MARGIN_X - 180, A4_H - 60, 7.5, 'BESPOKE PROPOSAL REF', 'F2', this.secondaryRgb);
      this.text(A4_W - MARGIN_X - 180, A4_H - 74, 9.2, vm.proposalRef, 'F2', this.primaryRgb);
      this.text(
        A4_W - MARGIN_X - 180,
        A4_H - 89,
        7.8,
        `Issued: ${formatDate(vm.generatedAt)}`,
        'F1',
        this.mutedTextRgb
      );
      this.text(
        A4_W - MARGIN_X - 180,
        A4_H - 102,
        7.8,
        vm.validUntil ? `Valid Thru: ${formatDate(vm.validUntil)}` : 'Standard Validity',
        'F2',
        this.secondaryRgb
      );

      this.text(MARGIN_X + 6, A4_H - 128, 17, 'CURATED JOURNEY PROPOSAL', 'F2', this.darkTextRgb);
      this.text(
        MARGIN_X + 6,
        A4_H - 147,
        9.2,
        `${vm.event.eventCode}  *  ${vm.proposalStatus}  *  Payment: ${vm.paymentStatus}`,
        'F1',
        this.mutedTextRgb
      );
      this.y = A4_H - 188;
    } else {
      // VIBRANT_JOURNEY Cover Top Banner
      this.fillRect(18, A4_H - 172, A4_W - 36, 147, this.primaryRgb);
      this.fillRect(18, A4_H - 176, A4_W - 36, 5, this.secondaryRgb);
      this.drawVectorBrandMark(MARGIN_X, A4_H - 78, 32, [1, 1, 1], this.highlightRgb);
      this.text(MARGIN_X + 42, A4_H - 58, 19, 'SKYBUDGET', 'F2', [1, 1, 1]);
      this.text(
        MARGIN_X + 42,
        A4_H - 73,
        8.0,
        'VIBRANT JOURNEY  |  TAILORED TRAVEL EXPERIENCES',
        'F2',
        highContrastAccent
      );

      // Rose badge pill
      this.fillRect(A4_W - MARGIN_X - 188, A4_H - 108, 188, 62, this.secondaryRgb);
      this.text(A4_W - MARGIN_X - 178, A4_H - 60, 7.5, 'TRAVEL PROPOSAL REF', 'F2', [1, 0.92, 0.94]);
      this.text(A4_W - MARGIN_X - 178, A4_H - 74, 9.2, vm.proposalRef, 'F2', [1, 1, 1]);
      this.text(
        A4_W - MARGIN_X - 178,
        A4_H - 89,
        7.8,
        `Issued: ${formatDate(vm.generatedAt)}`,
        'F1',
        [1, 1, 1]
      );
      this.text(
        A4_W - MARGIN_X - 178,
        A4_H - 101,
        7.8,
        vm.validUntil ? `Valid Until: ${formatDate(vm.validUntil)}` : 'Ready for Confirmation',
        'F2',
        [1, 0.96, 0.8]
      );

      this.text(MARGIN_X, A4_H - 134, 18, 'YOUR PERSONALIZED TRIP PROPOSAL', 'F2', [1, 1, 1]);
      this.text(
        MARGIN_X,
        A4_H - 154,
        9.2,
        `${vm.event.eventCode}  |  ${vm.proposalStatus}  |  Payment Status: ${vm.paymentStatus}`,
        'F1',
        [0.92, 0.94, 1]
      );
      this.y = A4_H - 196;
    }

    // 2. Hero Event Title + Vector Flight Route Showcase Card
    const routeBoxH = 128;
    this.fillRect(MARGIN_X, this.y - routeBoxH, USABLE_W, routeBoxH, this.tintBgRgb);
    this.strokeRect(MARGIN_X, this.y - routeBoxH, USABLE_W, routeBoxH, this.borderRgb, 1.0);
    this.fillRect(MARGIN_X, this.y - 4, USABLE_W, 4, this.secondaryRgb);

    this.text(
      MARGIN_X + 16,
      this.y - 22,
      8,
      `EVENT & ITINERARY  |  ${vm.event.travelType} (${vm.event.eventType})`,
      'F2',
      this.secondaryRgb
    );
    const titleLines = wrapParagraphs(vm.event.eventName, USABLE_W - 32, 14, 'F2').slice(0, 2);
    titleLines.forEach((ln, idx) => {
      this.text(MARGIN_X + 16, this.y - 42 - idx * 17, 14, ln, 'F2', this.primaryRgb);
    });

    // Vector Airplane Route Banner inside Card
    const midY = this.y - 84;
    this.text(MARGIN_X + 16, midY, 17, vm.event.sourceCode, 'F2', this.primaryRgb);
    this.text(MARGIN_X + 16, midY - 14, 8.5, vm.event.sourceCity, 'F1', this.mutedTextRgb);

    const trackStartX = MARGIN_X + 95;
    const trackEndX = MARGIN_X + USABLE_W - 125;
    const trackMidX = (trackStartX + trackEndX) / 2;
    this.line(trackStartX, midY + 4, trackMidX - 18, midY + 4, this.secondaryRgb, 1.3);
    this.line(trackMidX + 18, midY + 4, trackEndX, midY + 4, this.secondaryRgb, 1.3);
    this.drawVectorPlane(trackMidX, midY + 4, this.primaryRgb);
    const flightLabelStr = `${vm.flight.airlineLabel}  |  ${vm.flight.flightNumber}  |  ${vm.flight.travelClass}`;
    const flightLabelW = estimateTextWidth(flightLabelStr, 7.6, 'F2');
    this.text(
      trackMidX - flightLabelW / 2,
      midY - 12,
      7.6,
      flightLabelStr,
      'F2',
      this.mutedTextRgb
    );

    this.textRight(MARGIN_X + USABLE_W - 16, midY, 17, vm.event.destinationCode, 'F2', this.primaryRgb);
    this.textRight(
      MARGIN_X + USABLE_W - 16,
      midY - 14,
      8.5,
      vm.event.destinationCity,
      'F1',
      this.mutedTextRgb
    );

    // Date & Pax strip
    this.line(MARGIN_X + 16, this.y - 104, MARGIN_X + USABLE_W - 16, this.y - 104, this.borderRgb, 0.6);
    this.text(
      MARGIN_X + 16,
      this.y - 118,
      8.5,
      `Departure: ${formatDate(vm.event.departureDate)}${
        vm.event.returnDate ? `   |   Return: ${formatDate(vm.event.returnDate)}` : '   |   One-way Trip'
      }   |   Travellers: ${vm.event.passengerCount}`,
      'F2',
      this.darkTextRgb
    );

    this.y -= routeBoxH + 16;

    // 3. Two-Column Prepared For Card + Total Investment Highlight Card
    const splitH = 104;
    const leftW = USABLE_W * 0.52;
    const rightW = USABLE_W - leftW - 14;
    const rightX = MARGIN_X + leftW + 14;

    // Left: Prepared For
    this.fillRect(MARGIN_X, this.y - splitH, leftW, splitH, [1, 1, 1]);
    this.strokeRect(MARGIN_X, this.y - splitH, leftW, splitH, this.borderRgb, 0.9);
    this.fillRect(MARGIN_X, this.y - splitH, 4, splitH, this.primaryRgb);
    this.text(MARGIN_X + 14, this.y - 20, 8, 'PREPARED EXCLUSIVELY FOR', 'F2', this.secondaryRgb);
    this.text(MARGIN_X + 14, this.y - 40, 12.5, vm.customer.name, 'F2', this.primaryRgb);
    this.text(
      MARGIN_X + 14,
      this.y - 58,
      8.8,
      `Email: ${vm.customer.email || 'Not specified'}`,
      'F1',
      this.darkTextRgb
    );
    this.text(
      MARGIN_X + 14,
      this.y - 74,
      8.8,
      `Phone: ${vm.customer.phone || 'Not specified'}`,
      'F1',
      this.darkTextRgb
    );
    this.text(
      MARGIN_X + 14,
      this.y - 90,
      8.2,
      `Payment Status: ${vm.paymentStatus} (Proposal Pending Approval)`,
      'F2',
      hexToRgb('#B45309')
    );

    // Right: Investment Summary Highlight Box with Vector Rupee emblem
    const invBg = this.primaryRgb;
    this.fillRect(rightX, this.y - splitH, rightW, splitH, invBg);
    this.strokeRect(rightX, this.y - splitH, rightW, splitH, highContrastAccent, 1.2);
    this.drawVectorRupeeGlyph(rightX + rightW - 28, this.y - 28, 13, highContrastAccent);
    this.text(rightX + 14, this.y - 20, 8, 'QUOTED TRIP INVESTMENT', 'F2', highContrastAccent);
    this.text(
      rightX + 14,
      this.y - 46,
      17,
      formatProposalInr(vm.fare.quotedTotal),
      'F2',
      [1, 1, 1]
    );
    this.text(
      rightX + 14,
      this.y - 66,
      8.5,
      `Average Per Traveller: ${formatProposalInr(vm.fare.avgPerPax)}`,
      'F1',
      [0.9, 0.94, 1]
    );
    this.text(
      rightX + 14,
      this.y - 84,
      7.6,
      vm.fare.fareSourceType === 'CATBOOST_PREDICTED'
        ? 'Source: Verified SKYBUDGET CatBoost AI Estimate'
        : 'Source: Event Planning Estimate',
      'F2',
      highContrastAccent
    );

    this.y -= splitH + 18;

    // 4. Personal Message Card on Cover Page
    const msgLines = wrapParagraphs(
      vm.personalMessage ||
        `Dear ${vm.customer.name}, please review the enclosed itinerary and financial quotation prepared for your trip.`,
      USABLE_W - 28,
      9.2,
      'F1'
    );
    const maxCoverMsgLines = 12;
    const shownLines = msgLines.slice(0, maxCoverMsgLines);
    const msgBoxH = Math.max(84, 38 + shownLines.length * 13);

    this.fillRect(MARGIN_X, this.y - msgBoxH, USABLE_W, msgBoxH, this.softBgRgb);
    this.strokeRect(MARGIN_X, this.y - msgBoxH, USABLE_W, msgBoxH, this.borderRgb, 0.9);
    this.fillRect(MARGIN_X, this.y - 3, USABLE_W, 3, this.highlightRgb);
    this.text(MARGIN_X + 14, this.y - 20, 8.5, 'PERSONAL MESSAGE FROM YOUR TRAVEL MANAGER', 'F2', this.primaryRgb);

    let msgY = this.y - 38;
    shownLines.forEach((ln) => {
      if (ln) {
        this.text(MARGIN_X + 14, msgY, 9.2, ln, 'F1', this.darkTextRgb);
      }
      msgY -= 13;
    });

    this.y -= msgBoxH + 16;

    // 5. Cover Page Next-Page Guide Callout (wrapped cleanly inside box bounds)
    if (this.y > 90) {
      this.fillRect(MARGIN_X, this.y - 36, USABLE_W, 36, [1, 1, 1]);
      this.strokeRect(MARGIN_X, this.y - 36, USABLE_W, 36, this.borderRgb, 0.8);
      this.text(
        MARGIN_X + 14,
        this.y - 15,
        7.8,
        'INSIDE THIS PROPOSAL:',
        'F2',
        this.secondaryRgb
      );
      this.text(
        MARGIN_X + 14,
        this.y - 28,
        7.8,
        '1. Flight & Seat Schedule   |   2. Pricing & Budget Breakdown   |   3. Passenger Roster   |   4. Terms & Conditions',
        'F1',
        this.darkTextRgb
      );
    }
  }

  drawDetailsPages() {
    this.startPage(false);
    const { vm } = this;

    // SECTION 1: FLIGHT SCHEDULE & SEAT PREFERENCES
    this.drawSectionHeader('1. FLIGHT ITINERARY & TRAVEL SCHEDULE');
    const flightPairs = [
      ['Origin & Destination', `${vm.event.sourceCity} (${vm.event.sourceCode}) -> ${vm.event.destinationCity} (${vm.event.destinationCode})`],
      ['Departure / Return', `${formatDate(vm.event.departureDate)}${vm.event.returnDate ? `  to  ${formatDate(vm.event.returnDate)}` : '  (One-Way)'}`],
      ['Carrier & Flight No.', `${vm.flight.airlineLabel} (${vm.flight.flightNumber})`],
      ['Cabin Class & Stops', `${vm.flight.travelClass}${vm.flight.stops ? `  |  ${formatCatBoostLabel(vm.flight.stops)}` : ''}`],
      ['Flight Timings', vm.flight.departureTime || vm.flight.arrivalTime ? `${vm.flight.departureTime || 'TBD'} -> ${vm.flight.arrivalTime || 'TBD'}${vm.flight.durationHours ? ` (${Number(vm.flight.durationHours).toFixed(1)}h)` : ''}` : 'As per airline schedule'],
      ['Seat Preferences', vm.flight.seatPreferences.length > 0 ? vm.flight.seatPreferences.join(', ') : 'Standard / Flexible assignment'],
    ];
    flightPairs.forEach(([label, val], idx) => {
      this.ensureSpace(22);
      if (idx % 2 === 0) {
        this.fillRect(MARGIN_X, this.y - 16, USABLE_W, 18, [0.975, 0.985, 0.996]);
      }
      this.text(MARGIN_X + 8, this.y - 10, 8.5, label, 'F2', this.mutedTextRgb);
      this.text(MARGIN_X + 165, this.y - 10, 8.5, val, 'F1', this.darkTextRgb);
      this.y -= 18;
    });

    this.y -= 12;

    // SECTION 2: ITEMIZED FARE & BUDGET INVESTMENT BREAKDOWN
    this.drawSectionHeader('2. ITEMIZED FARE & BUDGET INVESTMENT BREAKDOWN (INR)');
    const pricingRows = [
      [
        vm.fare.fareSourceType === 'CATBOOST_PREDICTED'
          ? 'CatBoost Predicted Fare per Traveller'
          : 'Estimated Fare per Traveller',
        formatProposalInr(vm.fare.unitFare),
        false,
      ],
      ['Number of Travellers / Tickets', `${vm.event.passengerCount} Passenger(s)`, false],
      ['Base Group Airfare Subtotal', formatProposalInr(vm.fare.groupFare), false],
      [
        'Applicable Discounts',
        vm.fare.discountAmount > 0
          ? `- ${formatProposalInr(vm.fare.discountAmount)}`
          : formatProposalInr(0),
        false,
      ],
      ['Net Estimated Airfare', formatProposalInr(vm.fare.finalAirfare), true],
      [
        vm.fare.additionalChargesNote
          ? `Additional Charges (${vm.fare.additionalChargesNote})`
          : 'Additional Trip Charges / Allocations',
        formatProposalInr(vm.fare.additionalCharges),
        false,
      ],
    ];

    if (vm.budget.hasExtendedBudget) {
      if (vm.budget.accommodationAlloc > 0) {
        pricingRows.push(['  * Accommodation Budget Allocation', formatProposalInr(vm.budget.accommodationAlloc), false]);
      }
      if (vm.budget.foodAlloc > 0) {
        pricingRows.push(['  * Food & Dining Allocation', formatProposalInr(vm.budget.foodAlloc), false]);
      }
      if (vm.budget.transportAlloc > 0) {
        pricingRows.push(['  * Local Transportation Allocation', formatProposalInr(vm.budget.transportAlloc), false]);
      }
      if (vm.budget.visaAlloc > 0) {
        pricingRows.push(['  * Visa & Documentation Allocation', formatProposalInr(vm.budget.visaAlloc), false]);
      }
      if (vm.budget.insuranceAlloc > 0) {
        pricingRows.push(['  * Travel Insurance Allocation', formatProposalInr(vm.budget.insuranceAlloc), false]);
      }
      if (vm.budget.otherAlloc > 0) {
        pricingRows.push(['  * Other Event Expenses Allocation', formatProposalInr(vm.budget.otherAlloc), false]);
      }
      if (vm.budget.totalAllocatedBudget > 0) {
        pricingRows.push(['Configured Event Budget Cap', formatProposalInr(vm.budget.totalAllocatedBudget), false]);
      }
    }

    pricingRows.forEach(([label, val, bold], idx) => {
      this.ensureSpace(22);
      if (idx % 2 === 1) {
        this.fillRect(MARGIN_X, this.y - 16, USABLE_W, 18, [0.975, 0.985, 0.996]);
      }
      this.line(MARGIN_X, this.y - 16, MARGIN_X + USABLE_W, this.y - 16, [0.9, 0.92, 0.95], 0.4);
      this.text(MARGIN_X + 8, this.y - 10, 8.5, label, bold ? 'F2' : 'F1', bold ? this.primaryRgb : this.darkTextRgb);
      this.textRight(MARGIN_X + USABLE_W - 10, this.y - 10, 8.5, val, 'F2', bold ? this.primaryRgb : this.darkTextRgb);
      this.y -= 18;
    });

    // Grand Total Banner (high-contrast right value)
    const grandTotalValueRgb =
      vm.templateKey === 'EXECUTIVE'
        ? hexToRgb('#F3D37A')
        : vm.templateKey === 'VIBRANT_JOURNEY'
        ? hexToRgb('#FCD34D')
        : [1, 1, 1];
    this.ensureSpace(44);
    this.y -= 4;
    this.fillRect(MARGIN_X, this.y - 28, USABLE_W, 28, this.primaryRgb);
    this.strokeRect(MARGIN_X, this.y - 28, USABLE_W, 28, this.secondaryRgb, 1.0);
    this.text(MARGIN_X + 12, this.y - 18, 10, 'TOTAL QUOTED PROPOSAL AMOUNT (INR)', 'F2', [1, 1, 1]);
    this.textRight(
      MARGIN_X + USABLE_W - 12,
      this.y - 18,
      11.5,
      formatProposalInr(vm.fare.quotedTotal),
      'F2',
      grandTotalValueRgb
    );
    this.y -= 42;

    // SECTION 3: TRAVELLER / PASSENGER ROSTER (Auto-paginated!)
    const drawPaxTableHeader = (continued = false) => {
      this.drawSectionHeader(
        continued
          ? '3. PASSENGER ROSTER (CONTINUED)'
          : `3. PASSENGER ROSTER (${vm.event.passengerCount} TRAVELLERS)`
      );
      this.ensureSpace(22);
      this.fillRect(MARGIN_X, this.y - 16, USABLE_W, 17, this.tintBgRgb);
      this.text(MARGIN_X + 8, this.y - 10.5, 7.8, '#', 'F2', this.primaryRgb);
      this.text(MARGIN_X + 34, this.y - 10.5, 7.8, 'Ref Code', 'F2', this.primaryRgb);
      this.text(MARGIN_X + 112, this.y - 10.5, 7.8, 'Passenger Full Name', 'F2', this.primaryRgb);
      this.text(MARGIN_X + 295, this.y - 10.5, 7.8, 'Airline Pref', 'F2', this.primaryRgb);
      this.text(MARGIN_X + 395, this.y - 10.5, 7.8, 'Class', 'F2', this.primaryRgb);
      this.textRight(MARGIN_X + USABLE_W - 8, this.y - 10.5, 7.8, 'Seat', 'F2', this.primaryRgb);
      this.y -= 19;
    };

    drawPaxTableHeader(false);

    if (vm.passengers.length === 0) {
      this.ensureSpace(24);
      this.fillRect(MARGIN_X, this.y - 16, USABLE_W, 18, [0.98, 0.985, 0.995]);
      this.text(
        MARGIN_X + 8,
        this.y - 10,
        8.5,
        `1   |   Assigned on Confirmation   |   ${vm.event.passengerCount} Traveller Slot(s)   |   ${vm.flight.travelClass}`,
        'F1',
        this.mutedTextRgb
      );
      this.y -= 24;
    } else {
      vm.passengers.forEach((pax, rIdx) => {
        const flipped = this.ensureSpace(22);
        if (flipped) {
          drawPaxTableHeader(true);
        }
        if (rIdx % 2 === 1) {
          this.fillRect(MARGIN_X, this.y - 15, USABLE_W, 16, [0.975, 0.985, 0.996]);
        }
        this.text(MARGIN_X + 8, this.y - 10, 8, String(pax.index), 'F1', this.mutedTextRgb);
        this.text(MARGIN_X + 34, this.y - 10, 8, pax.code, 'F2', this.primaryRgb);
        this.text(MARGIN_X + 112, this.y - 10, 8, pax.fullName.slice(0, 32), 'F1', this.darkTextRgb);
        this.text(MARGIN_X + 295, this.y - 10, 8, pax.airline.slice(0, 18), 'F1', this.mutedTextRgb);
        this.text(MARGIN_X + 395, this.y - 10, 8, pax.travelClass.slice(0, 14), 'F1', this.mutedTextRgb);
        this.textRight(MARGIN_X + USABLE_W - 8, this.y - 10, 8, pax.seat, 'F2', this.primaryRgb);
        this.y -= 17;
      });
      this.y -= 12;
    }

    // SECTION 4: TERMS, CONDITIONS & NEXT STEPS
    const termsLines = wrapParagraphs(
      vm.termsAndConditions || DEFAULT_PROPOSAL_TERMS,
      USABLE_W - 24,
      8.2,
      'F1'
    );
    this.ensureSpace(64);
    this.drawSectionHeader('4. TERMS, CONDITIONS & PAYMENT NOTICE');

    let idx = 0;
    while (idx < termsLines.length) {
      const availLines = Math.max(2, Math.floor((this.y - (BOTTOM_SAFE_Y + 26)) / 12));
      const chunk = termsLines.slice(idx, idx + availLines);
      const boxH = 18 + chunk.length * 12;

      this.fillRect(MARGIN_X, this.y - boxH, USABLE_W, boxH, this.softBgRgb);
      this.strokeRect(MARGIN_X, this.y - boxH, USABLE_W, boxH, this.borderRgb, 0.8);

      let ty = this.y - 14;
      chunk.forEach((ln) => {
        if (ln) {
          this.text(MARGIN_X + 12, ty, 8.2, ln, 'F1', this.darkTextRgb);
        }
        ty -= 12;
      });
      this.y -= boxH + 10;
      idx += chunk.length;
      if (idx < termsLines.length) {
        this.startPage(false);
        this.drawSectionHeader('4. TERMS & CONDITIONS (CONTINUED)');
      }
    }
  }

  finalize() {
    const total = this.pages.length;
    this.pages.forEach((pageOps, idx) => {
      const footerY = 30;
      const lineY = 44;
      pageOps.push(
        `0.7 w ${this.borderRgb[0]} ${this.borderRgb[1]} ${this.borderRgb[2]} RG ${MARGIN_X} ${lineY} m ${A4_W - MARGIN_X} ${lineY} l S`
      );
      const leftStr = toPdfAscii(
        `SKYBUDGET Customer Proposal  *  ${this.vm.proposalRef}  *  Payment: ${this.vm.paymentStatus}`,
        120
      );
      pageOps.push(
        `BT /F1 7.6 Tf ${this.mutedTextRgb[0]} ${this.mutedTextRgb[1]} ${this.mutedTextRgb[2]} rg 1 0 0 1 ${MARGIN_X} ${footerY} Tm (${pdfEscape(leftStr)}) Tj ET`
      );
      const rightStr = `Page ${idx + 1} of ${total}`;
      const rw = estimateTextWidth(rightStr, 7.8, 'F2');
      pageOps.push(
        `BT /F2 7.8 Tf ${this.primaryRgb[0]} ${this.primaryRgb[1]} ${this.primaryRgb[2]} rg 1 0 0 1 ${(A4_W - MARGIN_X - rw).toFixed(2)} ${footerY} Tm (${pdfEscape(rightStr)}) Tj ET`
      );
    });
  }
}

export function buildProposalPdfBytes(proposalOrContext, eventFallback = null, formOverrides = null) {
  const vm = buildProposalViewModel(proposalOrContext, eventFallback, formOverrides);
  const canvas = new ProposalPdfCanvas(vm);
  canvas.drawCoverPage();
  canvas.drawDetailsPages();
  canvas.finalize();

  // Assemble clean PDF 1.4 object graph
  const pageObjectIds = [];
  const objs = [];
  const pushObj = (body) => {
    objs.push(body);
    return objs.length; // 1-based PDF object number
  };

  const catalogId = pushObj(''); // 1 placeholder
  const pagesId = pushObj(''); // 2 placeholder
  const fontRegularId = pushObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBoldId = pushObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  canvas.pages.forEach((opsList) => {
    const streamContent = opsList.join('\n');
    const contentId = pushObj(
      `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`
    );
    const pageId = pushObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageObjectIds.push(pageId);
  });

  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`;

  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let bytePos = chunks[0].length;

  objs.forEach((body, idx) => {
    offsets.push(bytePos);
    const entry = `${idx + 1} 0 obj\n${body}\nendobj\n`;
    chunks.push(entry);
    bytePos += entry.length;
  });

  const xrefStart = bytePos;
  chunks.push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objs.length; i++) {
    chunks.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );

  const pdfText = chunks.join('');
  const bytes = new Uint8Array(pdfText.length);
  for (let i = 0; i < pdfText.length; i++) {
    bytes[i] = pdfText.charCodeAt(i) & 0xff;
  }
  return { bytes, filename: `SKYBUDGET_Proposal_${vm.proposalRef}_${vm.templateKey}.pdf`, viewModel: vm };
}

export function downloadProposalPdf(proposalOrContext, eventFallback = null, formOverrides = null) {
  const { bytes, filename, viewModel } = buildProposalPdfBytes(
    proposalOrContext,
    eventFallback,
    formOverrides
  );
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { filename, viewModel };
}
