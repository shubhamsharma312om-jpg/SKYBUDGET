/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CATBOOST_AIRLINES,
  CATBOOST_CITIES,
  DEFAULT_HIDDEN_FLIGHT,
  MAX_DAYS_LEFT,
  MIN_DAYS_LEFT,
  addDaysToIso,
  calculateDaysLeft,
  formatCatBoostLabel,
} from './fareEstimatorDefaults';

export function roundINR2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function formatINRCurrency(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatSignedINRDelta(delta) {
  if (typeof delta !== 'number' || !Number.isFinite(delta)) return '—';
  if (Math.abs(delta) < 0.005) return '₹0.00 (Same)';
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${formatINRCurrency(Math.abs(delta))}`;
}

export function formatSignedPctDelta(pct) {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) return '—';
  if (Math.abs(pct) < 0.05) return '0.0%';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

/**
 * Resolves the list of supported airlines from live modelInfo if provided,
 * falling back to the verified CatBoost 6-airline schema.
 */
export function getSupportedCatBoostAirlines(modelInfo = null) {
  const dynamicList =
    modelInfo?.supported_airlines ||
    modelInfo?.categorical_values?.airline ||
    modelInfo?.airlines ||
    null;

  if (Array.isArray(dynamicList) && dynamicList.length > 0) {
    return dynamicList.map((code) => ({
      value: String(code),
      label: formatCatBoostLabel(String(code)),
    }));
  }

  return CATBOOST_AIRLINES;
}

/**
 * Resolves the list of supported cities from live modelInfo if provided,
 * falling back to the verified CatBoost 6-city schema.
 */
export function getSupportedCatBoostCities(modelInfo = null) {
  const dynamicList =
    modelInfo?.supported_cities ||
    modelInfo?.categorical_values?.source_city ||
    modelInfo?.cities ||
    null;

  if (Array.isArray(dynamicList) && dynamicList.length > 0) {
    return dynamicList.map((city) => ({
      value: String(city),
      label: String(city),
    }));
  }

  return CATBOOST_CITIES;
}

/**
 * PART 2 — AIRLINE-WISE PREDICTED FARE COMPARISON
 * Builds exact CatBoost payloads changing ONLY the airline parameter.
 */
export function buildAirlineComparisonPayloads(submittedSnapshot, modelInfo = null) {
  if (!submittedSnapshot) return [];
  const airlines = getSupportedCatBoostAirlines(modelInfo);

  return airlines.map((item) => ({
    airlineCode: item.value,
    airlineLabel: item.label,
    isSelectedAirline: item.value === submittedSnapshot.airline,
    payload: {
      airline: item.value,
      flight: submittedSnapshot.flight || DEFAULT_HIDDEN_FLIGHT,
      source_city: submittedSnapshot.source_city,
      departure_time: submittedSnapshot.departure_time,
      stops: submittedSnapshot.stops,
      arrival_time: submittedSnapshot.arrival_time,
      destination_city: submittedSnapshot.destination_city,
      class: submittedSnapshot.class,
      duration: Number(submittedSnapshot.duration),
      days_left: Number(submittedSnapshot.days_left),
    },
  }));
}

/**
 * Computes rankings, differences, percentage deltas, and grounded intelligence insights
 * from airline comparison rows.
 */
export function computeAirlineComparisonSummary(rawRows = [], selectedAirlineCode = '', primaryFare = null) {
  const validRows = rawRows.filter(
    (r) =>
      r.status === 'completed' &&
      typeof r.predictedFare === 'number' &&
      Number.isFinite(r.predictedFare)
  );

  const sortedByPrice = [...validRows].sort((a, b) => a.predictedFare - b.predictedFare);
  const rankMap = new Map();
  sortedByPrice.forEach((row, index) => {
    rankMap.set(row.airlineCode, index + 1);
  });

  const lowestRow = sortedByPrice.length > 0 ? sortedByPrice[0] : null;
  const highestRow =
    sortedByPrice.length > 0 ? sortedByPrice[sortedByPrice.length - 1] : null;

  const selectedRow =
    rawRows.find((r) => r.airlineCode === selectedAirlineCode) ||
    rawRows.find((r) => r.isSelectedAirline) ||
    null;

  const baselineSelectedFare =
    typeof primaryFare === 'number' && Number.isFinite(primaryFare)
      ? primaryFare
      : typeof selectedRow?.predictedFare === 'number'
      ? selectedRow.predictedFare
      : null;

  const enrichedRows = rawRows.map((row) => {
    const isCompleted =
      row.status === 'completed' &&
      typeof row.predictedFare === 'number' &&
      Number.isFinite(row.predictedFare);

    const diffFromSelected =
      isCompleted && baselineSelectedFare !== null
        ? roundINR2(row.predictedFare - baselineSelectedFare)
        : null;

    const pctFromSelected =
      isCompleted && baselineSelectedFare !== null && baselineSelectedFare > 0
        ? roundINR2(((row.predictedFare - baselineSelectedFare) / baselineSelectedFare) * 100)
        : null;

    return {
      ...row,
      rank: isCompleted ? rankMap.get(row.airlineCode) || null : null,
      differenceFromSelected: diffFromSelected,
      percentageDifference: pctFromSelected,
      isLowest: Boolean(isCompleted && lowestRow && row.airlineCode === lowestRow.airlineCode),
      isHighest: Boolean(
        isCompleted &&
          highestRow &&
          sortedByPrice.length > 1 &&
          row.airlineCode === highestRow.airlineCode
      ),
    };
  });

  const sumFares = validRows.reduce((acc, r) => acc + r.predictedFare, 0);
  const averagePredictedFare =
    validRows.length > 0 ? roundINR2(sumFares / validRows.length) : null;

  const differenceSelectedToLowest =
    lowestRow && baselineSelectedFare !== null
      ? roundINR2(baselineSelectedFare - lowestRow.predictedFare)
      : null;

  const percentageSelectedToLowest =
    lowestRow && baselineSelectedFare !== null && baselineSelectedFare > 0
      ? roundINR2(((baselineSelectedFare - lowestRow.predictedFare) / baselineSelectedFare) * 100)
      : null;

  const insights = [];
  if (lowestRow && validRows.length > 0) {
    insights.push(
      `${lowestRow.airlineLabel} has the lowest CatBoost predicted fare (${formatINRCurrency(
        lowestRow.predictedFare
      )}) among the ${validRows.length} successfully evaluated airlines.`
    );

    if (
      selectedRow &&
      lowestRow.airlineCode !== selectedRow.airlineCode &&
      differenceSelectedToLowest !== null &&
      differenceSelectedToLowest > 0
    ) {
      insights.push(
        `The predicted fare for ${lowestRow.airlineLabel} is ${formatINRCurrency(
          differenceSelectedToLowest
        )} (${Math.abs(percentageSelectedToLowest || 0).toFixed(
          1
        )}%) lower than your selected airline (${selectedRow.airlineLabel}).`
      );
    } else if (selectedRow && lowestRow.airlineCode === selectedRow.airlineCode) {
      insights.push(
        `Your selected airline (${selectedRow.airlineLabel}) already yields the lowest CatBoost predicted fare for these exact flight parameters.`
      );
    }
  }

  if (highestRow && lowestRow && validRows.length >= 2) {
    const spread = roundINR2(highestRow.predictedFare - lowestRow.predictedFare);
    if (spread > 0) {
      insights.push(
        `Predicted fare spread across carriers is ${formatINRCurrency(spread)} between ${
          lowestRow.airlineLabel
        } (${formatINRCurrency(lowestRow.predictedFare)}) and ${
          highestRow.airlineLabel
        } (${formatINRCurrency(highestRow.predictedFare)}).`
      );
    }
  }

  return {
    rows: enrichedRows,
    lowestAirline: lowestRow,
    highestAirline: highestRow,
    selectedAirline: selectedRow,
    averagePredictedFare,
    differenceSelectedToLowest,
    percentageSelectedToLowest,
    successfulCount: validRows.length,
    totalCount: rawRows.length,
    insights,
  };
}

/**
 * PART 3 — HISTORICAL FARE PREDICTION ANALYSIS & AI FARE OUTLOOK
 * Uses ONLY genuine existing saved CatBoost prediction records.
 */
export function buildHistoricalFareIntelligence({
  serverPredictions = [],
  localSavedPredictions = [],
  submittedSnapshot = null,
  predictionResult = null,
  predictionMeta = null,
}) {
  if (!submittedSnapshot) {
    return {
      routeObservations: [],
      priorObservations: [],
      airlineHistoricalSummary: [],
      movementSummary: null,
      outlook: null,
    };
  }

  const targetSource = String(submittedSnapshot.source_city || '').trim();
  const targetDest = String(submittedSnapshot.destination_city || '').trim();
  const currentFare =
    typeof predictionResult?.predicted_price === 'number' &&
    Number.isFinite(predictionResult.predicted_price)
      ? roundINR2(predictionResult.predicted_price)
      : null;

  const combined = [];
  const seenFingerprints = new Set();

  // 1. Server prediction history (/api/fare/history including TiDB-persisted records)
  (Array.isArray(serverPredictions) ? serverPredictions : []).forEach((item, idx) => {
    const price = Number(item?.predicted_price ?? item?.predictedPrice);
    if (!Number.isFinite(price)) return;
    if (
      String(item?.source_city || '').trim() !== targetSource ||
      String(item?.destination_city || '').trim() !== targetDest
    ) {
      return;
    }

    const createdAtIso = String(item?.createdAt || item?.savedAt || '');
    const id = String(item?.id || `SRV-${idx}`);
    const dedupeKey = `${id}|${createdAtIso.slice(0, 19)}|${price.toFixed(2)}|${item?.airline}|${item?.days_left}`;
    if (seenFingerprints.has(dedupeKey)) return;
    seenFingerprints.add(dedupeKey);

    combined.push({
      id,
      timestampIso: createdAtIso || new Date().toISOString(),
      predictionDate: createdAtIso ? createdAtIso.slice(0, 10) : 'Recorded',
      departureDate: item?.departure_date || item?.departureDate || null,
      airline: item?.airline || 'Air_India',
      airlineLabel: formatCatBoostLabel(item?.airline || 'Air_India'),
      travelClass: item?.class || item?.travel_class || 'Economy',
      stops: item?.stops || 'one',
      stopsLabel: formatCatBoostLabel(item?.stops || 'one'),
      duration: Number(item?.duration || 3.75),
      daysLeft: Number(item?.days_left || 15),
      predictedFare: roundINR2(price),
      originType: item?.prediction_origin || 'primary',
      sourceLabel:
        item?.prediction_origin === 'saved_event_prediction'
          ? 'Saved Event Prediction'
          : 'Prediction History',
    });
  });

  // 2. Local saved calendar/estimator predictions (STORAGE_KEYS.ESTIMATES)
  (Array.isArray(localSavedPredictions) ? localSavedPredictions : []).forEach((item, idx) => {
    const price = Number(item?.predictedPrice ?? item?.predicted_price);
    if (!Number.isFinite(price)) return;
    if (
      String(item?.source_city || '').trim() !== targetSource ||
      String(item?.destination_city || '').trim() !== targetDest
    ) {
      return;
    }

    const savedAtIso = String(item?.savedAt || item?.createdAt || '');
    const id = String(item?.id || `LOC-${idx}`);
    const dedupeKey = `${savedAtIso.slice(0, 16)}|${price.toFixed(2)}|${item?.airline}|${item?.days_left}`;
    if (seenFingerprints.has(dedupeKey)) return;
    seenFingerprints.add(dedupeKey);

    combined.push({
      id,
      timestampIso: savedAtIso || new Date().toISOString(),
      predictionDate: savedAtIso ? savedAtIso.slice(0, 10) : 'Saved',
      departureDate: item?.departureDate || item?.departure_date || null,
      airline: item?.airline || 'Air_India',
      airlineLabel: formatCatBoostLabel(item?.airline || 'Air_India'),
      travelClass: item?.class || item?.travel_class || 'Economy',
      stops: item?.stops || 'one',
      stopsLabel: formatCatBoostLabel(item?.stops || 'one'),
      duration: Number(item?.duration || 3.75),
      daysLeft: Number(item?.days_left || 15),
      predictedFare: roundINR2(price),
      originType: 'saved_calendar',
      sourceLabel: 'Saved Calendar Estimate',
    });
  });

  // Sort chronologically (oldest -> newest) for trend charting
  const chronological = [...combined].sort((a, b) =>
    String(a.timestampIso).localeCompare(String(b.timestampIso))
  );

  // Identify whether the newest record in server history is the just-executed primary prediction
  const currentPredIsoPrefix = String(predictionMeta?.predictedAtIso || '').slice(0, 16);
  let skippedCurrentEcho = false;
  const priorObservations = [];

  for (let i = chronological.length - 1; i >= 0; i--) {
    const obs = chronological[i];
    const isEchoOfCurrent =
      !skippedCurrentEcho &&
      currentFare !== null &&
      Math.abs(obs.predictedFare - currentFare) < 0.01 &&
      obs.airline === submittedSnapshot.airline &&
      obs.daysLeft === Number(submittedSnapshot.days_left) &&
      (!currentPredIsoPrefix || String(obs.timestampIso).startsWith(currentPredIsoPrefix.slice(0, 13)));

    if (isEchoOfCurrent) {
      skippedCurrentEcho = true;
      continue;
    }
    priorObservations.unshift(obs);
  }

  // Enrich observations with difference vs current primary prediction
  const enrichedRouteObservations = chronological.map((obs, index) => {
    const deltaVsCurrent =
      currentFare !== null ? roundINR2(obs.predictedFare - currentFare) : null;
    const pctVsCurrent =
      currentFare !== null && currentFare > 0
        ? roundINR2(((obs.predictedFare - currentFare) / currentFare) * 100)
        : null;
    const prevObs = index > 0 ? chronological[index - 1] : null;
    const stepMovement = prevObs ? roundINR2(obs.predictedFare - prevObs.predictedFare) : 0;

    return {
      ...obs,
      sequenceNumber: index + 1,
      deltaVsCurrent,
      pctVsCurrent,
      stepMovement,
    };
  });

  // Airline-wise historical predictions summary for this route
  const byAirlineMap = new Map();
  enrichedRouteObservations.forEach((obs) => {
    if (!byAirlineMap.has(obs.airline)) {
      byAirlineMap.set(obs.airline, {
        airlineCode: obs.airline,
        airlineLabel: obs.airlineLabel,
        count: 0,
        sum: 0,
        minFare: obs.predictedFare,
        maxFare: obs.predictedFare,
        latestFare: obs.predictedFare,
        latestDate: obs.predictionDate,
      });
    }
    const entry = byAirlineMap.get(obs.airline);
    entry.count += 1;
    entry.sum += obs.predictedFare;
    if (obs.predictedFare < entry.minFare) entry.minFare = obs.predictedFare;
    if (obs.predictedFare > entry.maxFare) entry.maxFare = obs.predictedFare;
    entry.latestFare = obs.predictedFare;
    entry.latestDate = obs.predictionDate;
  });

  const airlineHistoricalSummary = Array.from(byAirlineMap.values())
    .map((entry) => ({
      ...entry,
      averageFare: roundINR2(entry.sum / entry.count),
    }))
    .sort((a, b) => a.averageFare - b.averageFare);

  // Movement summary across available observations
  let movementSummary = null;
  if (enrichedRouteObservations.length > 0) {
    const fares = enrichedRouteObservations.map((o) => o.predictedFare);
    const minFare = Math.min(...fares);
    const maxFare = Math.max(...fares);
    const meanFare = roundINR2(fares.reduce((acc, v) => acc + v, 0) / fares.length);
    const firstObs = enrichedRouteObservations[0];
    const lastObs = enrichedRouteObservations[enrichedRouteObservations.length - 1];
    const netHistoricalChange = roundINR2(lastObs.predictedFare - firstObs.predictedFare);
    const netHistoricalChangePct =
      firstObs.predictedFare > 0
        ? roundINR2((netHistoricalChange / firstObs.predictedFare) * 100)
        : 0;

    movementSummary = {
      observationCount: enrichedRouteObservations.length,
      priorObservationCount: priorObservations.length,
      minFare,
      maxFare,
      meanFare,
      firstObservation: firstObs,
      latestObservation: lastObs,
      netHistoricalChange,
      netHistoricalChangePct,
    };
  }

  // Section 6: AI Fare Increase/Decrease Outlook
  const outlook = computeTransparentFareOutlook({
    priorObservations,
    allObservations: enrichedRouteObservations,
    submittedSnapshot,
    currentFare,
  });

  return {
    routeObservations: enrichedRouteObservations,
    priorObservations,
    airlineHistoricalSummary,
    movementSummary,
    outlook,
  };
}

/**
 * PART 3 SECTION 6 — Transparent Statistical Fare Outlook & Confidence Indicator.
 * Uses only genuine historical observations. Never fabricates probabilities.
 */
export function computeTransparentFareOutlook({
  priorObservations = [],
  allObservations = [],
  submittedSnapshot = null,
  currentFare = null,
}) {
  if (!submittedSnapshot || currentFare === null) {
    return null;
  }

  // Prefer comparable historical observations matching the same travel class (Economy vs Business)
  const sameClassPrior = priorObservations.filter(
    (o) =>
      String(o.travelClass || '').toLowerCase() ===
      String(submittedSnapshot.class || '').toLowerCase()
  );

  const sameAirlineAndClassPrior = sameClassPrior.filter(
    (o) => o.airline === submittedSnapshot.airline
  );

  // Select the most specific comparable cohort that has observations
  let comparableCohort = priorObservations;
  let cohortDescription = `Same route (${submittedSnapshot.source_city} → ${submittedSnapshot.destination_city})`;

  if (sameAirlineAndClassPrior.length >= 2) {
    comparableCohort = sameAirlineAndClassPrior;
    cohortDescription = `Same route, airline (${formatCatBoostLabel(
      submittedSnapshot.airline
    )}), and class (${submittedSnapshot.class})`;
  } else if (sameClassPrior.length >= 1) {
    comparableCohort = sameClassPrior;
    cohortDescription = `Same route and travel class (${submittedSnapshot.class})`;
  }

  const priorCount = comparableCohort.length;

  if (priorCount === 0) {
    return {
      hasSufficientData: false,
      currentPredictedFare: currentFare,
      historicalAverageFare: null,
      historicalLatestFare: null,
      deltaFromHistoricalAverage: null,
      pctFromHistoricalAverage: null,
      directionalMovement: 'Insufficient Historical Data',
      directionCode: 'INSUFFICIENT',
      estimateText:
        'Historical trend comparison requires at least 1 prior saved CatBoost prediction for this route.',
      confidenceLabel: 'Insufficient historical data',
      confidenceTone: 'neutral',
      supportingObservationsCount: 0,
      totalRouteObservationsCount: allObservations.length,
      cohortDescription,
      methodologyExplanation:
        'No prior saved predictions were found for this route before the current prediction. Run additional predictions across airlines/dates or save comparisons to build route history.',
    };
  }

  const cohortFares = comparableCohort.map((o) => o.predictedFare);
  const historicalAverageFare = roundINR2(
    cohortFares.reduce((acc, v) => acc + v, 0) / cohortFares.length
  );
  const historicalMinFare = Math.min(...cohortFares);
  const historicalMaxFare = Math.max(...cohortFares);
  const latestHistoricalObs = comparableCohort[comparableCohort.length - 1];
  const historicalLatestFare = latestHistoricalObs.predictedFare;

  const deltaFromHistoricalAverage = roundINR2(currentFare - historicalAverageFare);
  const pctFromHistoricalAverage =
    historicalAverageFare > 0
      ? roundINR2((deltaFromHistoricalAverage / historicalAverageFare) * 100)
      : 0;

  const deltaFromLatest = roundINR2(currentFare - historicalLatestFare);
  const pctFromLatest =
    historicalLatestFare > 0 ? roundINR2((deltaFromLatest / historicalLatestFare) * 100) : 0;

  // Evaluate step-by-step directional consistency across the chronological sequence [comparableCohort..., currentFare]
  const sequence = [...cohortFares, currentFare];
  let upwardSteps = 0;
  let downwardSteps = 0;
  let flatSteps = 0;

  for (let i = 1; i < sequence.length; i++) {
    const stepDiff = sequence[i] - sequence[i - 1];
    const stepPct = sequence[i - 1] > 0 ? (stepDiff / sequence[i - 1]) * 100 : 0;
    if (stepPct > 1.0) {
      upwardSteps += 1;
    } else if (stepPct < -1.0) {
      downwardSteps += 1;
    } else {
      flatSteps += 1;
    }
  }

  const totalSteps = Math.max(1, sequence.length - 1);
  const dominantSteps = Math.max(upwardSteps, downwardSteps, flatSteps);
  const consistencyRatio = dominantSteps / totalSteps;

  // Determine directional movement using a 1.5% stability deadband vs historical mean
  let directionalMovement = 'Stable Predicted Fare Trend';
  let directionCode = 'STABLE';
  let estimateText = `Current predicted fare (${formatINRCurrency(
    currentFare
  )}) is within ±1.5% of the historical route average (${formatINRCurrency(
    historicalAverageFare
  )}).`;

  if (pctFromHistoricalAverage > 1.5) {
    directionalMovement = 'Upward Predicted Fare Movement';
    directionCode = 'INCREASE';
    estimateText = `Current predicted fare is ${formatINRCurrency(
      deltaFromHistoricalAverage
    )} (+${pctFromHistoricalAverage.toFixed(
      1
    )}%) higher than the comparable historical average (${formatINRCurrency(
      historicalAverageFare
    )}).`;
  } else if (pctFromHistoricalAverage < -1.5) {
    directionalMovement = 'Downward Predicted Fare Movement';
    directionCode = 'DECREASE';
    estimateText = `Current predicted fare is ${formatINRCurrency(
      Math.abs(deltaFromHistoricalAverage)
    )} (${pctFromHistoricalAverage.toFixed(
      1
    )}%) lower than the comparable historical average (${formatINRCurrency(
      historicalAverageFare
    )}).`;
  }

  // Determine transparent confidence label based strictly on observation count and trend consistency
  let confidenceLabel = 'Low confidence';
  let confidenceTone = 'warning';

  if (priorCount < 2) {
    confidenceLabel = 'Low confidence';
    confidenceTone = 'warning';
  } else if (priorCount >= 5 && consistencyRatio >= 0.7) {
    confidenceLabel = 'High confidence';
    confidenceTone = 'success';
  } else if (priorCount >= 3 && consistencyRatio >= 0.6) {
    confidenceLabel = 'Moderate confidence';
    confidenceTone = 'info';
  } else {
    confidenceLabel = 'Low confidence';
    confidenceTone = 'warning';
  }

  return {
    hasSufficientData: true,
    currentPredictedFare: currentFare,
    historicalAverageFare,
    historicalMinFare,
    historicalMaxFare,
    historicalLatestFare,
    deltaFromHistoricalAverage,
    pctFromHistoricalAverage,
    deltaFromLatest,
    pctFromLatest,
    directionalMovement,
    directionCode,
    estimateText,
    confidenceLabel,
    confidenceTone,
    supportingObservationsCount: priorCount,
    totalRouteObservationsCount: allObservations.length,
    cohortDescription,
    upwardSteps,
    downwardSteps,
    flatSteps,
    methodologyExplanation: `Calculated by comparing the current CatBoost prediction (${formatINRCurrency(
      currentFare
    )}) against the mean of ${priorCount} genuine historical observation${
      priorCount === 1 ? '' : 's'
    } (${formatINRCurrency(
      historicalAverageFare
    )}) and evaluating step-by-step directional consistency across consecutive predictions. This reflects model estimate movement and is not a guarantee of future live airline ticket prices.`,
  };
}

/**
 * PART 4 — SMART ALTERNATIVE DATE FINDER
 * Generates candidate dates around the selected departure date while strictly respecting
 * the CatBoost model's supported days_left range of 1–49.
 */
export const DATE_WINDOW_OPTIONS = [
  { value: 3, label: '±3 Days (7-Day Window)' },
  { value: 5, label: '±5 Days (11-Day Window)' },
  { value: 7, label: '±7 Days (15-Day Window)' },
];

export function buildAlternativeDateCandidates({
  bookingDate,
  departureDate,
  submittedSnapshot,
  windowRadius = 3,
}) {
  if (!bookingDate || !departureDate || !submittedSnapshot) return [];

  const radius = Math.max(1, Math.min(10, Number(windowRadius) || 3));
  const candidates = [];

  for (let offset = -radius; offset <= radius; offset++) {
    const candidateIso = addDaysToIso(departureDate, offset);
    if (!candidateIso) continue;

    const daysLeft = calculateDaysLeft(bookingDate, candidateIso);
    const isOriginalDate = offset === 0;
    const isWithinModelRange =
      daysLeft !== null && daysLeft >= MIN_DAYS_LEFT && daysLeft <= MAX_DAYS_LEFT;

    let outOfRangeReason = null;
    if (daysLeft === null) {
      outOfRangeReason = 'Invalid date calculation';
    } else if (daysLeft < MIN_DAYS_LEFT) {
      outOfRangeReason = `Days left (${daysLeft}) is below minimum (${MIN_DAYS_LEFT} day)`;
    } else if (daysLeft > MAX_DAYS_LEFT) {
      outOfRangeReason = `Days left (${daysLeft}) exceeds model limit (${MAX_DAYS_LEFT} days)`;
    }

    candidates.push({
      departureDate: candidateIso,
      dayOffset: offset,
      daysLeft,
      isOriginalDate,
      isEligible: isWithinModelRange,
      outOfRangeReason,
      payload: isWithinModelRange
        ? {
            airline: submittedSnapshot.airline,
            flight: submittedSnapshot.flight || DEFAULT_HIDDEN_FLIGHT,
            source_city: submittedSnapshot.source_city,
            departure_time: submittedSnapshot.departure_time,
            stops: submittedSnapshot.stops,
            arrival_time: submittedSnapshot.arrival_time,
            destination_city: submittedSnapshot.destination_city,
            class: submittedSnapshot.class,
            duration: Number(submittedSnapshot.duration),
            days_left: daysLeft,
          }
        : null,
    });
  }

  return candidates;
}

export function summarizeAlternativeDateResults(rawRows = [], primaryPredictedFare = null) {
  const validRows = rawRows.filter(
    (r) =>
      r.status === 'completed' &&
      typeof r.predictedFare === 'number' &&
      Number.isFinite(r.predictedFare)
  );

  const sortedByPrice = [...validRows].sort((a, b) => a.predictedFare - b.predictedFare);
  const lowestDateRow = sortedByPrice.length > 0 ? sortedByPrice[0] : null;
  const highestDateRow =
    sortedByPrice.length > 0 ? sortedByPrice[sortedByPrice.length - 1] : null;

  const originalRow = rawRows.find((r) => r.isOriginalDate) || null;
  const baselineFare =
    typeof primaryPredictedFare === 'number' && Number.isFinite(primaryPredictedFare)
      ? primaryPredictedFare
      : typeof originalRow?.predictedFare === 'number'
      ? originalRow.predictedFare
      : null;

  const enrichedRows = rawRows.map((row) => {
    const isCompleted =
      row.status === 'completed' &&
      typeof row.predictedFare === 'number' &&
      Number.isFinite(row.predictedFare);

    const diffFromOriginal =
      isCompleted && baselineFare !== null ? roundINR2(row.predictedFare - baselineFare) : null;

    const pctFromOriginal =
      isCompleted && baselineFare !== null && baselineFare > 0
        ? roundINR2(((row.predictedFare - baselineFare) / baselineFare) * 100)
        : null;

    const isLowerThanOriginal =
      isCompleted && diffFromOriginal !== null && diffFromOriginal < -0.01;

    return {
      ...row,
      differenceFromOriginal: diffFromOriginal,
      percentageDifference: pctFromOriginal,
      isLowerThanOriginal,
      isLowest: Boolean(
        isCompleted && lowestDateRow && row.departureDate === lowestDateRow.departureDate
      ),
      isHighest: Boolean(
        isCompleted &&
          highestDateRow &&
          sortedByPrice.length > 1 &&
          row.departureDate === highestDateRow.departureDate
      ),
    };
  });

  const lowerFareDates = enrichedRows.filter((r) => r.isLowerThanOriginal);

  return {
    rows: enrichedRows,
    lowestDateRow:
      enrichedRows.find(
        (r) => lowestDateRow && r.departureDate === lowestDateRow.departureDate
      ) || null,
    highestDateRow:
      enrichedRows.find(
        (r) => highestDateRow && r.departureDate === highestDateRow.departureDate
      ) || null,
    originalRow: enrichedRows.find((r) => r.isOriginalDate) || null,
    lowerFareDates,
    successfulCount: validRows.length,
    eligibleCount: rawRows.filter((r) => r.isEligible).length,
    totalCount: rawRows.length,
  };
}

/**
 * PART 5 — AI ROUTE ALTERNATIVE INTELLIGENCE
 * Identifies useful alternative domestic city combinations supported by the existing CatBoost model.
 */
export function buildAlternativeRouteCandidates({
  submittedSnapshot,
  modelInfo = null,
  scope = 'same_origin_and_dest', // 'same_origin' | 'same_dest' | 'same_origin_and_dest'
}) {
  if (!submittedSnapshot) return [];

  const supportedCities = getSupportedCatBoostCities(modelInfo).map((c) => c.value);
  const origSource = submittedSnapshot.source_city;
  const origDest = submittedSnapshot.destination_city;

  const candidates = [
    {
      routeKey: `${origSource}->${origDest}`,
      sourceCity: origSource,
      destinationCity: origDest,
      routeLabel: `${origSource} → ${origDest}`,
      relationshipLabel: 'Original Selected Route',
      isOriginalRoute: true,
      payload: {
        airline: submittedSnapshot.airline,
        flight: submittedSnapshot.flight || DEFAULT_HIDDEN_FLIGHT,
        source_city: origSource,
        departure_time: submittedSnapshot.departure_time,
        stops: submittedSnapshot.stops,
        arrival_time: submittedSnapshot.arrival_time,
        destination_city: origDest,
        class: submittedSnapshot.class,
        duration: Number(submittedSnapshot.duration),
        days_left: Number(submittedSnapshot.days_left),
      },
    },
  ];

  const seenKeys = new Set([`${origSource}->${origDest}`]);

  // 1. Same Origin -> Alternative Supported Destinations
  if (scope === 'same_origin' || scope === 'same_origin_and_dest') {
    supportedCities.forEach((city) => {
      if (city === origSource || city === origDest) return;
      const key = `${origSource}->${city}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      candidates.push({
        routeKey: key,
        sourceCity: origSource,
        destinationCity: city,
        routeLabel: `${origSource} → ${city}`,
        relationshipLabel: `Same Origin (${origSource})`,
        isOriginalRoute: false,
        payload: {
          airline: submittedSnapshot.airline,
          flight: submittedSnapshot.flight || DEFAULT_HIDDEN_FLIGHT,
          source_city: origSource,
          departure_time: submittedSnapshot.departure_time,
          stops: submittedSnapshot.stops,
          arrival_time: submittedSnapshot.arrival_time,
          destination_city: city,
          class: submittedSnapshot.class,
          duration: Number(submittedSnapshot.duration),
          days_left: Number(submittedSnapshot.days_left),
        },
      });
    });
  }

  // 2. Alternative Supported Origins -> Same Destination
  if (scope === 'same_dest' || scope === 'same_origin_and_dest') {
    supportedCities.forEach((city) => {
      if (city === origSource || city === origDest) return;
      const key = `${city}->${origDest}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);

      candidates.push({
        routeKey: key,
        sourceCity: city,
        destinationCity: origDest,
        routeLabel: `${city} → ${origDest}`,
        relationshipLabel: `Same Destination (${origDest})`,
        isOriginalRoute: false,
        payload: {
          airline: submittedSnapshot.airline,
          flight: submittedSnapshot.flight || DEFAULT_HIDDEN_FLIGHT,
          source_city: city,
          departure_time: submittedSnapshot.departure_time,
          stops: submittedSnapshot.stops,
          arrival_time: submittedSnapshot.arrival_time,
          destination_city: origDest,
          class: submittedSnapshot.class,
          duration: Number(submittedSnapshot.duration),
          days_left: Number(submittedSnapshot.days_left),
        },
      });
    });
  }

  return candidates;
}

export function summarizeAlternativeRouteResults(rawRows = [], primaryPredictedFare = null) {
  const validRows = rawRows.filter(
    (r) =>
      r.status === 'completed' &&
      typeof r.predictedFare === 'number' &&
      Number.isFinite(r.predictedFare)
  );

  const sortedByPrice = [...validRows].sort((a, b) => a.predictedFare - b.predictedFare);
  const lowestRouteRow = sortedByPrice.length > 0 ? sortedByPrice[0] : null;
  const highestRouteRow =
    sortedByPrice.length > 0 ? sortedByPrice[sortedByPrice.length - 1] : null;

  const originalRow = rawRows.find((r) => r.isOriginalRoute) || null;
  const baselineFare =
    typeof primaryPredictedFare === 'number' && Number.isFinite(primaryPredictedFare)
      ? primaryPredictedFare
      : typeof originalRow?.predictedFare === 'number'
      ? originalRow.predictedFare
      : null;

  const rankMap = new Map();
  sortedByPrice.forEach((r, idx) => rankMap.set(r.routeKey, idx + 1));

  const enrichedRows = rawRows.map((row) => {
    const isCompleted =
      row.status === 'completed' &&
      typeof row.predictedFare === 'number' &&
      Number.isFinite(row.predictedFare);

    const diffFromOriginal =
      isCompleted && baselineFare !== null ? roundINR2(row.predictedFare - baselineFare) : null;

    const pctFromOriginal =
      isCompleted && baselineFare !== null && baselineFare > 0
        ? roundINR2(((row.predictedFare - baselineFare) / baselineFare) * 100)
        : null;

    return {
      ...row,
      rank: isCompleted ? rankMap.get(row.routeKey) || null : null,
      differenceFromOriginal: diffFromOriginal,
      percentageDifference: pctFromOriginal,
      isLowerThanOriginal:
        isCompleted && diffFromOriginal !== null && diffFromOriginal < -0.01,
      isLowest: Boolean(
        isCompleted && lowestRouteRow && row.routeKey === lowestRouteRow.routeKey
      ),
      isHighest: Boolean(
        isCompleted &&
          highestRouteRow &&
          sortedByPrice.length > 1 &&
          row.routeKey === highestRouteRow.routeKey
      ),
    };
  });

  return {
    rows: enrichedRows,
    lowestRouteRow:
      enrichedRows.find((r) => lowestRouteRow && r.routeKey === lowestRouteRow.routeKey) ||
      null,
    highestRouteRow:
      enrichedRows.find(
        (r) => highestRouteRow && r.routeKey === highestRouteRow.routeKey
      ) || null,
    originalRow: enrichedRows.find((r) => r.isOriginalRoute) || null,
    lowerRouteRows: enrichedRows.filter((r) => r.isLowerThanOriginal),
    successfulCount: validRows.length,
    totalCount: rawRows.length,
  };
}

/**
 * PART 6 — FARE PREDICTION EXPLAINABILITY ("WHY THIS FARE?")
 * Explains all 10 supplied CatBoost model parameters without fabricating feature contribution percentages.
 */
export function buildFareExplainabilityData({
  submittedSnapshot,
  predictionResult,
  predictionMeta,
  modelInfo,
  airlineSummary = null,
  dateSummary = null,
  routeSummary = null,
}) {
  if (!submittedSnapshot || !predictionResult) return null;

  // Check if genuine feature importance is returned by upstream modelInfo
  const rawImportances =
    modelInfo?.feature_importances ||
    modelInfo?.feature_importance ||
    predictionResult?.feature_importances ||
    null;

  const hasGenuineFeatureImportance = Boolean(
    rawImportances &&
      typeof rawImportances === 'object' &&
      Object.keys(rawImportances).length > 0
  );

  const featureParameterTable = [
    {
      featureKey: 'source_city',
      label: 'Source City',
      rawValue: submittedSnapshot.source_city,
      displayValue: submittedSnapshot.source_city,
      featureType: 'Categorical',
      pipelineRole:
        'Encodes origin hub airport demand and regional route base fare structure in the CatBoost tree ensemble.',
    },
    {
      featureKey: 'destination_city',
      label: 'Destination City',
      rawValue: submittedSnapshot.destination_city,
      displayValue: submittedSnapshot.destination_city,
      featureType: 'Categorical',
      pipelineRole:
        'Pairs with source_city in CatBoost target-statistics combinations to capture directional city-pair fare patterns.',
    },
    {
      featureKey: 'airline',
      label: 'Airline Carrier',
      rawValue: submittedSnapshot.airline,
      displayValue: formatCatBoostLabel(submittedSnapshot.airline),
      featureType: 'Categorical',
      pipelineRole:
        'Distinguishes full-service carriers (Air India, Vistara) from low-cost carriers (IndiGo, SpiceJet, AirAsia, GO FIRST).',
    },
    {
      featureKey: 'class',
      label: 'Travel Cabin Class',
      rawValue: submittedSnapshot.class,
      displayValue: submittedSnapshot.class,
      featureType: 'Categorical',
      pipelineRole:
        'Separates Economy vs. Business cabin fare tiers, which represent the largest structural regime shift in domestic airfare.',
    },
    {
      featureKey: 'days_left',
      label: 'Booking Lead Window (days_left)',
      rawValue: submittedSnapshot.days_left,
      displayValue: `${submittedSnapshot.days_left} ${
        submittedSnapshot.days_left === 1 ? 'day' : 'days'
      } before departure`,
      featureType: 'Numerical (Integer 1–49)',
      pipelineRole: `Computed as Departure Date (${
        predictionMeta?.departureDate || 'selected'
      }) minus Booking Date (${
        predictionMeta?.bookingDate || 'selected'
      }). Captures advance-purchase vs. close-in departure pricing dynamics.`,
    },
    {
      featureKey: 'stops',
      label: 'Number of Stops',
      rawValue: submittedSnapshot.stops,
      displayValue: formatCatBoostLabel(submittedSnapshot.stops),
      featureType: 'Categorical',
      pipelineRole:
        'Differentiates non-stop direct flights from 1-stop or 2+-stop connecting itineraries.',
    },
    {
      featureKey: 'duration',
      label: 'Flight Duration',
      rawValue: submittedSnapshot.duration,
      displayValue: `${submittedSnapshot.duration} hours`,
      featureType: 'Numerical (Float)',
      pipelineRole:
        'Continuous flight time in hours; interacts with stops and route distance inside decision trees.',
    },
    {
      featureKey: 'departure_time',
      label: 'Departure Time Slot',
      rawValue: submittedSnapshot.departure_time,
      displayValue: formatCatBoostLabel(submittedSnapshot.departure_time),
      featureType: 'Categorical',
      pipelineRole:
        'Captures time-of-day departure demand (Early Morning, Morning, Afternoon, Evening, Night, Late Night).',
    },
    {
      featureKey: 'arrival_time',
      label: 'Arrival Time Slot',
      rawValue: submittedSnapshot.arrival_time,
      displayValue: formatCatBoostLabel(submittedSnapshot.arrival_time),
      featureType: 'Categorical',
      pipelineRole:
        'Captures arrival window pairing with departure_time and total flight duration.',
    },
    {
      featureKey: 'flight',
      label: 'Flight Identifier',
      rawValue: submittedSnapshot.flight,
      displayValue: submittedSnapshot.flight,
      featureType: 'Categorical',
      pipelineRole:
        'Required 10th schema feature supplied to the trained CatBoost Regressor pipeline.',
    },
  ];

  // Empirical sensitivity observed from genuine CatBoost comparison runs in this session
  const empiricalObservations = [];

  if (
    airlineSummary?.successfulCount >= 2 &&
    airlineSummary.lowestAirline &&
    airlineSummary.highestAirline
  ) {
    const spread = roundINR2(
      airlineSummary.highestAirline.predictedFare -
        airlineSummary.lowestAirline.predictedFare
    );
    empiricalObservations.push({
      dimension: 'Airline Parameter Sensitivity (Observed)',
      detail: `Holding route, date (${submittedSnapshot.days_left}d ahead), class (${
        submittedSnapshot.class
      }), stops, and duration constant while varying only the airline across ${
        airlineSummary.successfulCount
      } carriers produced a CatBoost prediction range from ${formatINRCurrency(
        airlineSummary.lowestAirline.predictedFare
      )} (${airlineSummary.lowestAirline.airlineLabel}) to ${formatINRCurrency(
        airlineSummary.highestAirline.predictedFare
      )} (${airlineSummary.highestAirline.airlineLabel}) — a spread of ${formatINRCurrency(
        spread
      )}.`,
    });
  }

  if (
    dateSummary?.successfulCount >= 2 &&
    dateSummary.lowestDateRow &&
    dateSummary.highestDateRow
  ) {
    const spread = roundINR2(
      dateSummary.highestDateRow.predictedFare - dateSummary.lowestDateRow.predictedFare
    );
    empiricalObservations.push({
      dimension: 'Days-Left / Date Sensitivity (Observed)',
      detail: `Varying only days_left across ${
        dateSummary.successfulCount
      } evaluated dates around ${predictionMeta?.departureDate || 'your departure date'} produced predictions between ${formatINRCurrency(
        dateSummary.lowestDateRow.predictedFare
      )} (${dateSummary.lowestDateRow.daysLeft}d ahead) and ${formatINRCurrency(
        dateSummary.highestDateRow.predictedFare
      )} (${dateSummary.highestDateRow.daysLeft}d ahead) — a spread of ${formatINRCurrency(
        spread
      )}.`,
    });
  }

  if (
    routeSummary?.successfulCount >= 2 &&
    routeSummary.lowestRouteRow &&
    routeSummary.highestRouteRow
  ) {
    const spread = roundINR2(
      routeSummary.highestRouteRow.predictedFare -
        routeSummary.lowestRouteRow.predictedFare
    );
    empiricalObservations.push({
      dimension: 'City-Pair Route Sensitivity (Observed)',
      detail: `Evaluating ${
        routeSummary.successfulCount
      } domestic city combinations with identical carrier (${formatCatBoostLabel(
        submittedSnapshot.airline
      )}) and schedule preferences produced predictions ranging from ${formatINRCurrency(
        routeSummary.lowestRouteRow.predictedFare
      )} (${routeSummary.lowestRouteRow.routeLabel}) to ${formatINRCurrency(
        routeSummary.highestRouteRow.predictedFare
      )} (${routeSummary.highestRouteRow.routeLabel}) — a spread of ${formatINRCurrency(
        spread
      )}.`,
    });
  }

  return {
    predictedFare: roundINR2(predictionResult.predicted_price),
    currency: predictionResult.currency || 'INR',
    modelName: predictionResult.model || modelInfo?.model_name || 'CatBoost Regressor',
    modelVersion: predictionResult.model_version || modelInfo?.model_version || '2.0',
    hasGenuineFeatureImportance,
    genuineFeatureImportances: hasGenuineFeatureImportance ? rawImportances : null,
    featureParameterTable,
    empiricalObservations,
    explainabilityDisclaimer: hasGenuineFeatureImportance
      ? 'Feature importance values above are reported directly by the deployed CatBoost model service.'
      : 'The deployed CatBoost API (/model-info and /predict) returns exact 10-feature inference results and test-set evaluation metrics but does not expose per-prediction SHAP or feature-attribution percentages. Instead of inventing synthetic attribution percentages, SKYBUDGET displays the exact 10 input parameters supplied to the model alongside empirical sensitivity measured from live CatBoost comparison queries.',
  };
}
