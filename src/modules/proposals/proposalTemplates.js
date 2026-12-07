/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatDate } from '../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../shubham/fare-estimator/fareEstimatorDefaults';

export const PROPOSAL_TEMPLATES = [
  {
    key: 'EXECUTIVE',
    label: 'EXECUTIVE',
    subtitle: 'Navy, Brushed Gold & White — Corporate Formal',
    description:
      'Commanding boardroom layout with navy cover band, brushed gold hairline rules, and formal financial tables.',
    previewAccent: 'from-[#0F2342] via-[#142B4A] to-[#1E3A5F]',
    badgeColor: '#C89B3C',
    colors: {
      primary: '#0F2342',
      secondary: '#C89B3C',
      accentSoft: '#F8F5EE',
      tintBg: '#F4F7FB',
      border: '#CBD5E1',
      textDark: '#111827',
      textMuted: '#475569',
      badgeText: '#FFFFFF',
    },
  },
  {
    key: 'PREMIUM_TRAVEL',
    label: 'PREMIUM TRAVEL',
    subtitle: 'Teal, Ocean Blue & White — Luxury Concierge',
    description:
      'Architectural concierge stationery featuring a structural teal left pillar, azure route banner, and crisp cards.',
    previewAccent: 'from-[#0D9488] via-[#0284C7] to-[#0369A1]',
    badgeColor: '#0D9488',
    colors: {
      primary: '#0369A1',
      secondary: '#0D9488',
      accentSoft: '#ECFEFF',
      tintBg: '#F0F9FF',
      border: '#BAE6FD',
      textDark: '#0F172A',
      textMuted: '#475569',
      badgeText: '#FFFFFF',
    },
  },
  {
    key: 'VIBRANT_JOURNEY',
    label: 'VIBRANT JOURNEY',
    subtitle: 'Coral, Amber & Indigo — Modern Travel Editorial',
    description:
      'Energetic multi-accent editorial proposal pairing sunset coral & warm amber highlights with deep indigo typography.',
    previewAccent: 'from-[#E11D48] via-[#F59E0B] to-[#4F46E5]',
    badgeColor: '#E11D48',
    colors: {
      primary: '#312E81',
      secondary: '#E11D48',
      highlight: '#F59E0B',
      accentSoft: '#FFFBEB',
      tintBg: '#EEF2FF',
      border: '#DDD6FE',
      textDark: '#1E1B4B',
      textMuted: '#475569',
      badgeText: '#FFFFFF',
    },
  },
];

export const PROPOSAL_TEMPLATE_MAP = Object.fromEntries(
  PROPOSAL_TEMPLATES.map((t) => [t.key, t])
);

export const PROPOSAL_STATUS_OPTIONS = [
  { value: 'Proposal Generated', label: 'Proposal Generated' },
  { value: 'Awaiting Customer Confirmation', label: 'Awaiting Customer Confirmation' },
];

export function getDefaultValidUntilDate(departureDate) {
  const now = new Date();
  const plus7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  if (departureDate) {
    const dep = new Date(`${String(departureDate).slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(dep.getTime())) {
      const dayBefore = new Date(dep.getTime() - 24 * 60 * 60 * 1000);
      if (dayBefore > now && dayBefore < plus7) {
        return dayBefore.toISOString().slice(0, 10);
      }
    }
  }
  return plus7.toISOString().slice(0, 10);
}

export function buildDefaultPersonalMessage({
  customerName,
  eventName,
  sourceCity,
  destinationCity,
  departureDate,
  passengerCount,
}) {
  const name = customerName?.trim() || 'Valued Client';
  const route =
    sourceCity && destinationCity ? `${sourceCity} to ${destinationCity}` : 'your upcoming journey';
  const dateText = departureDate ? formatDate(departureDate) : 'your scheduled travel date';
  const paxText = passengerCount > 1 ? `for ${passengerCount} travellers` : 'for 1 traveller';

  return (
    `Dear ${name},\n\n` +
    `Thank you for planning ${eventName || 'your upcoming trip'} with SKYBUDGET. ` +
    `Please find attached our tailored travel proposal for ${route} departing on ${dateText} (${paxText}). ` +
    `Review the flight schedule, passenger roster, and itemized INR investment summary in the attached PDF, ` +
    `and reply to confirm so we can finalize your booking and issue your official payment receipt.`
  );
}

export const DEFAULT_PROPOSAL_TERMS =
  '1. Airfare figures incorporate SKYBUDGET CatBoost fare estimates and any configured group discounts or travel budget allocations.\n' +
  '2. Flight availability, seat preferences, and airline fares remain subject to carrier confirmation until payment is settled.\n' +
  '3. Payment status remains Not Paid under this proposal; no official booking confirmation or receipt is issued until settled.\n' +
  '4. Once approved and settled, our team updates your existing SKYBUDGET event record to Paid and issues your official Payment Receipt.';

export function formatProposalInr(amount) {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  return `INR ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildGmailComposeUrl({
  customerEmail,
  customerName,
  proposalRef,
  eventName,
  sourceCity,
  destinationCity,
  departureDate,
  passengerCount,
  airline,
  flightNumber,
  quotedTotalInr,
  validUntil,
  personalMessage,
}) {
  const subject = `Travel Proposal ${proposalRef || ''} — ${eventName || 'SKYBUDGET Trip'} (${
    sourceCity || ''
  } to ${destinationCity || ''})`.trim();

  const bodyLines = [
    personalMessage?.trim() ||
      buildDefaultPersonalMessage({
        customerName,
        eventName,
        sourceCity,
        destinationCity,
        departureDate,
        passengerCount,
      }),
    '',
    '--- PROPOSAL SUMMARY ---',
    `Proposal Reference: ${proposalRef || 'Draft Proposal'}`,
    `Event / Trip: ${eventName || 'Travel Trip'}`,
    `Route: ${sourceCity || 'Origin'} -> ${destinationCity || 'Destination'}`,
    `Departure Date: ${departureDate ? formatDate(departureDate) : 'TBD'}`,
    `Passengers: ${passengerCount || 1}`,
    `Flight: ${formatCatBoostLabel(airline || 'Carrier')} (${flightNumber || 'TBD'})`,
    `Total Quoted Amount: ${formatProposalInr(quotedTotalInr)}`,
    ...(validUntil ? [`Valid Until: ${formatDate(validUntil)}`] : []),
    '',
    'Note: Please refer to the attached SKYBUDGET Proposal PDF for complete itinerary, breakdown, and terms.',
    '',
    'Warm regards,',
    'SKYBUDGET Event Travel Desk',
  ];

  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: (customerEmail || '').trim(),
    su: subject,
    body: bodyLines.join('\n'),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}
