/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  MAX_DAYS_LEFT,
  MIN_DAYS_LEFT,
  calculateDaysLeft,
} from '../fare-estimator/fareEstimatorDefaults';

export const CALENDAR_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay();
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  return Array.from({ length: 42 }).map((_, idx) => {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + idx);
    return {
      date: d,
      iso: toIsoDate(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
    };
  });
}

export function buildPredictionCacheKey({
  sourceCity,
  destinationCity,
  airline,
  classType,
  departureDate,
  bookingDate,
}) {
  return [
    sourceCity || '',
    destinationCity || '',
    airline || '',
    classType || '',
    departureDate || '',
    bookingDate || '',
  ].join('|');
}

export function isDateEligibleForCatBoost(bookingDateIso, departureDateIso) {
  const daysLeft = calculateDaysLeft(bookingDateIso, departureDateIso);
  if (daysLeft === null) return { eligible: false, daysLeft: null, reason: 'Invalid date' };
  if (daysLeft < 0) {
    return { eligible: false, daysLeft, reason: 'Past departure date (negative window)' };
  }
  if (daysLeft < MIN_DAYS_LEFT) {
    return {
      eligible: false,
      daysLeft,
      reason: `Same-day travel (${daysLeft}d) is outside the 1–${MAX_DAYS_LEFT} day model window`,
    };
  }
  if (daysLeft > MAX_DAYS_LEFT) {
    return {
      eligible: false,
      daysLeft,
      reason: `${daysLeft} days ahead exceeds the 1–${MAX_DAYS_LEFT} day CatBoost window`,
    };
  }
  return { eligible: true, daysLeft, reason: null };
}

/**
 * Classifies actual successful predictions into relative Green (low), Yellow (moderate),
 * Red (high), or Neutral (insufficient comparison data: < 3 predictions or zero spread).
 */
export function classifyRelativeFareTiers(predictionsList) {
  const valid = (predictionsList || []).filter(
    (item) => typeof item?.predictedPrice === 'number' && Number.isFinite(item.predictedPrice)
  );

  if (valid.length === 0) {
    return { sufficient: false, min: null, max: null, tiersByDate: new Map() };
  }

  const prices = valid.map((p) => p.predictedPrice);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const spread = max - min;
  const sufficient = valid.length >= 3 && spread > 0;

  const tiersByDate = new Map();
  valid.forEach((entry) => {
    if (!sufficient) {
      tiersByDate.set(entry.departureDate, {
        tier: 'neutral',
        label: 'Estimated',
      });
      return;
    }

    const ratio = (entry.predictedPrice - min) / spread;
    if (ratio <= 0.33) {
      tiersByDate.set(entry.departureDate, { tier: 'low', label: 'Relatively Low' });
    } else if (ratio <= 0.67) {
      tiersByDate.set(entry.departureDate, { tier: 'moderate', label: 'Moderate' });
    } else {
      tiersByDate.set(entry.departureDate, { tier: 'high', label: 'Relatively High' });
    }
  });

  return { sufficient, min, max, tiersByDate };
}

export function computeFareComparison(predictionsList, selectedEntry, compareEntry) {
  const valid = (predictionsList || []).filter(
    (item) => typeof item?.predictedPrice === 'number' && Number.isFinite(item.predictedPrice)
  );

  if (valid.length === 0) {
    return {
      count: 0,
      lowest: null,
      highest: null,
      average: null,
      selectedFare: selectedEntry?.predictedPrice ?? null,
      dateDifference: null,
    };
  }

  let lowest = valid[0];
  let highest = valid[0];
  let sum = 0;

  valid.forEach((item) => {
    sum += item.predictedPrice;
    if (item.predictedPrice < lowest.predictedPrice) lowest = item;
    if (item.predictedPrice > highest.predictedPrice) highest = item;
  });

  const average = Math.round((sum / valid.length) * 100) / 100;

  let dateDifference = null;
  if (
    selectedEntry &&
    compareEntry &&
    selectedEntry.departureDate !== compareEntry.departureDate &&
    typeof selectedEntry.predictedPrice === 'number' &&
    typeof compareEntry.predictedPrice === 'number'
  ) {
    const delta =
      Math.round((selectedEntry.predictedPrice - compareEntry.predictedPrice) * 100) / 100;
    const pct =
      compareEntry.predictedPrice > 0
        ? Math.round((delta / compareEntry.predictedPrice) * 1000) / 10
        : 0;
    dateDifference = {
      primaryDate: selectedEntry.departureDate,
      primaryPrice: selectedEntry.predictedPrice,
      compareDate: compareEntry.departureDate,
      comparePrice: compareEntry.predictedPrice,
      delta,
      pct,
    };
  }

  return {
    count: valid.length,
    lowest,
    highest,
    average,
    selectedFare: selectedEntry?.predictedPrice ?? null,
    dateDifference,
  };
}

export function buildBookingWindowInsights(predictionsList, tiersByDate) {
  const valid = (predictionsList || []).filter(
    (item) => typeof item?.predictedPrice === 'number' && Number.isFinite(item.predictedPrice)
  );

  if (valid.length === 0) {
    return {
      status: 'empty',
      headline: 'No CatBoost estimates generated yet for this route.',
      detail:
        'Select eligible dates on the calendar or run a month scan to compare model estimates across your booking window.',
      lowerDates: [],
    };
  }

  if (valid.length < 3) {
    return {
      status: 'insufficient',
      headline: `Limited sample (${valid.length} ${valid.length === 1 ? 'date' : 'dates'} estimated).`,
      detail:
        'At least 3 successful predictions are needed to highlight relatively lower-fare booking windows. This view reflects only currently generated model estimates.',
      lowerDates: [],
    };
  }

  const sorted = [...valid].sort((a, b) => a.predictedPrice - b.predictedPrice);
  const lowest = sorted[0];
  const highest = sorted[sorted.length - 1];
  const spread = Math.round((highest.predictedPrice - lowest.predictedPrice) * 100) / 100;

  const greenDates = sorted.filter(
    (item) => tiersByDate.get(item.departureDate)?.tier === 'low'
  );

  return {
    status: 'ready',
    headline:
      greenDates.length > 0
        ? `${greenDates.length} relatively lower-fare date${greenDates.length === 1 ? '' : 's'} identified from current estimates.`
        : 'Current estimates show uniform fare levels across tested dates.',
    detail:
      'Based solely on currently generated CatBoost Regressor estimates for the selected route and preferences. Actual airline ticket prices vary and are not guaranteed.',
    lowerDates: (greenDates.length > 0 ? greenDates : sorted.slice(0, 3)).slice(0, 4),
    spread,
    lowest,
    highest,
  };
}

export function buildSavedEstimateFingerprint(entry) {
  return [
    entry.source_city,
    entry.destination_city,
    entry.departureDate,
    entry.airline,
    entry.class,
    entry.stops,
    Number(entry.duration),
    Number(entry.days_left),
  ].join('|');
}
